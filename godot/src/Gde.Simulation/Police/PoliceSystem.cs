using Gde.Saving;
using System.Text.Json.Nodes;
using Gde.Breakables;
using Gde.Core;
using Gde.Economy;
using Gde.Wardrobe;
using Gde.Story;
using Gde.Pedestrians;
using Gde.Traffic;
using Gde.World;
using Rules = Gde.Police.PoliceRules;

namespace Gde.Police;

/// <summary>
/// Wanted level per player: offences, sight, search and cool down, arrest, fines and speed cameras.
/// The units that do the chasing are in PoliceUnits.cs.
/// </summary>
public sealed partial class PoliceSystem : ISystem
{
    private readonly IWallet _wallet;
    private readonly IPoliceSurroundings _surroundings;
    private readonly SpeedCamera[] _cameras;
    private readonly bool[] _broken;
    private readonly List<PlayerFile> _files = [];

    public PoliceSystem(IWallet wallet, IPoliceSurroundings? surroundings = null, NavGraph? roads = null,
        PoliceSettings? settings = null, SpeedCamera[]? cameras = null)
    {
        _wallet = wallet;
        _surroundings = surroundings ?? new OpenSurroundings();
        _router = roads is null ? null : new RoadRouter(roads);
        Settings = settings ?? PoliceSettings.Normal;
        _cameras = cameras ?? (roads is null ? [] : SpeedCameras.Place(roads));
        _broken = new bool[_cameras.Length];
        for (var i = 0; i < _units.Length; i++) _units[i] = new Unit();
    }

    public string Key => "police";

    /// <summary>Police cars wait for a closed level crossing; red lights they pass.</summary>
    public Gde.Traffic.ILevelCrossings? Crossings { get; set; }

    /// <summary>A choice of the whole group, saved by whoever owns the difficulty options.</summary>
    /// <summary>The player's own option for what an arrest costs; without it the settings of the world decide.</summary>
    public Func<PlayerId, double>? FineScale { get; set; }
    public PoliceSettings Settings { get; set; }

    public IReadOnlyList<SpeedCamera> Cameras => _cameras;

    /// <summary>The metres a police car has before it reaches another car of the world, from its place and heading; set by the game.</summary>
    public Func<WorldPos, double, double>? CarRoom { get; set; }

    /// <summary>The police cars that stand still, as of the last tick: the traffic waits behind them.</summary>
    public IReadOnlyList<(double X, double Y)> Standing => _standing;

    private readonly List<(double X, double Y)> _standing = [];

    /// <summary>Share of a traffic fine this player pays (council policy); set by the game.</summary>
    public Func<PlayerId, double> FineFactor { get; set; } = static _ => 1;

    public PoliceStatus Status(PlayerId player)
    {
        if (Find(player) is not { } f) return default;
        var phase = f.Stars == 0 ? PolicePhase.Calm : f.Searching ? PolicePhase.Search : PolicePhase.Chase;
        var cooldown = f.Stars == 0 ? 0 : f.Decay / (Rules.Level(f.Stars).Cooldown * Settings.Escape);
        var need = f.BustMode == 2 ? Rules.CarBustTime : Rules.FootBustTime;
        return new PoliceStatus(f.Stars, phase, f.LastSeen, f.SearchCenter, f.SearchRadius, cooldown, f.BustMode == 0 ? 0 : Math.Min(1, f.BustTime / need));
    }

    /// <summary>An officer can see this spot right now.</summary>
    public bool Watching(WorldPos where) => PoliceSees(where);

    /// <summary>A wanted player who just shook the police off with paint has to wait (heatcooldown.js).</summary>
    public bool PaintBoothCooling(PlayerId player, SimContext context) =>
        Find(player) is { Stars: > 0 } f && Now(context) - f.ResprayedAt < Rules.ResprayCooldown;

    private static double Now(SimContext context) => context.Tick * context.Delta;

    private PlayerFile? Find(PlayerId player)
    {
        for (var i = 0; i < _files.Count; i++)
            if (_files[i].Player == player) return _files[i];
        return null;
    }

    private PlayerFile File(PlayerId player)
    {
        var file = Find(player);
        if (file is null) _files.Add(file = new PlayerFile(player, _cameras.Length));
        return file;
    }

    public void Tick(SimContext context)
    {
        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
        {
            var player = players[i];
            var file = File(player.Id);
            if (!player.Connected)
            {
                // nothing runs while away: no escaping by leaving, no arrest of an absent player
                file.Forget();
                file.BustTime = 0;
                file.BustMode = 0;
                continue;
            }
            file.Observe(player.Position, context.Delta);
            CheckCameras(file, player, context);
            CheckWitnessCall(file, player, context);
            Breathe(file, context);
            if (file.Stars == 0) continue;
            UpdateSearch(file, player, context);
            if (file.Stars == 0) continue;
            Spawn(file, player, context);
            UpdateArrest(file, player, context);
        }
        UpdateUnits(context);
        _standing.Clear();
        foreach (var u in _units)
            if (u.Active && u.Speed < 1 && u.Kind is PoliceUnitKind.Patrol or PoliceUnitKind.Interceptor or PoliceUnitKind.Roadblock)
                _standing.Add((u.Position.X, u.Position.Y));
        Crashes(context);
        UpdateShots(context);
    }

    /// <summary>Sprinting costs breath only while wanted (police/copfoot.js).</summary>
    private void Breathe(PlayerFile file, SimContext context)
    {
        var tired = file.Tired;
        if (file.Stars == 0) (file.Breath, file.Tired) = (Rules.BreathMax, false);
        else if (file.Tired)
        {
            file.Breath = Math.Min(Rules.BreathMax, file.Breath + Rules.BreathTiredRecovery * context.Delta);
            if (file.Breath >= Rules.BreathRecover) file.Tired = false;
        }
        else if (file.Speed >= Rules.GrabMinSpeed && !_surroundings.InVehicle(file.Player))
        {
            file.Breath = Math.Max(0, file.Breath - context.Delta);
            if (file.Breath <= 0) file.Tired = true;
        }
        else file.Breath = Math.Min(Rules.BreathMax, file.Breath + Rules.BreathRecovery * context.Delta);
        if (tired != file.Tired) context.Publish(new PlayerWinded(file.Player, file.Tired));
    }

    public void On(IEvent happened, SimContext context)
    {
        switch (happened)
        {
            case PlayerJoined joined: File(joined.Player); break;
            case CrimeCommitted crime: Crime(crime, context); break;
            case Gde.Combat.NpcHit hit: OfficerHit(hit, context); break;
            case Gde.Combat.VehicleStruck struck: UnitStruck(struck, context); break;
            case Gde.Pedestrians.PedestrianImpact impact: OfficerKnocked(impact, context); break;
            case PoliceOffence offence: Judge(offence, context); break;
            case JobAccident settled when Find(settled.Player) is { } boss: Clear(boss, context); break;
            case WitnessReported report: Reported(report, context); break;
            case Gde.Pedestrians.WitnessCalmed calmed: File(calmed.Player).Calling = false; break;
            case StoryWanted story: Staged(story, context); break;
            case Disguised disguise: Shaken(disguise, context); break;
            case MoneyChanged { Delta: > 0 } got when got.Reason == PoliceText.CashVanLootReason || got.Reason == Gde.Interiors.InteriorText.Secured:
                var taker = File(got.Player);
                if (Now(context) - taker.LootAt > Rules.LootSeconds) taker.Loot = 0;
                (taker.Loot, taker.LootAt) = (taker.Loot + got.Delta, Now(context));
                break;
            // a night indoors: the police have lost whoever they were searching for, not whoever they are chasing
            case Gde.Environment.TimeSkipped { Kind: Gde.Environment.SkipKind.Sleep }:
                for (var i = 0; i < _files.Count; i++)
                    if (_files[i] is { Stars: > 0, Searching: true } hidden) Clear(hidden, context);
                break;
            // taken to hospital: the police are done; a fellow player downing you changes nothing
            case PlayerDowned { ByPlayer: false } downed when Find(downed.Player) is { } caught:
                Clear(caught, context);
                break;
            // a new colour out of sight: nobody is looking for that one (shops.js paintShop)
            case VehicleResprayed sprayed when Find(sprayed.Player) is { Stars: > 0 } wanted:
                wanted.ResprayedAt = Now(context);
                context.Publish(new PoliceNotice(wanted.Player, PoliceText.Escaped));
                Clear(wanted, context);
                break;
            case SpeedCameraDamaged damaged when damaged.Camera >= 0 && damaged.Camera < _broken.Length:
                _broken[damaged.Camera] = damaged.Broken;
                break;
            case PropBroken { By: { } by, Kind: InstanceKind.SpeedCamera or InstanceKind.TrafficLight } felled:
                Vandalised(by, felled, context);
                break;
        }
    }

    public bool CameraBroken(int camera) => _broken[camera];

    // knocking over a camera or a traffic light costs a star when an officer sees it (breakables.js raiseWanted)
    private void Vandalised(PlayerId by, PropBroken felled, SimContext context)
    {
        if (context.Find(by) is not { } player) return;
        var camera = felled.Kind == InstanceKind.SpeedCamera;
        if (!PoliceSees(felled.Where))
        {
            if (camera) context.Publish(new PoliceNotice(by, PoliceText.CameraDownUnseen));
            return;
        }
        var file = File(by);
        SetStars(file, file.Stars + 1, context);
        MarkSeen(file, player);
        context.Publish(new PoliceNotice(by, camera ? PoliceText.WhyCamera : PoliceText.WhyTrafficLight));
    }

    private void SetStars(PlayerFile file, int stars, SimContext context)
    {
        stars = Math.Clamp(stars, 0, Rules.MaxStars);
        if (stars == file.Stars) return;
        var previous = file.Stars;
        file.Stars = stars;
        file.Decay = 0;
        if (stars == 0) file.ClearSearch();
        context.Publish(new WantedChanged(file.Player, stars, previous));
    }

    // ---- offences (crime.js) ----

    private void Crime(CrimeCommitted crime, SimContext context)
    {
        if (context.Find(crime.Player) is not { } player) return;
        var file = File(crime.Player);
        var seen = PoliceSees(crime.Where);

        switch (crime.Kind)
        {
            case CrimeKind.Speeding:
                Speeding(file, player, crime.Where, context);
                return;
            case CrimeKind.Burglary:
                Burglary(file, player, crime.Where, seen, context);
                return;
            case CrimeKind.Collision:
                // a bump is no crime; hitting a person or a police car is reported with PoliceOffence
                return;
            default:
                Raise(file, player, crime.Where, (Rules.Severity(crime.Kind), Rules.MaxStars),
                    crime.Kind == CrimeKind.Theft ? PoliceText.WhyTheft : PoliceText.WhyAssault, crime.Kind == CrimeKind.Theft, context);
                return;
        }
    }

    private void Judge(PoliceOffence offence, SimContext context)
    {
        if (context.Find(offence.Player) is not { Connected: true } player) return;
        var file = File(offence.Player);
        if (offence.Kind == Police.Offence.ResidentReport)
        {
            SetStars(file, Math.Min(Rules.MaxStars, file.Stars + 1), context);
            context.Publish(new PoliceNotice(file.Player, PoliceText.WhyResident));
            // only somebody the police can still see is found at once; the rest is looked for around the address
            if (PoliceSees(player.Position)) MarkSeen(file, player);
            else
            {
                Describe(file);
                StartSearch(file, offence.Where, Rules.Level(1).SearchRadius);
            }
            return;
        }
        var weight = Rules.Weight(offence.Kind);
        if (offence.Severity > 0) weight.Heat = offence.Severity;

        // the road rules and a refused fine: one star at once, the officer is right there
        var direct = offence.Kind switch
        {
            Police.Offence.CyclePath => PoliceText.WhyCyclePath,
            Police.Offence.FootwayCar => PoliceText.WhyFootwayCar,
            Police.Offence.FootwayBike => PoliceText.WhyFootwayBike,
            Police.Offence.Motorway => PoliceText.WhyMotorway,
            Police.Offence.NoEntry => PoliceText.WhyNoEntry,
            Police.Offence.RefusedFine => PoliceText.WhyRefused,
            _ => (TextKey?)null,
        };
        if (direct is { } reason)
        {
            if (file.Stars >= weight.Cap) return;
            context.Publish(new PoliceNotice(file.Player, reason));
            SetStars(file, 1, context);
            MarkSeen(file, player);
            return;
        }

        if (offence.Kind == Police.Offence.Gunfire)
        {
            // one report per burst
            var now = Now(context);
            if (now - file.GunAt < Rules.GunfireEvery) return;
            file.GunAt = now;
        }
        if (offence.Kind == Police.Offence.CopBump)
        {
            // one crash, however many contacts it makes (pedestrians.js)
            var now = Now(context);
            if (now - file.CopCrashAt <= Rules.CopBumpEvery) return;
            file.CopCrashAt = now;
        }
        var why = offence.Kind switch
        {
            Police.Offence.PedHit or Police.Offence.PedKill => PoliceText.WhyPedestrian,
            Police.Offence.CopBump => PoliceText.WhyCollision,
            Police.Offence.CopHit => PoliceText.WhyCopHit,
            Police.Offence.DrunkDriving => PoliceText.WhyDrunk,
            Police.Offence.Gunfire => PoliceText.WhyGunfire,
            Police.Offence.TunedMoped => PoliceText.WhyMoped,
            Police.Offence.CashVanBlown or Police.Offence.CashVanLoot => PoliceText.WhyCashVan,
            _ => PoliceText.WhyRampage,
        };
        Raise(file, player, offence.Where, weight, why, false, context, offence.Kind);
    }

    private void Burglary(PlayerFile file, Player player, WorldPos where, bool seen, SimContext context)
    {
        // the resident phoned it in: a high level at once, and a search at the address
        var raised = file.Stars < Rules.BurglaryStars;
        SetStars(file, Math.Max(file.Stars, Rules.BurglaryStars), context);
        if (raised) context.Publish(new PoliceNotice(file.Player, PoliceText.WhyBurglary));
        if (seen) MarkSeen(file, player);
        else
        {
            Describe(file);
            StartSearch(file, where, Rules.Level(1).SearchRadius);
        }
    }

    /// <summary>Heat piles up and cools down; past the limit it costs a star if somebody saw it (crime.js).</summary>
    private void Raise(PlayerFile file, Player player, WorldPos where, (double Heat, int Cap) weight, TextKey why, bool theft,
        SimContext context, Offence? offence = null)
    {
        var now = Now(context);
        // the officers in a car that is hit always know (crime.js copBump seen)
        // a blast is heard: the police see it and follow (cashvan.js)
        var seen = offence is Police.Offence.CopBump or Police.Offence.CashVanBlown or Police.Offence.CashVanLoot || PoliceSees(where);
        file.Heat = Math.Max(0, file.Heat - Math.Max(0, now - file.HeatAt) * Rules.HeatCoolPerSecond);
        file.HeatAt = now;
        var known = now < file.KnownUntil ? Rules.KnownFactor : 1;
        file.Heat += weight.Heat * (seen ? 2 : 1) * Math.Clamp(_surroundings.Pressure(file.Player), 1, 1.5) * known;

        var witness = !seen && _surroundings.WitnessNear(where, (offence == Police.Offence.Gunfire ? Rules.WitnessLoud : Rules.WitnessQuiet) * Settings.WitnessRange);
        var shot = offence == Police.Offence.Gunfire;
        if (shot && witness && file.Stars == 1 && SecondShot(file, now))
        {
            file.Heat = 0;
            context.Publish(new PoliceNotice(file.Player, PoliceText.WhySecondWitness));
            SetStars(file, 2, context);
            file.LastSeen = where;
            return;
        }
        if (file.Heat < Rules.StarHeat)
        {
            if (seen && file.Stars > 0) MarkSeen(file, player);
            return;
        }

        // a shot that only a bystander saw brings one star at most
        var reported = witness && file.Heat >= Rules.RampageHeat && !(shot && file.Stars >= 1);
        if ((seen || reported) && file.Stars < weight.Cap)
        {
            file.Heat = seen ? Rules.StarHeat * 0.4 : 0;
            context.Publish(new PoliceNotice(file.Player, seen ? why : PoliceText.WhyRampage));
            SetStars(file, file.Stars + 1, context);
            if (seen) MarkSeen(file, player);
            else
            {
                file.LastSeen = where;
                Describe(file);
            }
        }
        else if (seen && file.Stars > 0) MarkSeen(file, player);
        else if (witness && file.Stars == 0 && !file.Calling)
        {
            file.Calling = true;
            file.CallAt = now + Rules.CallMin + context.Random.NextDouble() * (Rules.CallMax - Rules.CallMin);
            file.CallWhere = where;
            file.CallNeedsVehicle = theft && _surroundings.InVehicle(file.Player);
            file.CallAppearance = _surroundings.Appearance(file.Player);
            Describe(file);
            context.Publish(new PoliceNotice(file.Player, PoliceText.WitnessCalling));
        }
    }

    /// <summary>Another shot a while after the first, or from one star to two (the second witness of a shot, police rules).</summary>
    private static bool SecondShot(PlayerFile file, double now)
    {
        if (now - file.SecondShotAt < Rules.SecondShotPause) return false;
        if (file.FirstShotAt < 0 || now - file.FirstShotAt > 60) file.FirstShotAt = now;
        if (now - file.FirstShotAt < Rules.SecondShotAfter) return false;
        file.SecondShotAt = now;
        file.FirstShotAt = PlayerFile.Never;
        return true;
    }

    /// <summary>Whether an officer is within range of this spot: the watching the traffic fines need.</summary>
    public bool UnitWithin(WorldPos where, double range) => NearestUnit(where) < range;

    /// <summary>Metres to the nearest unit on the ground, or infinity.</summary>
    public double NearestUnit(WorldPos where)
    {
        var best = double.PositiveInfinity;
        for (var i = 0; i < _units.Length; i++)
            if (_units[i].Active && !_units[i].Down && _units[i].Kind != PoliceUnitKind.Helicopter) best = Math.Min(best, _units[i].Position.DistanceTo(where));
        return best;
    }

    private void CheckWitnessCall(PlayerFile file, Player player, SimContext context)
    {
        if (!file.Calling) return;
        if (file.Stars > 0)
        {
            file.Calling = false;
            return;
        }
        if (Now(context) < file.CallAt) return;
        file.Calling = false;
        // a call about a stolen car only counts while the thief is still in it
        if (file.CallNeedsVehicle && (!_surroundings.InVehicle(file.Player) || _surroundings.Appearance(file.Player) != file.CallAppearance)) return;
        file.Heat = 0;
        context.Publish(new PoliceNotice(file.Player, PoliceText.WhyWitness));
        SetStars(file, 1, context);
        file.LastSeen = file.CallWhere;
    }

    private void Clear(PlayerFile file, SimContext context)
    {
        file.Heat = 0;
        file.Calling = false;
        SetStars(file, 0, context);
    }

    /// <summary>A walker finished phoning: at least one star, at the spot they saw it.</summary>
    private void Reported(WitnessReported report, SimContext context)
    {
        if (context.Find(report.Player) is not { Connected: true }) return;
        var file = File(report.Player);
        if (file.Stars > 0) return;
        file.Heat = 0;
        file.Calling = false;
        context.Publish(new PoliceNotice(file.Player, PoliceText.WhyWitness));
        SetStars(file, 1, context);
        file.LastSeen = report.Where;
        Describe(file);
    }

    private void Staged(StoryWanted story, SimContext context)
    {
        if (context.Find(story.Player) is not { } player) return;
        var file = File(story.Player);
        if (story.Stars <= 0) Clear(file, context);
        else if (story.Stars > file.Stars)
        {
            SetStars(file, story.Stars, context);
            MarkSeen(file, player);
        }
    }

    /// <summary>Other clothes (disguise.js): only out of sight, and not again within a minute.</summary>
    private void Shaken(Disguised disguise, SimContext context)
    {
        if (context.Find(disguise.Player) is not { } player || Find(disguise.Player) is not { Stars: > 0 } file) return;
        var now = Now(context);
        if (PoliceSees(player.Position) || (file.DisguisedAt > 0 && now - file.DisguisedAt < Rules.DisguiseCooldown)) return;
        file.DisguisedAt = now;
        context.Publish(new PoliceNotice(file.Player, file.Stars > disguise.Stars ? PoliceText.Swapped : PoliceText.Escaped));
        SetStars(file, file.Stars - Math.Max(1, disguise.Stars), context);
    }

    // ---- sight, search and cool down (wantedlevels.js, police.js updateSearch) ----

    private bool Sees(Unit unit, WorldPos where)
    {
        var range = unit.Kind switch
        {
            PoliceUnitKind.Foot => Rules.SeeRangeFoot,
            PoliceUnitKind.Helicopter => Rules.HeliSeeRadius,
            PoliceUnitKind.Boat => BoatSeeRange,
            _ => Rules.SeeRangeCar,
        };
        return !unit.Down && unit.Position.DistanceTo(where) < range && (unit.Kind == PoliceUnitKind.Helicopter || _surroundings.SightClear(unit.Position, where));
    }

    private bool PoliceSees(WorldPos where)
    {
        for (var i = 0; i < _units.Length; i++)
            if (_units[i].Active && Sees(_units[i], where)) return true;
        return false;
    }

    private void MarkSeen(PlayerFile file, Player player)
    {
        file.LastSeen = player.Position;
        if (file.Speed > 0.5) (file.Heading, file.HasHeading) = (file.Direction, true);
        file.Unseen = 0;
        file.Seen = true;
        file.Searching = false;
        file.Decay = 0;
        Describe(file);
    }

    private void Describe(PlayerFile file)
    {
        file.Described = _surroundings.Appearance(file.Player);
        file.DescribedInVehicle = _surroundings.InVehicle(file.Player);
    }

    private void StartSearch(PlayerFile file, WorldPos at, double radius)
    {
        file.LastSeen = file.SearchCenter = at;
        file.Searching = true;
        file.Seen = false;
        file.Unseen = Rules.Level(file.Stars).LoseAfter * Settings.Escape;
        file.SearchRadius = radius * Settings.SearchRadius;
        file.Decay = 0;
        file.SightTimer = 1;
    }

    private void UpdateSearch(PlayerFile file, Player player, SimContext context)
    {
        var delta = context.Delta;
        file.SightTimer -= delta;
        if (file.SightTimer <= 0)
        {
            file.SightTimer = Rules.SightInterval;
            file.Seen = PoliceSees(player.Position);
        }
        if (file.Seen)
        {
            var driving = _surroundings.InVehicle(file.Player);
            Hint(file, driving ? 1 : 2, driving ? PoliceText.HintRespray : PoliceText.HintRun, context);
            MarkSeen(file, player);
            return;
        }

        var level = Rules.Level(file.Stars);
        var inVehicle = _surroundings.InVehicle(file.Player);
        var appearance = _surroundings.Appearance(file.Player);

        // another vehicle out of sight costs a star, once per vehicle and not too often
        if (file.Searching && file.DescribedInVehicle && inVehicle && appearance != file.Described
            && (!file.HasSwapped || appearance != file.Swapped) && Now(context) - file.SwappedAt >= Rules.SwapCooldown)
        {
            (file.Swapped, file.HasSwapped, file.SwappedAt) = (appearance, true, Now(context));
            context.Publish(new PoliceNotice(file.Player, file.Stars > 1 ? PoliceText.Swapped : PoliceText.Escaped));
            SetStars(file, file.Stars - 1, context);
            return;
        }

        file.Unseen += delta;
        if (!file.Searching)
        {
            if (file.Unseen < level.LoseAfter * Settings.Escape) return;
            file.Searching = true;
            file.SearchCenter = file.LastSeen;
            file.SearchRadius = level.SearchRadius * Settings.SearchRadius;
            file.Decay = 0;
        }
        file.SearchRadius = Math.Max(Rules.SearchMinRadius, file.SearchRadius - level.Shrink * delta);
        var outside = player.Position.DistanceTo(file.SearchCenter) > file.SearchRadius;
        var mismatch = appearance != file.Described || inVehicle != file.DescribedInVehicle;
        if (!mismatch) Hint(file, 4, PoliceText.HintSearch, context);
        else if (file.DescribedInVehicle) Hint(file, inVehicle ? 8 : 16, inVehicle ? PoliceText.HintOtherVehicle : PoliceText.HintOnFoot, context);
        else if (!inVehicle) Hint(file, 32, PoliceText.HintOutfit, context);
        file.Decay += delta * (outside ? 2 : 1) * (mismatch ? Rules.MismatchDecay : 1);
        if (file.Decay < level.Cooldown * Settings.Escape) return;
        if (file.Stars == 1) context.Publish(new PoliceNotice(file.Player, PoliceText.Escaped));
        SetStars(file, file.Stars - 1, context);
    }

    // the how and why of shaking them off, the first time it matters
    private static void Hint(PlayerFile file, int bit, TextKey text, SimContext context)
    {
        if ((file.Hinted & bit) != 0) return;
        file.Hinted |= bit;
        context.Publish(new PoliceNotice(file.Player, text));
    }

    // ---- arrest (police.js updateBust) ----

    private void UpdateArrest(PlayerFile file, Player player, SimContext context)
    {
        var mode = 0;
        if (!_surroundings.CannotBeArrested(file.Player) && !_surroundings.Airborne(file.Player))
        {
            var inVehicle = _surroundings.InVehicle(file.Player);
            if (file.Speed < (inVehicle ? Rules.CarBustMaxSpeed : Rules.FootBustMaxSpeed))
            {
                for (var i = 0; i < _units.Length && mode == 0; i++)
                {
                    var u = _units[i];
                    if (!u.Active || u.Down || u.Kind == PoliceUnitKind.Helicopter) continue;
                    var d = u.Position.DistanceTo(player.Position);
                    if (u.Kind == PoliceUnitKind.Foot) { if (d < (inVehicle ? Rules.CarBustCopRange : Rules.FootBustRange)) mode = inVehicle ? 2 : 1; }
                    else if (inVehicle && u.Speed <= 3 && d < Rules.CarBustCarRange) mode = 2;
                }
            }
        }
        if (mode == 0)
        {
            file.BustTime = Math.Max(0, file.BustTime - context.Delta * 2);
            if (file.BustTime == 0) (file.BustMode, file.BustWarned) = (0, false);
            return;
        }
        if (file.BustMode != mode) file.BustTime = 0;
        file.BustMode = mode;
        file.BustTime += context.Delta;
        if (!file.BustWarned && file.BustTime > Rules.BustWarnAfter)
        {
            file.BustWarned = true;
            if (Now(context) - file.BustWarnedAt >= Rules.BustWarnPause)
            {
                file.BustWarnedAt = Now(context);
                context.Publish(new PoliceNotice(file.Player, mode == 2 ? PoliceText.BoxedIn : PoliceText.Grabbed));
            }
        }
        if (file.BustTime >= (mode == 2 ? Rules.CarBustTime : Rules.FootBustTime)) Arrest(file, player, context);
    }

    private void Arrest(PlayerFile file, Player player, SimContext context)
    {
        var stars = file.Stars;
        var fine = _surroundings.ArrestIsFree(file.Player) ? 0 : Rules.BustFine(stars, _wallet.Balance(file.Player), FineScale?.Invoke(file.Player) ?? Settings.Fines);
        if (fine > 0 && !_wallet.TrySpend(file.Player, fine, PoliceText.FineArrest, context)) fine = 0;
        file.Heat = 0;
        file.Calling = false;
        SetStars(file, 0, context);
        file.KnownUntil = Now(context) + Rules.KnownSeconds;
        context.Publish(new PoliceNotice(file.Player, PoliceText.Arrested));
        if (fine == 0 && stars > 0 && !_surroundings.ArrestIsFree(file.Player)) context.Publish(new PoliceNotice(file.Player, PoliceText.FineWaived));
        // never more than is in the pocket, and failing during a mission costs nothing
        var seized = Now(context) - file.LootAt <= Rules.LootSeconds && !_surroundings.ArrestIsFree(file.Player) ? Math.Min(file.Loot, _wallet.Balance(file.Player)) : 0;
        file.Loot = 0;
        if (seized > 0 && _wallet.TrySpend(file.Player, seized, PoliceText.LootSeized, context))
            context.Publish(new PoliceNotice(file.Player, PoliceText.LootSeized));
        context.Publish(new PlayerArrested(file.Player, stars, fine, player.Position));
    }

    // ---- traffic fines (offences.js, flitspaal.js) ----

    private long Charge(PlayerFile file, TextKey reason, SimContext context)
    {
        var fine = Math.Min((long)Math.Round(Rules.SpeedFine * FineFactor(file.Player)), _wallet.Balance(file.Player));
        if (fine <= 0 || !_wallet.TrySpend(file.Player, fine, reason, context)) return 0;
        context.Publish(new PlayerFined(file.Player, fine, reason));
        return fine;
    }

    /// <summary>Speeding reported by the traffic system counts only when an officer is watching.</summary>
    private void Speeding(PlayerFile file, Player player, WorldPos where, SimContext context)
    {
        var now = Now(context);
        if (now - file.SpeedingAt < Rules.SpeedingCooldown || _surroundings.ExemptFromSpeeding(file.Player)) return;
        var watched = false;
        for (var i = 0; i < _units.Length && !watched; i++)
        {
            var u = _units[i];
            watched = u.Active && !u.Down && u.Position.DistanceTo(where) < Rules.SpeedingWatchRange && _surroundings.SightClear(u.Position, where);
        }
        if (!watched) return;
        file.SpeedingAt = now;
        context.Publish(new PoliceNotice(player.Id, PoliceText.Speeding));
        Charge(file, PoliceText.FineSpeeding, context);
    }

    private void CheckCameras(PlayerFile file, Player player, SimContext context)
    {
        if (_cameras.Length == 0 || !_surroundings.InVehicle(file.Player) || _surroundings.ExemptFromSpeeding(file.Player)) return;
        var kmh = file.Speed * 3.6;
        var now = Now(context);
        for (var i = 0; i < _cameras.Length; i++)
        {
            var camera = _cameras[i];
            var limit = camera.LimitKmh > 0 ? camera.LimitKmh : Rules.CameraFlatLimitKmh;
            if (_broken[i] || kmh <= limit + Rules.SpeedMarginKmh || now - file.CameraLast[i] < Rules.CameraCooldown) continue;
            if (SegmentDistance(camera.Position, file.Previous, player.Position) > Rules.CameraRadius) continue;
            file.CameraLast[i] = now;
            if (!file.CameraWarned[i])
            {
                file.CameraWarned[i] = true;
                context.Publish(new PoliceNotice(file.Player, PoliceText.CameraWarning));
            }
            else if (Charge(file, PoliceText.FineCamera, context) > 0)
                context.Publish(new PoliceNotice(file.Player, PoliceText.CameraFine));
            Record(file, i, kmh, context);
        }
    }

    /// <summary>The fastest pass of a post is kept as a trophy; the fine stays.</summary>
    private static void Record(PlayerFile file, int camera, double kmh, SimContext context)
    {
        var round = (int)Math.Round(kmh);
        var best = file.CameraBest[camera];
        if (round <= best || round >= 600) return;
        file.CameraBest[camera] = round;
        context.Publish(new SpeedCameraRecord(file.Player, camera, round, CameraMedal(round), best == 0));
    }

    /// <summary>Bronze from 100 km/h, silver from 140, gold from 180; 0 is none.</summary>
    public static int CameraMedal(double kmh) => kmh >= 180 ? 3 : kmh >= 140 ? 2 : kmh >= 100 ? 1 : 0;

    private static double SegmentDistance(WorldPos p, WorldPos a, WorldPos b)
    {
        var (dx, dy) = (b.X - a.X, b.Y - a.Y);
        var length = dx * dx + dy * dy;
        var t = length < 1e-9 ? 0 : Math.Clamp(((p.X - a.X) * dx + (p.Y - a.Y) * dy) / length, 0, 1);
        return p.DistanceTo(new WorldPos(a.X + dx * t, a.Y + dy * t));
    }

    // ---- save ----

    /// <summary>Units are not saved: they drive in again from out of sight.</summary>
    public JsonNode Save()
    {
        var players = new JsonArray();
        foreach (var file in _files) players.Add(file.Save());
        var broken = new JsonArray();
        for (var i = 0; i < _broken.Length; i++)
            if (_broken[i]) broken.Add(i);
        return new JsonObject { ["players"] = players, ["broken"] = broken };
    }

    public void Load(JsonNode data)
    {
        _files.Clear();
        for (var i = 0; i < _units.Length; i++) _units[i].Active = false;
        Array.Clear(_shots);
        Array.Clear(_broken);
        foreach (var saved in data["players"].Items())
            File(new PlayerId(saved["player"].Int())).Load(saved);
        foreach (var camera in data["broken"].Items())
            if (camera.Int() is var i && i >= 0 && i < _broken.Length) _broken[i] = true;
    }
}

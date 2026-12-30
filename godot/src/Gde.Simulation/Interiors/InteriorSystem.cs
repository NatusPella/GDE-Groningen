using Gde.Core;

namespace Gde.Interiors;

/// <summary>
/// Who is inside which building, and burglary. A broken lock, a resident and taken loot are world state, the same for
/// everyone; the bag, the quota, the wary homes, the neighbours' memory and the police belong to one player.
/// </summary>
public sealed partial class InteriorSystem : ISystem
{
    public const double ComeRoundSeconds = 60;
    private const double DoorReach = 2.4, ShotReach = 4.5, StrikeReach = 2, ShotRange = 14, LootReach = 1.2;

    private sealed class Home
    {
        public required long Building;
        public required int Flat;
        public required InteriorPlan Plan;
        /// <summary>What a player remembers this home by: every apartment counts as a home of its own.</summary>
        public long Id => Flat == 0 ? Building : (long)Plan.Seed;
        public Resident Resident;
        public (double U, double V) Spot;
        public List<(double U, double V)> Loot = [];
        public bool Open, Loud, Seen, Tossed;
        /// <summary>A guest's copy of "something was noticed here".</summary>
        public bool Noticed;
        public int Kicks, Taken;
        public double Noise;
        /// <summary>Seconds until a knocked-out resident comes round and phones about <see cref="ReportAbout"/>.</summary>
        public double ReportIn;
        public int ReportAbout;
        public List<int> Appeased = [];
    }

    private sealed class Visitor
    {
        public required int Id;
        public long Inside;
        public int Flat, Level, PickFlat, BurgledFlat;
        public bool Sneaking, Moving;
        public WorldPos LastPosition;
        public LockPick? Pick;
        public bool PickBack;
        public long PickAt, BrokenPick;
        public double KickAt = -9, SignalAt = -99, BurgledAt = -999999;
        public long Burgled;
        public List<int> Bag = [];
        /// <summary>Who helped with what is in the bag, and who stood lookout for the home being burgled.</summary>
        public HashSet<int> Partners = [], Lookouts = [];
        /// <summary>A guest's copy of the lock bar.</summary>
        public IndoorState? Mirrored;
        public WorldPos BagDoor;
        public int QuotaDay, QuotaCount;
        public Dictionary<long, double> Wary = [];
        public List<(int X, int Y, int Count, double At, List<long> Homes)> Neighbours = [];
        public long TakenValue;
        /// <summary>Sjabbe's wish is in the bag, and the last day he paid for one.</summary>
        public bool Wished;
        public int WishDay;
    }

    private readonly IWallet _wallet;
    private readonly IInteriorSurroundings _surroundings;
    private readonly BurglaryRules _rules;
    private readonly InteriorPlanner _planner;
    private readonly Dictionary<(long Building, int Flat), Home> _homes = [];
    private readonly Dictionary<int, Visitor> _visitors = [];

    public InteriorSystem(InteriorContent content, IWallet wallet, IInteriorSurroundings surroundings)
    {
        (_wallet, _surroundings) = (wallet, surroundings);
        _rules = new BurglaryRules(content.Burglary);
        _planner = new InteriorPlanner(content);
    }

    /// <summary>What the neighbours of a street remember from the old game; a street this game already knows keeps its own.</summary>
    public void ImportNeighbours(PlayerId player, IReadOnlyList<(int X, int Y, int Count, double Age)> memories, SimContext context)
    {
        if (memories.Count == 0) return;
        if (!_visitors.TryGetValue(player.Value, out var v)) _visitors[player.Value] = v = new Visitor { Id = player.Value };
        var rules = _rules.Data.Neighbours;
        var now = context.Tick * Simulation.TickSeconds;
        foreach (var m in memories)
            if (m.Age <= rules.Memory && v.Neighbours.Count < rules.Max && v.Neighbours.FindIndex(n => n.X == m.X && n.Y == m.Y) < 0)
                v.Neighbours.Add((m.X, m.Y, m.Count, now - m.Age, []));
    }

    /// <summary>How often the neighbours of the street at this cell recognise the player.</summary>
    public int NeighboursRemember(PlayerId player, int x, int y)
    {
        if (!_visitors.TryGetValue(player.Value, out var v)) return 0;
        foreach (var n in v.Neighbours)
            if (n.X == x && n.Y == y) return n.Count;
        return 0;
    }

    public string Key => "interiors";
    public BurglaryRules Rules => _rules;

    // ---- queries (presentation and networking) ----

    public long InsideOf(PlayerId player) => _visitors.TryGetValue(player.Value, out var v) ? v.Inside : 0;

    /// <summary>A door a player can walk through: a business, a home that stands open, an own home or a broken lock.</summary>
    public bool DoorOpen(PlayerId player, InteriorPlan plan) =>
        !plan.IsHome ? InsideOf(player) == plan.Building || _shopsOpen.Contains(player.Value) || !_surroundings.Closed(player, plan)
            : _doorsOpen.Contains(player.Value) || _surroundings.Owns(player, plan.Building) || _planner.HomeStandsOpen(plan.Seed) || BrokenOpen(plan.Building);

    // each player's own setting, told by a command; not saved
    private readonly HashSet<int> _shopsOpen = [], _doorsOpen = [];

    /// <summary>"Winkels altijd open" and "Alle deuren open" of one player.</summary>
    public void SetAccess(PlayerId player, bool shopsAlwaysOpen, bool allDoorsOpen)
    {
        if (shopsAlwaysOpen) _shopsOpen.Add(player.Value);
        else _shopsOpen.Remove(player.Value);
        if (allDoorsOpen) _doorsOpen.Add(player.Value);
        else _doorsOpen.Remove(player.Value);
    }

    /// <summary>The plan of the building somebody is in.</summary>
    public InteriorPlan? PlanOf(PlayerId player) => InsideOf(player) is var building and not 0 ? _surroundings.Plan(building) : null;

    // further than the deepest hall or church reaches from its front door
    private const double Depth = 120;

    /// <summary>Whether this spot is indoors for this player: they are in a building and it is that one's ground. A spot
    /// inside walls is then where they belong, not one to step out of.</summary>
    public bool Holds(PlayerId player, double x, double y) => PlanOf(player) is { } plan && plan.Door.DistanceTo(new WorldPos(x, y)) < Depth;

    /// <summary>Whether somebody stands within <paramref name="radius"/> of a piece of furnishing of this kind.</summary>
    public bool ByItem(PlayerId player, WorldPos at, string type, double radius)
    {
        if (PlanOf(player) is not { } plan) return false;
        foreach (var item in plan.Layout.Items)
            if (item.Type == type && plan.Frame.ToWorld(item.U + item.W / 2, item.V + item.D / 2).DistanceTo(at) <= radius + Math.Max(item.W, item.D) / 2)
                return true;
        return false;
    }

    /// <summary>The floor level somebody is drawn on; 0 downstairs and outside.</summary>
    public int LevelOf(PlayerId player) => _visitors.TryGetValue(player.Value, out var v) && v.Inside != 0 ? v.Level : 0;

    /// <summary>
    /// The room above the ground floor somebody is in: two players see each other when these are equal. Downstairs
    /// and outside are one (the walls do the rest), as the room code of the JavaScript game (multiplayerroom.js).
    /// </summary>
    public (long Building, int Level) Storey(PlayerId player) => LevelOf(player) is var level and > 0 ? (InsideOf(player), level) : default;

    // in the home's own room: the apartment, or the ground floor for a home behind the street door
    private static bool InRoom(Visitor v, Home home) => v.Inside == home.Building && v.Flat == home.Flat && (v.Flat != 0 || v.Level == 0);

    public bool BrokenOpen(long building, int flat = 0) => _homes.TryGetValue((building, flat), out var h) && h.Open;

    /// <summary>The level of the apartment the player is in, 0 when not in one.</summary>
    public int FlatOf(PlayerId player) => _visitors.TryGetValue(player.Value, out var v) ? v.Flat : 0;

    /// <summary>A locked apartment door can be broken into; in the building the player lives in none can.</summary>
    public bool CanBurgleFlat(PlayerId player, InteriorPlan plan, int flat) =>
        FlatPlans.Of(plan, flat) is not null && !BrokenOpen(plan.Building, flat) && !_surroundings.Owns(player, plan.Building) && !_doorsOpen.Contains(player.Value);

    public bool CanBurgle(PlayerId player, InteriorPlan plan) => plan.IsHome && !DoorOpen(player, plan);

    public bool TryGetResident(long building, out Resident resident, out WorldPos position, int flat = 0)
    {
        if (!_homes.TryGetValue((building, flat), out var h) || !h.Open) { (resident, position) = (default, default); return false; }
        (resident, position) = (h.Resident, h.Plan.Frame.ToWorld(h.Spot.U, h.Spot.V));
        return resident.State != ResidentState.Away;
    }

    public bool TryGetPick(PlayerId player, out double position, out double zoneFrom, out double zoneTo, out int pin, out int misses)
    {
        (position, zoneFrom, zoneTo, pin, misses) = (0, 0, 0, 0, 0);
        if (!_visitors.TryGetValue(player.Value, out var v)) return false;
        if (v.Mirrored is { } seen)
        {
            (position, zoneFrom, zoneTo, pin, misses) = (seen.Position, seen.From, seen.To, seen.Pin, seen.Misses);
            return true;
        }
        if (v.Pick is not { } pick) return false;
        var (centre, width) = _rules.Zone(pick);
        (position, zoneFrom, zoneTo, pin, misses) = (pick.Position, centre - width / 2, centre + width / 2, pick.Pin, pick.Misses);
        return true;
    }

    /// <summary>What the locked door of a home gives away (the resident as it is now, or as the hour has it).</summary>
    public TextKey DoorSignal(InteriorPlan plan) => BurglaryRules.DoorSignal(plan.Seed, _surroundings.Hour,
        _homes.TryGetValue((plan.Building, 0), out var h) ? h.Resident.State : _rules.NewResident(plan.Seed, _surroundings.Hour).State);

    /// <summary>Somebody talked their way out here: the resident no longer minds this player (not mirrored to a guest).</summary>
    public bool Appeased(PlayerId player, long building, int flat = 0) => _homes.TryGetValue((building, flat), out var h) && h.Appeased.Contains(player.Value);

    /// <summary>What lies on a loot spot, for the screens to draw; null where no home is.</summary>
    public string? LootId(long building, int flat, int index) =>
        _homes.TryGetValue((building, flat), out var h) ? _rules.Loot(h.Plan.Seed, index).Kind.Id : null;

    /// <summary>Loot spots of a broken-open home that still hold something.</summary>
    public IEnumerable<(int Index, WorldPos Position)> LootSpots(long building, int flat = 0)
    {
        if (!_homes.TryGetValue((building, flat), out var h) || !h.Open) yield break;
        for (var i = 0; i < h.Loot.Count; i++)
            if ((h.Taken & (1 << i)) == 0) yield return (i, h.Plan.Frame.ToWorld(h.Loot[i].U, h.Loot[i].V));
    }

    public int BagCount(PlayerId player) => _visitors.TryGetValue(player.Value, out var v) ? v.Bag.Count : 0;
    public long BagValue(PlayerId player) => _visitors.TryGetValue(player.Value, out var v) ? v.Bag.Sum() : 0;

    // ---- commands ----

    public void Handle(ICommand command, SimContext context)
    {
        if (context.Find(command.Player) is not { } player) return;
        switch (command)
        {
            case EnterBuilding c: Enter(player, c.Building, c.Back, context); break;
            case LeaveBuilding: Leave(VisitorOf(player), context); break;
            case SetSneaking c: VisitorOf(player).Sneaking = c.Sneaking; break;
            case SetDoorAccess c: SetAccess(player.Id, c.ShopsAlwaysOpen, c.AllDoorsOpen); break;
            case StartLockPick c: StartPick(player, c.Building, c.Flat, c.Back, context); break;
            case EnterFlat c: IntoFlat(player, c.Flat, context); break;
            case LeaveFlat: VisitorOf(player).Flat = 0; break;
            case SetFloor c when VisitorOf(player) is { Inside: not 0 } on: on.Level = Math.Clamp(c.Level, 0, 63); break;
            case PressLockPick: PressPick(player, context); break;
            case KickDoor c: Kick(player, c.Building, c.Flat, c.Back, context); break;
            case ShootLock c: Shoot(player, c.Building, c.Flat, c.Back, context); break;
            case StrikeResident c: Strike(player, c.Shot, context); break;
            case TalkOut: Talk(player, context); break;
            case TakeLoot: Take(player, context); break;
            case BuyAtCounter: Buy(player, context); break;
            case TossCoin: Toss(player, context); break;
            case LookoutSignal c: Signal(player, c.Distract, context); break;
        }
    }

    // the desk is found from the position the simulation knows, so a guest cannot buy from across the street
    private void Buy(Player player, SimContext context)
    {
        if (InsideOf(player.Id) is not (var building and not 0) || _surroundings.Plan(building) is not { } plan) return;
        var (u, v) = plan.Frame.ToLocal(player.Position.X, player.Position.Y);
        if (Counters.At(plan, plan.Layout, u, v) is not { } good) return;
        if (!_wallet.TrySpend(player.Id, good.Price, good.Name, context))
        {
            Notice(context, player.Id.Value, InteriorText.Short);
            return;
        }
        if (good.Health > 0) context.Publish(new Gde.Combat.HealPlayer(player.Id, good.Health));
        Notice(context, player.Id.Value, InteriorText.Bought);
    }

    private Visitor VisitorOf(Player player)
    {
        if (!_visitors.TryGetValue(player.Id.Value, out var v))
            _visitors[player.Id.Value] = v = new Visitor { Id = player.Id.Value, LastPosition = player.Position };
        return v;
    }

    private static void Notice(SimContext context, int player, TextKey text, long amount = 0) =>
        context.Publish(new InteriorNotice(new PlayerId(player), text, amount));

    private void Enter(Player player, long building, bool back, SimContext context)
    {
        if (_surroundings.Plan(building) is not { } plan) return;
        var v = VisitorOf(player);
        if (v.Inside == building || back && plan.Back is null || player.Position.DistanceTo(back ? plan.BackDoor : plan.Door) > DoorReach) return;
        if (!DoorOpen(player.Id, plan))
        {
            Notice(context, v.Id, InteriorText.Locked);
            return;
        }
        Leave(v, context);
        (v.Flat, v.Level) = (0, 0);
        v.Inside = building;
        v.Pick = null;
        context.Publish(new BuildingEntered(player.Id, building));
    }

    private static void Leave(Visitor v, SimContext context)
    {
        if (v.Inside == 0) return;
        context.Publish(new BuildingLeft(new PlayerId(v.Id), v.Inside));
        v.Inside = 0;
        (v.Flat, v.Level) = (0, 0);
        v.TakenValue = 0;
    }

    // behind a gallery door: only a door somebody opens, or one that was broken open
    private void IntoFlat(Player player, int flat, SimContext context)
    {
        var v = VisitorOf(player);
        if (v.Inside == 0 || _surroundings.Plan(v.Inside) is not { Baked: { } baked } plan || FlatPlans.Of(plan, flat) is null) return;
        var level = baked.Levels[flat];
        if (!BrokenOpen(v.Inside, flat) && !_surroundings.Owns(player.Id, v.Inside) && !_doorsOpen.Contains(v.Id)
            && FlatAccess.Ring(plan.Seed, level.Floor, level.Apartment, _surroundings.Hour) is not DoorAnswer.Open) return;
        v.Flat = flat;
        v.Pick = null;
    }

    private Home HomeOf(InteriorPlan plan, int flat = 0)
    {
        if (_homes.TryGetValue((plan.Building, flat), out var h)) return h;
        var home = flat == 0 ? plan : FlatPlans.Of(plan, flat)!;
        var resident = _rules.NewResident(home.Seed, _surroundings.Hour);
        // a flat to let has nobody in it
        if (flat != 0 && plan.Baked!.Levels[flat] is var level && FlatAccess.Ring(plan.Seed, level.Floor, level.Apartment, 12) == DoorAnswer.Empty)
            resident.State = ResidentState.Away;
        h = NewHome(home, resident, flat);
        _homes[(plan.Building, flat)] = h;
        return h;
    }

    private Home NewHome(InteriorPlan plan, Resident resident, int flat)
    {
        // resident and loot stand on reachable floor, the same for everyone
        var spots = plan.Layout.Grid(flat == 0 ? null : FlatPlans.Entrance(plan.Layout)).Spots(_rules.LootCount(plan.Seed) + 1, new DeterministicRandom(plan.Seed ^ 0x5851f42d4c957f2d));
        var home = new Home { Building = plan.Building, Flat = flat, Plan = plan, Resident = resident };
        home.Spot = spots.Count > 0 ? spots[0] : (0, plan.Layout.Hall.V1 - 0.5);
        home.Loot = spots.Skip(1).ToList();
        return home;
    }

    /// <summary>The plan of a locked home the player stands at the door of, or null.</summary>
    private InteriorPlan? LockedDoor(Player player, long building, double reach, bool back = false)
    {
        if (_surroundings.Plan(building) is not { IsHome: true } plan || DoorOpen(player.Id, plan) || back && plan.Back is null) return null;
        return VisitorOf(player).Inside == 0 && player.Position.DistanceTo(back ? plan.BackDoor : plan.Door) <= reach ? plan : null;
    }

    /// <summary>The home whose lock the player stands at: the street door, or an apartment door on the gallery inside.</summary>
    private (InteriorPlan Plan, WorldPos Door)? LockAt(Player player, long building, int flat, bool back, double reach)
    {
        if (flat == 0) return LockedDoor(player, building, reach, back) is { } street ? (street, back ? street.BackDoor : street.Door) : null;
        var v = VisitorOf(player);
        if (v.Inside != building || v.Flat != 0 || _surroundings.Plan(building) is not { } block || !CanBurgleFlat(player.Id, block, flat)) return null;
        var door = FlatPlans.Door(block, flat);
        // an apartment is aimed at and reached as on the street: the reach of a shot is for the street only
        return player.Position.DistanceTo(door) <= reach ? (block, door) : null;
    }

    private void StartPick(Player player, long building, int flat, bool back, SimContext context)
    {
        var v = VisitorOf(player);
        if (v.Pick is not null || LockAt(player, building, flat, back, DoorReach) is not { } at) return;
        var home = HomeOf(at.Plan, flat);
        if (v.BrokenPick == home.Id) return;
        v.Pick = _rules.NewPick(home.Plan.Seed + (ulong)home.Kicks);
        (v.PickAt, v.PickFlat, v.PickBack) = (building, flat, back);
    }

    private void PressPick(Player player, SimContext context)
    {
        var v = VisitorOf(player);
        if (v.Pick is not { } pick || !_homes.TryGetValue((v.PickAt, v.PickFlat), out var home)) return;
        home.Noise = Math.Max(home.Noise, _rules.Data.Noise.Lockpick);
        switch (_rules.Press(pick))
        {
            case PickOutcome.Hit: Notice(context, v.Id, InteriorText.PickHit); break;
            case PickOutcome.Miss: Notice(context, v.Id, InteriorText.PickMiss); break;
            case PickOutcome.Broken:
                Notice(context, v.Id, InteriorText.PickBroken);
                (v.Pick, v.BrokenPick) = (null, home.Id);
                break;
            case PickOutcome.Open: Open(home, v, InteriorText.OpenedPick, context); break;
        }
    }

    // at the back there is a garden between the door and the neighbours: a kick is heard half as often
    private void Bang(Home home, Player player, bool shot, bool back, SimContext context)
    {
        home.Noise = Math.Max(home.Noise, shot ? _rules.Data.Noise.Shot : _rules.Data.Noise.Kick);
        home.Loud = true;
        var roll = BurglaryRules.Roll(home.Plan.Seed, 500 + home.Kicks);
        if (BurglaryRules.NeighboursHear(shot, back ? roll * 2 : roll))
            context.Publish(new BurglaryNoise(player.Id, back ? home.Plan.BackDoor : home.Plan.Door));
    }

    private void Kick(Player player, long building, int flat, bool back, SimContext context)
    {
        var v = VisitorOf(player);
        var now = context.Tick * Simulation.TickSeconds;
        if (now - v.KickAt < 0.9 || LockAt(player, building, flat, back, DoorReach) is not { } at) return;
        v.KickAt = now;
        v.Pick = null;
        var home = HomeOf(at.Plan, flat);
        var attempt = home.Kicks++;
        Bang(home, player, false, back, context);
        if (BurglaryRules.Roll(home.Plan.Seed, 300 + attempt) < BurglaryRules.KickChance(attempt)) Open(home, v, InteriorText.OpenedKick, context);
        else Notice(context, v.Id, InteriorText.KickHeld);
    }

    private void Shoot(Player player, long building, int flat, bool back, SimContext context)
    {
        if (!_surroundings.HasLoadedGun(player.Id) || LockAt(player, building, flat, back, ShotReach) is not { } at) return;
        // the muzzle must point at the door; Heading is radians, 0 east
        var aim = Math.Atan2(at.Door.Y - player.Position.Y, at.Door.X - player.Position.X);
        if (player.Position.DistanceTo(at.Door) > 0.3 && Math.Abs(Math.IEEERemainder(player.Heading - aim, Math.Tau)) >= 0.7) return;
        var v = VisitorOf(player);
        var home = HomeOf(at.Plan, flat);
        home.Kicks++;
        Bang(home, player, true, back, context);
        Open(home, v, InteriorText.OpenedShot, context);
    }

    private void Open(Home home, Visitor v, TextKey text, SimContext context)
    {
        home.Open = true;
        v.Pick = null;
        (v.Burgled, v.BurgledFlat) = (home.Building, home.Flat);
        v.BurgledAt = context.Tick * Simulation.TickSeconds;
        v.Lookouts.Clear();
        Notice(context, v.Id, text);
        // a wary home: the resident is up and waiting
        if (v.Wary.TryGetValue(home.Id, out var until) && GameHours < until)
        {
            home.Resident = new Resident { State = ResidentState.Awake, Sleep = 1 };
            Notice(context, v.Id, InteriorText.Wary);
        }
        context.Publish(new HomeBrokenOpen(home.Building, new PlayerId(v.Id), home.Flat));
        context.Publish(new ResidentChanged(home.Building, home.Resident.State, home.Flat));
    }

    private double GameHours => _surroundings.Day * 24 + _surroundings.Hour;

    private void Strike(Player player, bool shot, SimContext context)
    {
        var v = VisitorOf(player);
        if (!_homes.TryGetValue((v.Inside, v.Flat), out var home) || !InRoom(v, home) || !home.Open || home.Resident.State is ResidentState.Away or ResidentState.Down) return;
        if (shot && !_surroundings.HasLoadedGun(player.Id)) return;
        var at = home.Plan.Frame.ToWorld(home.Spot.U, home.Spot.V);
        if (player.Position.DistanceTo(at) > (shot ? ShotRange : StrikeReach)) return;
        var (u, w) = home.Plan.Frame.ToLocal(player.Position.X, player.Position.Y);
        if (!home.Plan.Layout.Sees(u, w, home.Spot.U, home.Spot.V)) return;
        home.Noise = Math.Max(home.Noise, shot ? _rules.Data.Noise.Shot : _rules.Data.Noise.Strike);
        home.Loud = true;
        // a call that already went through is not undone: that resident only stops moving
        if (home.Resident.State != ResidentState.Called) (home.ReportIn, home.ReportAbout) = (ComeRoundSeconds, v.Id);
        home.Resident.State = ResidentState.Down;
        Notice(context, v.Id, InteriorText.Down);
        context.Publish(new ResidentChanged(home.Building, home.Resident.State, home.Flat));
    }

    private void Talk(Player player, SimContext context)
    {
        var v = VisitorOf(player);
        if (!_homes.TryGetValue((v.Inside, v.Flat), out var home) || !InRoom(v, home) || !BurglaryRules.CanTalk(home.Resident) || home.Appeased.Contains(v.Id)) return;
        var fee = _rules.TalkFee(home.Plan.Seed, v.TakenValue);
        if (!_wallet.TrySpend(player.Id, fee, InteriorText.TalkPlain, context))
        {
            Notice(context, v.Id, InteriorText.TalkShort, fee);
            return;
        }
        home.Appeased.Add(v.Id);
        home.Resident.State = ResidentState.Awake;
        (home.Resident.Seeing, home.Resident.CallLeft, home.Resident.Alert) = (0, 0, 0);
        Notice(context, v.Id, _rules.ResidentType(home.Plan.Seed) switch { "shy" => InteriorText.TalkShy, "app" => InteriorText.TalkApp, _ => InteriorText.TalkPlain }, fee);
        if (_rules.TalkReputation(home.Plan.Seed) is var delta && delta < 0) context.Publish(new ReputationDeed(player.Id, delta));
        context.Publish(new ResidentChanged(home.Building, home.Resident.State, home.Flat));
    }

    private void Take(Player player, SimContext context)
    {
        var v = VisitorOf(player);
        if (!_homes.TryGetValue((v.Inside, v.Flat), out var home) || !InRoom(v, home) || !home.Open) return;
        var (u, w) = home.Plan.Frame.ToLocal(player.Position.X, player.Position.Y);
        var index = -1;
        var best = LootReach;
        for (var i = 0; i < home.Loot.Count; i++)
        {
            var d = Math.Sqrt(Math.Pow(home.Loot[i].U - u, 2) + Math.Pow(home.Loot[i].V - w, 2));
            if ((home.Taken & (1 << i)) == 0 && d <= best) (index, best) = (i, d);
        }
        if (index < 0) { Notice(context, v.Id, InteriorText.Empty); return; }
        if (home.Appeased.Contains(v.Id)) { Notice(context, v.Id, InteriorText.Agreed); return; }
        var day = _surroundings.Day;
        if (v.QuotaDay != day) (v.QuotaDay, v.QuotaCount) = (day, 0);
        if (v.QuotaCount >= _rules.Data.LootPerDay) { Notice(context, v.Id, InteriorText.Quota); return; }
        if (v.Bag.Count >= _rules.Data.BagSize) { Notice(context, v.Id, InteriorText.BagFull); return; }
        var clean = !home.Loud && !home.Seen && home.Resident.State is ResidentState.Asleep or ResidentState.Away;
        var (kind, value) = _rules.Loot(home.Plan.Seed, index);
        value = _rules.LootValue(value, clean);
        home.Taken |= 1 << index;
        v.QuotaCount++;
        v.Bag.Add(value);
        if (kind.Id == _rules.Wish(day).Id && v.WishDay != day) v.Wished = true;
        // whoever is in the home too, or stands lookout for it, gets a fair share of this bag
        v.Partners.UnionWith(v.Lookouts);
        for (var i = 0; i < context.Players.Count; i++)
            if (context.Players[i] is { Connected: true } mate && mate.Id.Value != v.Id && _visitors.TryGetValue(mate.Id.Value, out var m) && InRoom(m, home))
                v.Partners.Add(m.Id);
        v.BagDoor = home.Plan.Door;
        v.TakenValue += value;
        v.Wary[home.Id] = GameHours + (home.Loud || home.Seen ? _rules.Data.AlertLoudHours : _rules.Data.AlertCleanHours);
        Notice(context, v.Id, clean ? InteriorText.LootClean : InteriorText.Loot, value);
        context.Publish(new LootTaken(player.Id, home.Building, index, new TextKey("interiors.item." + kind.Id), value, clean, home.Flat));
    }

    private void Toss(Player player, SimContext context)
    {
        var v = VisitorOf(player);
        if (!_homes.TryGetValue((v.Inside, v.Flat), out var home) || !InRoom(v, home) || !home.Open || home.Resident.State != ResidentState.Awake || home.Resident.Seeing > 0) return;
        if (home.Tossed) { Notice(context, v.Id, InteriorText.TossUsed); return; }
        home.Tossed = true;
        home.Resident.Distracted = _rules.Data.Resident.Distracted;
        Notice(context, v.Id, InteriorText.Tossed);
    }

    /// <summary>The to-do list of a broken-open home: what is left to take, and whether nothing was noticed.</summary>
    public (int Left, int Total, bool Quiet) Job(long building, int flat = 0)
    {
        if (!_homes.TryGetValue((building, flat), out var h)) return (0, 0, true);
        return (h.Loot.Count - System.Numerics.BitOperations.PopCount((uint)h.Taken), h.Loot.Count, !(h.Loud || h.Seen || h.Noticed));
    }

    private void Signal(Player player, bool distract, SimContext context)
    {
        var v = VisitorOf(player);
        var now = context.Tick * Simulation.TickSeconds;
        var rules = _rules.Data.Lookout;
        if (v.Inside != 0 || now - v.SignalAt < rules.Wait) return;
        v.SignalAt = now;
        var reached = 0;
        foreach (var other in _visitors.Values)
        {
            if (other.Id == v.Id || now - other.BurgledAt > rules.Valid || !_homes.TryGetValue((other.Burgled, other.BurgledFlat), out var home)) continue;
            if (context.Find(new PlayerId(other.Id)) is not { Connected: true } burglar) continue;
            if (Math.Min(player.Position.DistanceTo(burglar.Position), player.Position.DistanceTo(home.Plan.Door)) > rules.Reach) continue;
            reached++;
            other.Lookouts.Add(v.Id);
            var state = home.Resident.State;
            if (!distract) Notice(context, other.Id, state is ResidentState.Awake or ResidentState.Calling ? InteriorText.LookoutAwake : InteriorText.LookoutClear);
            else if (state == ResidentState.Calling) Notice(context, other.Id, InteriorText.LookoutLate);
            else if (state is ResidentState.Awake or ResidentState.Asleep)
            {
                (home.Resident.Distracted, home.Resident.Seeing) = (_rules.Data.Resident.Distracted, 0);
                Notice(context, other.Id, InteriorText.LookoutDistract);
            }
        }
        Notice(context, v.Id, reached > 0 ? InteriorText.LookoutSent : InteriorText.LookoutNobody);
    }
}

using Gde.Activities;
using Gde.Core;
using Gde.Economy;
using Gde.Environment;
using Gde.Police;
using Gde.Saving;
using Gde.Story;
using Gde.Vehicles;

namespace Gde.Progress;

/// <summary>
/// Achievements, statistics, discoveries and records, each of one player. Playing along in somebody
/// else's world counts for your own progress; nothing is shared and nothing is lost on leaving.
/// </summary>
public sealed partial class ProgressSystem(ProgressCatalog catalog, IWallet? wallet = null,
    IProgressSurroundings? surroundings = null, Func<PlayerId, ImportedAchievements?>? imported = null) : ISystem, Gde.Saving.IAdoptsPlayer
{
    private const int SampleTicks = 15;
    private const int SlowTicks = 60;
    private const double DwellSeconds = 2;
    private const double TogetherMinimum = 2;

    private sealed class NoSurroundings : IProgressSurroundings;

    private readonly IProgressSurroundings _world = surroundings ?? new NoSurroundings();
    private readonly Dictionary<PlayerId, State> _players = [];
    private readonly Dictionary<EntityId, PlayerId> _drivers = [];
    private readonly Dictionary<int, string> _shiftJobs = [];
    private readonly Dictionary<(int Shift, PlayerId Player), int> _streaks = [];
    private readonly HashSet<(PlayerId Player, string Activity)> _fell = [];
    private double _sun = double.NaN;

    public string Key => "progress";

    /// <summary>While true nothing is earned or counted for this player (a cheat that changes the game is on).</summary>
    public Func<PlayerId, bool>? Blocked { get; set; }

    private bool Held(PlayerId player) => Blocked?.Invoke(player) ?? false;

    public void Handle(ICommand command, SimContext context)
    {
        if (command is MarkAchievementsSeenCommand seen) Get(seen.Player).Fresh.Clear();
    }

    public void Tick(SimContext context)
    {
        var sunrise = _sun < 0 && _world.SunElevation >= 0 && _world.Hour < 12;
        _sun = _world.SunElevation;
        var players = context.Players;
        var connected = 0;
        for (var i = 0; i < players.Count; i++)
            if (players[i].Connected) connected++;

        for (var i = 0; i < players.Count; i++)
        {
            var player = players[i];
            if (!player.Connected) continue;
            var state = Get(player.Id);
            Move(player, state, context);
            if (connected >= TogetherMinimum) Add(player.Id, "multiplayerTime", context.Delta, context);
            if (state.Wanted > 0)
            {
                state.WantedSeconds += context.Delta;
                Max(player.Id, "wantedStreak", Math.Floor(state.WantedSeconds), context);
            }
            if (state.Escaped)
            {
                state.Escaped = false;
                Unlock(player.Id, "ontsnapt_5", context);
            }
            if (sunrise) Unlock(player.Id, "zonsopgang", context);
            if (context.Tick % SampleTicks == 0)
            {
                Look(player, state, context);
                LookFurther(player, state, context);
            }
            if (context.Tick % SlowTicks == 0 && wallet is not null) Max(player.Id, "maxMoney", wallet.Balance(player.Id), context);
        }
    }

    private void Move(Player player, State state, SimContext context)
    {
        var vehicle = _world.Vehicle(player.Id);
        var at = player.Position;
        if (state.HasPosition)
        {
            var d = state.Position.DistanceTo(at);
            // a jump is a teleport, not travel
            if (d > 0 && d < 60 * context.Delta + 1)
                Add(player.Id, vehicle is { } v ? v.Kind == "boot" ? "sailed" : "driven" : _world.Swimming(player.Id) ? "swum" : "walked", d, context);
        }
        (state.Position, state.HasPosition) = (at, true);
        var swimming = vehicle is null && _world.Swimming(player.Id);
        // out of the water within the ring of canals: up the quay
        if (state.Swam && !swimming && vehicle is null && at.DistanceTo(Martini) < CanalRing) Unlock(player.Id, "kade_klim", context);
        state.Swam = swimming;

        if (vehicle is not { } now)
        {
            state.VehicleKind = null;
            return;
        }
        if (state.VehicleKind != now.Kind)
        {
            state.VehicleKind = now.Kind;
            Find(player.Id, "vehicleTypes", now.Kind, context);
            if (!now.Own && now.Kind is "bus" or "politieauto") Unlock(player.Id, now.Kind, context);
        }
        if (now.Driver && now.Kind != "boot") Max(player.Id, "topSpeed", Math.Round(Math.Abs(now.Speed) * 3.6), context);
    }

    private void Look(Player player, State state, SimContext context)
    {
        var at = player.Position;
        var district = _world.District(at);
        if (district is not null && _world.Neighbourhoods is > 0 and var total && Find(player.Id, "bezocht", district, context))
            Max(player.Id, "kaartVerkend", new Tally(Get(player.Id).Sets["bezocht"].Count, total).Percentage, context);
        if (district != state.District) (state.District, state.Dwell) = (district, 0);
        else if (district is not null && (state.Dwell += SampleTicks * context.Delta) >= DwellSeconds) Find(player.Id, "wijken", district, context);
        if (_world.Landmark(at) is { } landmark) Find(player.Id, "landmarks", landmark, context);
        if (_world.InOmmeland(at)) Unlock(player.Id, "ommelanden", context);
        if (_world.Thunder(at)) Unlock(player.Id, "onweer", context);
    }

    public void On(IEvent happened, SimContext context)
    {
        var feeds = catalog.Feeds;
        switch (happened)
        {
            case PlayerJoined e: Get(e.Player).Reset(); break;
            case PlayerLeft e: Left(e.Player); break;
            case StatRecorded { Count: > 0 } e when !feeds.OwnStats.Contains(e.Stat):
                if (feeds.MaxStats.Contains(e.Stat)) Max(e.Player, e.Stat, e.Count, context);
                else Add(e.Player, e.Stat, e.Count, context);
                break;
            case UniqueFound e: Find(e.Player, e.Set, e.Value, context); break;
            case AchievementEarned e: Unlock(e.Player, e.Id, context); break;
            case ResultRecorded e: Record(e, context); break;
            case StepCompleted e when feeds.MissionSteps.TryGetValue(e.Step, out var mission):
                Unlock(e.Player, $"m{mission}_klaar", context);
                break;
            case ItemDiscovered e: Find(e.Player, e.Set, e.Item, context); break;
            case AnimalPetted e: Add(e.Player, "aaien", 1, context); break;
            case ActivityStarted e: _fell.Remove((e.Player, e.Activity)); break;
            case ActivityCue e: Cue(e, context); break;
            case ActivityFinished e when feeds.Activities.TryGetValue(e.Activity, out var feed): Finished(e, feed, context); break;
            case CrimeCommitted { Kind: CrimeKind.Theft } e: Add(e.Player, "stolen", 1, context); break;
            case VehicleEntered { Seat: 0 } e: _drivers[e.Vehicle] = e.Player; break;
            case VehicleWrecked e when _drivers.Remove(e.Vehicle, out var driver): Add(driver, "wrecks", 1, context); break;
            case WantedChanged e: Wanted(e, context); break;
            case PlayerArrested e: Caught(e.Player, "opgepakt", context); break;
            case PlayerDowned { ByPlayer: false } e: Caught(e.Player, "wasted", context); break;
            case PoliceNotice e when e.Text == PoliceText.CameraFine: Unlock(e.Player, "geflitst", context); break;
            case MoneyChanged { Delta: < 0 } e when e.Reason == Gde.Economy.Texts.Land: Unlock(e.Player, "bz_perceel", context); break;
            case ItemBought e:
                Add(e.Player, "purchases", 1, context);
                Add(e.Player, "spent", e.Price, context);
                break;
            case TimeSkipped { Kind: SkipKind.Sleep }:
                foreach (var player in context.Players)
                    if (player.Connected) Add(player.Id, "slept", 1, context);
                break;
            case AreaConquered e when _world.AreaLevel(e.Area) is { } level:
                // once per area, however often it is announced
                if (Find(e.Player, "gebieden", e.Area, context)) Add(e.Player, "gebied_" + level, 1, context);
                break;
            case JobStarted e: _shiftJobs[e.Shift] = e.Job; break;
            case JobPaid e: Paid(e, context); break;
            case JobRoundCompleted { Flawless: true } e when _shiftJobs.TryGetValue(e.Shift, out var job) && feeds.FlawlessJobs.TryGetValue(job, out var id):
                foreach (var player in context.Players)
                    if (_streaks.ContainsKey((e.Shift, player.Id)) || e.Aboard?.Contains(player.Id) == true) Unlock(player.Id, id, context);
                break;
            case JobEnded e: Ended(e.Shift); break;
            default: Source(happened, context); break;
            case GameImported e when imported?.Invoke(e.Player) is { } old: Import(e.Player, old, context); break;
        }
    }

    // Left and Ended are apart from On: their lambdas would otherwise allocate for every event of the game
    private void Left(PlayerId player)
    {
        Get(player).Reset();
        _fell.RemoveWhere(f => f.Player == player);
        foreach (var key in _streaks.Keys.Where(k => k.Player == player).ToArray()) _streaks.Remove(key);
    }

    private void Ended(int shift)
    {
        foreach (var key in _streaks.Keys.Where(k => k.Shift == shift).ToArray()) _streaks.Remove(key);
        _shiftJobs.Remove(shift);
    }

    private void Cue(ActivityCue e, SimContext context)
    {
        if (e.Cue == "fall") _fell.Add((e.Player, e.Activity));
        else if (e is { Cue: "hole", Value: 1 } && catalog.Feeds.Activities.GetValueOrDefault(e.Activity)?.Ace is { } ace)
            Unlock(e.Player, ace, context);
        else if (e.Cue.StartsWith("catch:", StringComparison.Ordinal)) Catch(e.Player, e.Cue["catch:".Length..], context);
    }

    private void Catch(PlayerId player, string species, SimContext context)
    {
        var fish = catalog.Feeds.Fish;
        Add(player, "visVangsten", 1, context);
        if (fish.Species.TryGetValue(species, out var own)) Unlock(player, own, context);
        if (!Find(player, "vissoorten", species, context)) return;
        var book = Get(player).Sets["vissoorten"];
        foreach (var (id, water) in fish.Waters)
            if (book.IsSupersetOf(water)) Unlock(player, id, context);
        if (book.IsSupersetOf(fish.All)) Unlock(player, fish.AllId, context);
    }

    private void Finished(ActivityFinished e, ActivityFeed feed, SimContext context)
    {
        var fell = _fell.Remove((e.Player, e.Activity));
        var result = e.NewRecord || e.Medal > 0 || e.Place > 0;
        if (!(feed.Finished == "always" || result || feed.Finished == "score" && e.Score > 0)) return;

        foreach (var stat in feed.Stats ?? []) Add(e.Player, stat, 1, context);
        foreach (var id in feed.Done ?? []) Unlock(e.Player, id, context);
        if (e.Medal >= 3)
            foreach (var id in feed.Gold ?? []) Unlock(e.Player, id, context);
        if (e.Medal >= 1)
            foreach (var id in feed.Win ?? []) Unlock(e.Player, id, context);
        if (e.Place == 1)
            foreach (var id in feed.First ?? []) Unlock(e.Player, id, context);
        // silver or better against Jelle in every one of his challenges
        if (feed.Duel && e.Medal >= 2 && Find(e.Player, "jelle", e.Activity, context)
            && Get(e.Player).Sets["jelle"].Count >= catalog.Feeds.Activities.Count(f => f.Value.Duel))
            Unlock(e.Player, "jelle_alles", context);
        if (feed.Clean is { } clean && !fell) Unlock(e.Player, clean, context);
        if (feed.Big is { } big && e.Score >= big.At) Unlock(e.Player, big.Id, context);
        if (feed.Fast is { } fast && e.Score > 0 && e.Score <= fast.At) Unlock(e.Player, fast.Id, context);
    }

    private void Wanted(WantedChanged e, SimContext context)
    {
        var state = Get(e.Player);
        state.Wanted = e.Stars;
        Max(e.Player, "maxWanted", e.Stars, context);
        if (e.Stars >= 5) state.HadFive = true;
        if (e.Stars > 0) return;
        state.WantedSeconds = 0;
        // decided at the next tick: an arrest is announced after the stars are cleared
        state.Escaped = state.HadFive;
        state.HadFive = false;
    }

    private void Caught(PlayerId player, string id, SimContext context)
    {
        var state = Get(player);
        state.Escaped = state.HadFive = false;
        state.HasPosition = false;
        Unlock(player, id, context);
    }

    private void Paid(JobPaid e, SimContext context)
    {
        Add(e.Player, "sjRounds", 1, context);
        Add(e.Player, "sjEarned", Math.Max(0, e.Amount), context);
        var streak = _streaks[(e.Shift, e.Player)] = _streaks.GetValueOrDefault((e.Shift, e.Player)) + 1;
        if (!_shiftJobs.TryGetValue(e.Shift, out var job)) return;
        Find(e.Player, "sjJobs", job, context);
        if (catalog.Feeds.StreakJobs.Contains(job)) Max(e.Player, $"sj_{job}_streak", streak, context);
        var rounds = Get(e.Player).JobRounds;
        var total = rounds[job] = rounds.GetValueOrDefault(job) + 1;
        if (total >= catalog.Feeds.LegendRounds) Unlock(e.Player, "sj_legende", context);
    }
}

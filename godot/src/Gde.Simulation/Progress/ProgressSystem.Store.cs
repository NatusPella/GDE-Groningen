using System.Globalization;
using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Saving;
using Gde.Wardrobe;

namespace Gde.Progress;

public sealed record ProgressRecord(double? Best, int Medal, int Runs);

/// <summary>Current is capped at Goal; Goal 0 means there is nothing to count. At is the tick of unlocking, 0 when imported.</summary>
public readonly record struct AchievementStatus(AchievementDef Definition, bool Unlocked, bool Fresh, double Current, int Goal, long At);

public sealed partial class ProgressSystem
{
    private const string Standard = "standaard";
    private const string HardMode = "uitdagend";

    private sealed class State
    {
        public readonly Dictionary<string, long> Unlocked = new(StringComparer.Ordinal);
        public readonly Dictionary<string, double> Stats = new(StringComparer.Ordinal);
        public readonly Dictionary<string, HashSet<string>> Sets = new(StringComparer.Ordinal);
        /// <summary>Keyed by record id and difficulty.</summary>
        public readonly Dictionary<(string Id, string Mode), ProgressRecord> Records = [];
        public readonly Dictionary<string, int> JobRounds = new(StringComparer.Ordinal);
        public readonly HashSet<string> Fresh = new(StringComparer.Ordinal);
        public readonly HashSet<string> Milestones = new(StringComparer.Ordinal);

        // of this session only
        public WorldPos Position;
        public bool HasPosition, HadFive, Escaped;
        public int Wanted;
        public double WantedSeconds, Dwell;
        public string? VehicleKind, District;

        public WorldPos BoardedAt;
        public bool Swam, Flew, Riding, Balloon;
        public double Racing, Waiting, Storm, LastNearMiss = double.NegativeInfinity, Aloft;
        public int Streak;

        public void Reset()
        {
            Swam = Flew = Riding = Balloon = false;
            Racing = Waiting = Storm = Aloft = 0;
            LastNearMiss = double.NegativeInfinity;
            Streak = 0;
            HasPosition = HadFive = Escaped = false;
            Wanted = 0;
            WantedSeconds = Dwell = 0;
            VehicleKind = District = null;
        }
    }

    private State Get(PlayerId player)
    {
        if (!_players.TryGetValue(player, out var state)) _players[player] = state = new State();
        return state;
    }

    // ---- queries ----

    public bool IsUnlocked(PlayerId player, string id) => _players.TryGetValue(player, out var s) && s.Unlocked.ContainsKey(id);
    public double Stat(PlayerId player, string stat) => _players.TryGetValue(player, out var s) ? s.Stats.GetValueOrDefault(stat) : 0;
    public IReadOnlyCollection<string> Discovered(PlayerId player, string set) =>
        _players.TryGetValue(player, out var s) && s.Sets.TryGetValue(set, out var found) ? found : [];
    public ProgressRecord? Result(PlayerId player, string record, string mode = Standard) =>
        _players.TryGetValue(player, out var s) ? s.Records.GetValueOrDefault((record, mode)) : null;
    /// <summary>Every record of this player, by id and difficulty.</summary>
    public IEnumerable<(string Id, string Mode, ProgressRecord Record)> Records(PlayerId player) =>
        _players.TryGetValue(player, out var s)
            ? s.Records.Select(r => (r.Key.Id, r.Key.Mode, r.Value)).OrderBy(r => r.Id, StringComparer.Ordinal).ThenBy(r => r.Mode, StringComparer.Ordinal)
            : [];
    public int Unseen(PlayerId player) => _players.TryGetValue(player, out var s) ? s.Fresh.Count : 0;

    /// <summary>The list as a player sees it: retired achievements only when earned long ago.</summary>
    public IEnumerable<AchievementStatus> Overview(PlayerId player)
    {
        var state = _players.GetValueOrDefault(player) ?? new State();
        foreach (var a in catalog.Achievements)
        {
            var unlocked = state.Unlocked.TryGetValue(a.Id, out var at);
            if (a.Retired && !unlocked) continue;
            yield return new AchievementStatus(a, unlocked, state.Fresh.Contains(a.Id), Math.Min(Current(state, a), a.Goal), a.Goal, at);
        }
    }

    private double Current(State state, AchievementDef a) => a.Kind switch
    {
        GoalKind.Stat => state.Stats.GetValueOrDefault(a.Key!),
        GoalKind.Set => state.Sets.TryGetValue(a.Key!, out var found) ? found.Count : 0,
        GoalKind.Count => Derived(state, a.Key!),
        _ => 0,
    };

    // only the medal missions the story still plays; a mission counts once, with its best medal of any difficulty
    private int Derived(State state, string key)
    {
        var count = 0;
        foreach (var n in catalog.LiveMedalMissions)
        {
            var id = "mission:" + n.ToString(CultureInfo.InvariantCulture);
            var best = 0;
            foreach (var ((record, _), r) in state.Records)
                if (record == id) best = Math.Max(best, r.Medal);
            if (key switch
            {
                "missionsDone" => state.Unlocked.ContainsKey($"m{n}_klaar"),
                "silverPlus" => best >= 2,
                "goldCount" => best >= 3,
                "uitdagendKlaar" => state.Records.TryGetValue((id, HardMode), out var hard) && hard.Runs >= 1,
                _ => false,
            }) count++;
        }
        return count;
    }

    // ---- changes ----

    private void Add(PlayerId player, string stat, double amount, SimContext context)
    {
        if (!(amount > 0) || !double.IsFinite(amount) || Held(player)) return;
        var state = Get(player);
        Set(player, state, stat, state.Stats.GetValueOrDefault(stat) + amount, context);
    }

    private void Max(PlayerId player, string stat, double value, SimContext context)
    {
        if (Held(player)) return;
        var state = Get(player);
        if (value > state.Stats.GetValueOrDefault(stat) && double.IsFinite(value)) Set(player, state, stat, value, context);
    }

    private void Set(PlayerId player, State state, string stat, double value, SimContext context)
    {
        var before = state.Stats.GetValueOrDefault(stat);
        state.Stats[stat] = value;
        // a round number is worth a word (game/js/spontaantellers.js)
        if (Counted.Contains(stat) && RoundPassed(before, value) is > 0 and var round) context.Publish(new TallyReached(player, stat, round));
        foreach (var a in catalog.ForStat(stat))
            if (value >= a.Goal) Unlock(player, a.Id, context);
    }

    private static readonly HashSet<string> Counted = ["kisses", "nearMiss", "slept", "purchases", "wrecks", "stolen", "visVangsten"];

    /// <summary>10, 25, 50 and every hundred, when this step passed it; else 0.</summary>
    public static int RoundPassed(double before, double after)
    {
        for (var n = (long)after; n > (long)before && n >= 10; n--)
            if (n is 10 or 25 or 50 || n % 100 == 0) return (int)n;
        return 0;
    }

    private bool Find(PlayerId player, string set, string value, SimContext context)
    {
        if (string.IsNullOrEmpty(value) || Held(player)) return false;
        var sets = Get(player).Sets;
        if (!sets.TryGetValue(set, out var found)) sets[set] = found = new(StringComparer.Ordinal);
        if (!found.Add(value)) return false;
        foreach (var a in catalog.ForSet(set))
            if (found.Count >= a.Goal) Unlock(player, a.Id, context);
        return true;
    }

    private void Unlock(PlayerId player, string id, SimContext context)
    {
        if (Held(player)) return;
        var state = Get(player);
        if (catalog.Find(id) is not { } a || !state.Unlocked.TryAdd(id, context.Tick)) return;
        state.Fresh.Add(id);
        context.Publish(new AchievementUnlocked(player, id));
        if (a.Piece is { } piece) context.Publish(new PieceGranted(player, piece));
        foreach (var counted in catalog.Counted)
            if (Derived(state, counted.Key!) >= counted.Goal) Unlock(player, counted.Id, context);
        Milestones(player, state, a.Category, context);
    }

    private void Milestones(PlayerId player, State state, string category, SimContext context)
    {
        int done = 0, total = 0;
        foreach (var a in catalog.Achievements)
        {
            if (a.Category != category) continue;
            total++;
            if (state.Unlocked.ContainsKey(a.Id)) done++;
        }
        var def = catalog.Categories.First(c => c.Id == category);
        if (done * 2 >= total && def.HalfPiece is { } half && state.Milestones.Add(category + ":half"))
        {
            context.Publish(new MilestoneReached(player, category, false, half));
            context.Publish(new PieceGranted(player, half));
        }
        if (done >= total && def.FullPiece is { } full && state.Milestones.Add(category + ":vol"))
        {
            context.Publish(new MilestoneReached(player, category, true, full));
            context.Publish(new PieceGranted(player, full));
        }
    }

    // pieces belong to the wardrobe, which may be newer than the progress that earned them
    private void HandOutPieces(PlayerId player, State state, SimContext context)
    {
        foreach (var a in catalog.Achievements)
            if (a.Piece is { } piece && state.Unlocked.ContainsKey(a.Id)) context.Publish(new PieceGranted(player, piece));
        foreach (var c in catalog.Categories)
        {
            Milestones(player, state, c.Id, context);
            if (c.HalfPiece is { } half && state.Milestones.Contains(c.Id + ":half")) context.Publish(new PieceGranted(player, half));
            if (c.FullPiece is { } full && state.Milestones.Contains(c.Id + ":vol")) context.Publish(new PieceGranted(player, full));
        }
    }

    private void Record(ResultRecorded e, SimContext context)
    {
        if (!double.IsFinite(e.Value) || Held(e.Player)) return;
        var records = Get(e.Player).Records;
        var previous = records.GetValueOrDefault((e.Record, e.Mode)) ?? new ProgressRecord(null, 0, 0);
        var better = previous.Best is not { } best || (e.LowerIsBetter ? e.Value < best : e.Value > best);
        records[(e.Record, e.Mode)] = new ProgressRecord(better ? e.Value : previous.Best,
            Math.Max(previous.Medal, Math.Clamp(e.Medal, 0, 3)), previous.Runs + 1);
        if (e.Record.StartsWith("mission:", StringComparison.Ordinal))
        {
            var n = e.Record["mission:".Length..];
            Unlock(e.Player, $"m{n}_klaar", context);
            if (e.Medal >= 3) Unlock(e.Player, $"m{n}_goud", context);
        }
        var state = Get(e.Player);
        foreach (var counted in catalog.Counted)
            if (Derived(state, counted.Key!) >= counted.Goal) Unlock(e.Player, counted.Id, context);
    }

    // ---- the JavaScript save ----

    /// <summary>Takes the old progress over without announcing it; what this game already knows stays.</summary>
    private void Import(PlayerId player, ImportedAchievements old, SimContext context)
    {
        var state = Get(player);
        foreach (var id in old.Unlocked.Keys)
            if (catalog.Find(id) is not null) state.Unlocked.TryAdd(id, 0);
        foreach (var (stat, value) in old.LifetimeStats)
            if (value > state.Stats.GetValueOrDefault(stat)) state.Stats[stat] = value;
        foreach (var (key, values) in old.Sets)
        {
            if (key == "mijlpalen")
            {
                state.Milestones.UnionWith(values);
                continue;
            }
            if (!state.Sets.TryGetValue(key, out var found)) state.Sets[key] = found = new(StringComparer.Ordinal);
            // the old game kept neighbourhoods by name, this one by area
            found.UnionWith(key == "wijken" ? values.Select(n => _world.DistrictNamed(n) ?? n) : values);
        }
        foreach (var (key, r) in old.Missions)
        {
            var (index, mode) = OldRecords.Split(key);
            if (int.TryParse(index, CultureInfo.InvariantCulture, out var i))
                state.Records.TryAdd(("mission:" + (i + 1).ToString(CultureInfo.InvariantCulture), mode), new ProgressRecord(r.Best, r.Medal, r.Runs));
        }
        foreach (var (key, r) in old.Challenges)
            state.Records.TryAdd(OldRecords.Split(key), new ProgressRecord(r.Best, r.Medal, r.Runs));

        // anything the old numbers already reach
        foreach (var a in catalog.Achievements)
            if (a.Kind != GoalKind.Once && Current(state, a) >= a.Goal) Unlock(player, a.Id, context);
        HandOutPieces(player, state, context);
    }

    /// <summary>The neighbourhoods (by name) and sights a JavaScript save says were seen.</summary>
    public void ImportPlaces(PlayerId player, IEnumerable<string> districts, IEnumerable<string> landmarks, SimContext context)
    {
        foreach (var name in districts)
        {
            var id = _world.DistrictNamed(name);
            // a district this world does not have is still counted as seen
            var sets = Get(player).Sets;
            if (id is not null && sets.TryGetValue("wijken", out var known)) known.Remove(name);
            Find(player, "wijken", id ?? name, context);
        }
        foreach (var landmark in landmarks) Find(player, "landmarks", landmark, context);
    }

    /// <summary>The counters of a JavaScript save (save.stats): the higher number stays.</summary>
    public void ImportStats(PlayerId player, IReadOnlyDictionary<string, double> stats)
    {
        var state = Get(player);
        foreach (var (stat, value) in stats)
            if (stat.Length <= 40 && double.IsFinite(value) && value > state.Stats.GetValueOrDefault(stat)) state.Stats[stat] = value;
    }

    // ---- save ----

    public JsonNode Save()
    {
        var players = new JsonObject();
        foreach (var (id, s) in _players.OrderBy(p => p.Key.Value))
        {
            var unlocked = new JsonObject();
            foreach (var (key, at) in s.Unlocked.OrderBy(x => x.Key, StringComparer.Ordinal)) unlocked[key] = at;
            var stats = new JsonObject();
            foreach (var (key, value) in s.Stats.OrderBy(x => x.Key, StringComparer.Ordinal)) stats[key] = value;
            var sets = new JsonObject();
            foreach (var (key, found) in s.Sets.OrderBy(x => x.Key, StringComparer.Ordinal)) sets[key] = Strings(found);
            var records = new JsonArray();
            foreach (var ((record, mode), r) in s.Records.OrderBy(x => x.Key.Id, StringComparer.Ordinal).ThenBy(x => x.Key.Mode, StringComparer.Ordinal))
                records.Add((JsonNode)new JsonObject { ["id"] = record, ["mode"] = mode, ["best"] = r.Best, ["medal"] = r.Medal, ["runs"] = r.Runs });
            var rounds = new JsonObject();
            foreach (var (job, n) in s.JobRounds.OrderBy(x => x.Key, StringComparer.Ordinal)) rounds[job] = n;
            players[id.Value.ToString(CultureInfo.InvariantCulture)] = new JsonObject
            {
                ["unlocked"] = unlocked, ["stats"] = stats, ["sets"] = sets, ["records"] = records, ["jobRounds"] = rounds,
                ["fresh"] = Strings(s.Fresh), ["milestones"] = Strings(s.Milestones),
            };
        }
        return new JsonObject { ["players"] = players };

        static JsonArray Strings(IEnumerable<string> values) =>
            new(values.Order(StringComparer.Ordinal).Select(v => (JsonNode)JsonValue.Create(v)!).ToArray());
    }

    public void Adopt(PlayerId player, JsonObject share)
    {
        _players.Remove(player);
        Read(player, JsonNode.Parse(share.ToJsonString())!.AsObject());
    }

    private void Read(PlayerId player, JsonObject o)
    {
        var s = Get(player);
        foreach (var (name, at) in o["unlocked"] as JsonObject ?? [])
            if (catalog.Find(name) is not null) s.Unlocked[name] = at.Long();
        foreach (var (name, value) in o["stats"] as JsonObject ?? []) s.Stats[name] = value.Num();
        foreach (var (name, values) in o["sets"] as JsonObject ?? [])
            s.Sets[name] = new HashSet<string>(Strings(values), StringComparer.Ordinal);
        foreach (var r in o["records"] as JsonArray ?? [])
            if (r is JsonObject)
                s.Records[(r["id"].Text(), r["mode"].Text(Standard))] =
                    new ProgressRecord(r["best"] is { } best ? best.Num() : null, r["medal"].Int(), r["runs"].Int());
        foreach (var (job, n) in o["jobRounds"] as JsonObject ?? []) s.JobRounds[job] = n.Int();
        s.Fresh.UnionWith(Strings(o["fresh"]));
        s.Milestones.UnionWith(Strings(o["milestones"]));

    static IEnumerable<string> Strings(JsonNode? node) => node.Items().Select(v => v.Text());
    }

    public void Load(JsonNode data)
    {
        _players.Clear();
        _drivers.Clear();
        _streaks.Clear();
        _shiftJobs.Clear();
        _fell.Clear();
        _sun = double.NaN;
        // through text, so numbers read the same whether or not the save was written to disk
        foreach (var (key, node) in JsonNode.Parse(data.ToJsonString())!["players"] as JsonObject ?? [])
        {
            if (!int.TryParse(key, CultureInfo.InvariantCulture, out var id) || node is not JsonObject o) continue;
            Read(new PlayerId(id), o);
        }
    }
}

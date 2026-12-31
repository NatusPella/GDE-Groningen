using System.Globalization;
using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Game.Multiplayer;

/// <summary>
/// When the own game of a guest, merged with what the visit brought, is due to be written: every so often, and at once
/// when money left the wallet, so that closing the game never gives back what somebody else already got.
/// </summary>
public sealed class VisitSaves
{
    public const double Every = 30;
    private double _next;
    private long? _money;

    public bool Due(double now, long money)
    {
        var spent = money < _money;
        if (_money is null) _next = now + Every;
        _money = money;
        if (!spent && now < _next) return false;
        _next = now + Every;
        return true;
    }

    public void Reset() => _money = null;
}

/// <summary>
/// What a guest earned, bought and got done in somebody else's game, brought into the guest's own, as the JavaScript game does.
/// The host gives a guest a fresh seat, so only the change since joining counts: the own game never loses by a visit.
/// The host's world (vehicles, streets, clock) and running jobs stay with the host.
/// </summary>
public static class GuestEarnings
{
    // sections that are a map from player id, at the top or under "players"
    internal static readonly string[] ById =
    [
        .. "wallet garage shop home property career moments farm freight housing homelife leisure look policy choices ledger care perks staff".Split(' ').Select(name => "economy." + name),
        .. "premises loan herds reputation chain supply".Split(' ').Select(name => "business." + name),
        "wardrobe", "story." + "sightings", "story." + "followups", "services." + "streetscenes",
        .. "unlock".Split(' ').Select(name => "progress." + name), .. "city beppe".Split(' ').Select(name => "town." + name),
    ];
    // the same one level deeper; the snack wagon is written in two parts, a whole one reads as a text key
    internal static readonly (string Section, string Under)[] UnderPlayers =
    [
        ("combat", "players"), ("progress", "players"), ("exploration", "players"), ("lookouts", "players"), ("countryside", "players"), ("wildlife", "players"), ("business." + "wagon", "players"),
        ("regionlife", "found"), ("town." + "land", "players"),
        // the entries after a conquest play once per player
        ("folk." + "parades", "players"), ("story." + "drachten", "players"), ("story." + "jelle", "players"),
        // the own money in the shared pot; who farms together stays with the host's world
        ("economy." + "partnership", "shares"), ("craft." + "pigeon", "players"),
        // the dates of the village events a player saw: the passport counts them
        ("citylife." + "villages", "seen"),
    ];

    // who knows whom, what a resident asked for and the notes still on their way; rows start with the player
    internal static readonly string[] AcquaintanceLists = ["met", "asked", "notes"];

    // sections that keep lists with a "player" field: what tells the entries of one player apart, and how a change comes home.
    // The order matters: a ghost is judged against the own record from before the records are merged.
    private sealed record Listed(string Section, string List, string? Id, Func<JsonObject?, JsonObject, JsonObject?, Func<string, bool>, JsonObject?> Rule);

    private static readonly Listed[] Lists =
    [
        new("sidejobs", "rounds", "job", (was, now, had, _) => Added(was, now, had, "rounds")),
        new("sidejobs", "shifts", "job", (was, now, had, _) => Added(was, now, had, "shifts")),
        new("activities", "ghosts", "key", (_, now, had, _) => now),
        new("activities", "records", "key", Record),
        new("activities", "quota", "key", (_, now, had, _) => Number(had?["day"]) > Number(now["day"]) ? had : now),
        new("activities", "paid", "key", (_, now, had, _) => Number(had?["medal"]) > Number(now["medal"]) ? had : now),
        new("activities", "found", null, (was, now, had, _) => Joined(was, now, had, "items")),
        new("activities", "catches", null, (was, now, had, _) => Joined(was, now, had, "items")),
        new("activities", "tackle", null, Tackle),
        new("rewards", "have", "source", (was, now, had, _) => Joined(was, now, had, "items")),
        new("rewards", "earned", null, (was, now, had, _) => Joined(was, now, had, "rewards")),
        // a career is one whole: one started on a visit never replaces the career the player already has at home
        new("football", "careers", null, (was, now, had, _) => was is null && had is not null ? had : now),
        // a flight lesson medal only gets better
        new("craft." + "school", "medals", "lesson", (_, now, had, _) => Number(had?["medal"]) > Number(now["medal"]) ? had : now),
        new("aviation", "pilots", null, Pilot),
    ];

    /// <summary>Every section that comes home; a new one belongs here or in the list of what stays in the host's world.</summary>
    internal static IEnumerable<string> Returned => [.. ById, .. UnderPlayers.Select(u => u.Section), .. Lists.Select(l => l.Section).Distinct(), "story", "map", "acquaintances"];

    /// <summary>A copy of the own state with what changed for <paramref name="guest"/> between the two host states.</summary>
    public static JsonObject Merge(JsonObject own, JsonObject joined, JsonObject left, PlayerId guest, PlayerId self, long startMoney,
        Func<string, bool>? lowerIsBetter = null, long maxGain = long.MaxValue)
    {
        var result = Parsed(own);
        var (before, after) = (Parsed(joined), Parsed(left));
        if (result["systems"] is not JsonObject mine || after["systems"] is not JsonObject theirs) return result;
        var (their, my) = (guest.Value.ToString(CultureInfo.InvariantCulture), self.Value.ToString(CultureInfo.InvariantCulture));

        foreach (var key in ById) Entry(key, null);
        foreach (var (key, under) in UnderPlayers) Entry(key, under);
        Met();
        Waiting("asked", oneEach: true);
        Waiting("notes", oneEach: false);
        Story(mine, before["systems"]?["story"], theirs["story"], guest.Value, self.Value);
        foreach (var listed in Lists) List(listed);
        Fog();
        Ceiling();
        // as if read from a file: systems read numbers made here and numbers read there differently
        return Parsed(result);

        // a changed host can report anything: no visit brings home more than the ceiling
        void Ceiling()
        {
            if (maxGain == long.MaxValue || mine["economy." + "wallet"]?[my] is not JsonObject account) return;
            var before = Number((own["systems"]?["economy." + "wallet"]?[my])?["money"]) ?? startMoney;
            if (Number(account["money"]) is { } now && now - before > maxGain) account["money"] = Node(before + maxGain);
        }

        void List(Listed listed)
        {
            if (theirs[listed.Section]?[listed.List] is not JsonArray entries) return;
            var earlier = before["systems"]?[listed.Section]?[listed.List] as JsonArray;
            foreach (var entry in entries.OfType<JsonObject>().Where(e => Number(e["player"]) == guest.Value))
            {
                var was = EntryOf(earlier, listed, entry, guest.Value);
                if (was is not null && JsonNode.DeepEquals(was, entry)) continue;
                var section = mine[listed.Section] as JsonObject ?? (JsonObject)(mine[listed.Section] = new JsonObject());
                var target = section[listed.List] as JsonArray ?? (JsonArray)(section[listed.List] = new JsonArray());
                var had = EntryOf(target, listed, entry, self.Value);
                // the ghost goes with the better time or score, not with the latest one
                if (listed.List == "ghosts" && had is not null && !Better(Records(theirs, guest.Value), Records(mine, self.Value))) continue;
                if (listed.Rule(was, entry, had, lowerIsBetter ?? (_ => false))?.DeepClone() is not JsonObject merged) continue;
                merged["player"] = self.Value;
                if (had is null) target.Add((JsonNode)merged);
                else target[target.IndexOf(had)] = merged;

                JsonObject? Records(JsonObject systems, int player) =>
                    EntryOf(systems["activities"]?["records"] as JsonArray, new Listed("activities", "records", "key", Record), entry, player);
                bool Better(JsonObject? visit, JsonObject? home) =>
                    home is null || Number(visit?["best"]) is { } a && Number(home["best"]) is { } b
                    && (lowerIsBetter?.Invoke(entry["key"]?.ToString() ?? "") == true ? a < b : a > b);
            }
        }

        // the days someone was met during the visit add up; the day of the last meeting is the own world's where there is one
        void Met()
        {
            if (theirs["acquaintances"]?["met"] is not JsonArray rows) return;
            var earlier = before["systems"]?["acquaintances"]?["met"] as JsonArray;
            foreach (var row in rows.OfType<JsonArray>().Where(r => Number(r[0]) == guest.Value))
            {
                var days = (Number(row[2]) ?? 0) - (Number(Row(earlier, guest.Value, row[1])?[2]) ?? 0);
                if (days <= 0) continue;
                var section = mine["acquaintances"] as JsonObject ?? (JsonObject)(mine["acquaintances"] = new JsonObject());
                var target = section["met"] as JsonArray ?? (JsonArray)(section["met"] = new JsonArray());
                if (Row(target, self.Value, row[1]) is { } had) had[2] = Node(Math.Min(999, (Number(had[2]) ?? 0) + days));
                else target.Add((JsonNode)new JsonArray(self.Value, row[1]!.DeepClone(), Node(Math.Min(999, days)), row[3]!.DeepClone()));
            }

            static JsonArray? Row(JsonArray? list, int player, JsonNode? who) =>
                list?.OfType<JsonArray>().FirstOrDefault(r => Number(r[0]) == player && JsonNode.DeepEquals(r[1], who));
        }

        // requests (one per resident) and notes: what the visit closed goes away at home, what it opened is added
        void Waiting(string list, bool oneEach)
        {
            var earlier = Own(before["systems"]?["acquaintances"]?[list] as JsonArray, guest.Value);
            var later = Own(theirs["acquaintances"]?[list] as JsonArray, guest.Value);
            foreach (var row in earlier.Where(r => !later.Any(o => JsonNode.DeepEquals(r, o))))
            {
                if (mine["acquaintances"]?[list] is not JsonArray target) break;
                var home = AsOwn(row);
                if (target.FirstOrDefault(o => JsonNode.DeepEquals(o, home)) is { } closed) target.Remove(closed);
            }
            foreach (var row in later.Where(r => !earlier.Any(o => JsonNode.DeepEquals(r, o))))
            {
                var section = mine["acquaintances"] as JsonObject ?? (JsonObject)(mine["acquaintances"] = new JsonObject());
                var target = section[list] as JsonArray ?? (JsonArray)(section[list] = new JsonArray());
                if (oneEach)
                    foreach (var old in Own(target, self.Value).Where(o => JsonNode.DeepEquals(o[1], row[1]))) target.Remove(old);
                target.Add((JsonNode)AsOwn(row));
            }

            static List<JsonArray> Own(JsonArray? rows, int player) =>
                [.. (rows ?? []).OfType<JsonArray>().Where(r => Number(r[0]) == player)];

            JsonArray AsOwn(JsonArray row)
            {
                var copy = (JsonArray)row.DeepClone();
                copy[0] = self.Value;
                return copy;
            }
        }

        // the explored map only grows
        void Fog()
        {
            if (theirs["map"]?["fog"]?[their] is not { } seen || FogMask.Decode(seen.ToString()) is not { } visit) return;
            var section = mine["map"] as JsonObject ?? (JsonObject)(mine["map"] = new JsonObject());
            var fog = section["fog"] as JsonObject ?? (JsonObject)(section["fog"] = new JsonObject());
            if (fog[my] is { } kept && FogMask.Decode(kept.ToString()) is { } home) visit.Add(home);
            fog[my] = visit.Encode();
        }

        void Entry(string key, string? inner)
        {
            var section = theirs[key];
            var earlier = before["systems"]?[key];
            if (inner is not null) (section, earlier) = (section?[inner], earlier?[inner]);
            if (section?[their] is not { } now) return;
            var was = earlier?[their];
            // the days of a cash book count the nights of one world: only its totals travel
            if (key.EndsWith(".ledger", StringComparison.Ordinal)) (now, was) = (Without(now, "days"), was is null ? null : Without(was, "days"));
            var target = mine[key] as JsonObject ?? (JsonObject)(mine[key] = new JsonObject());
            if (inner is not null) target = target[inner] as JsonObject ?? (JsonObject)(target[inner] = new JsonObject());
            var had = target[my];
            // an account nobody touched is not written down, and holds the start money
            if (key.EndsWith(".wallet", StringComparison.Ordinal)) (was, had) = (was ?? Account(startMoney), had ?? Account(startMoney));
            if (Change(was, now, had, "") is { } merged) target[my] = merged;
        }
    }

    private static JsonObject? EntryOf(JsonArray? list, Listed listed, JsonObject like, int player) =>
        list?.OfType<JsonObject>().FirstOrDefault(e => Number(e["player"]) == player
            && (listed.Id is null || JsonNode.DeepEquals(e[listed.Id], like[listed.Id])));

    private static JsonObject Added(JsonObject? was, JsonObject now, JsonObject? had, string count)
    {
        var result = (JsonObject)now.DeepClone();
        result[count] = Node(Math.Max(0, (Number(had?[count]) ?? 0) + (Number(now[count]) ?? 0) - (Number(was?[count]) ?? 0)));
        return result;
    }

    private static JsonObject Joined(JsonObject? was, JsonObject now, JsonObject? had, string field)
    {
        var result = (JsonObject)now.DeepClone();
        result[field] = Change(was?[field] ?? new JsonArray(), now[field], had?[field], field);
        return result;
    }

    // landing records, challenges and the exam only get better; the duties flown add up
    private static JsonObject Pilot(JsonObject? was, JsonObject now, JsonObject? had, Func<string, bool> lowerIsBetter)
    {
        var result = Added(was, now, had, "duties");
        if (had is null) return result;
        var records = had["records"]?.DeepClone() as JsonObject ?? new JsonObject();
        foreach (var (field, mark) in now["records"] as JsonObject ?? [])
            records[field] = Node(Math.Max(Number(records[field]) ?? 0, Number(mark) ?? 0));
        result["records"] = records;
        result["challenges"] = Node((int)(Number(had["challenges"]) ?? 0) | (int)(Number(now["challenges"]) ?? 0));
        result["exam"] = had["exam"]?.GetValue<bool>() == true || now["exam"]?.GetValue<bool>() == true;
        return result;
    }

    private static JsonObject Record(JsonObject? was, JsonObject now, JsonObject? had, Func<string, bool> lowerIsBetter)
    {
        var result = Added(was, now, had, "runs");
        if (had is null) return result;
        result["medal"] = Node(Math.Max(Number(had["medal"]) ?? 0, Number(now["medal"]) ?? 0));
        if (Number(had["best"]) is { } home && Number(now["best"]) is { } visit)
            result["best"] = Node(lowerIsBetter(now["key"]?.ToString() ?? "") ? Math.Min(home, visit) : Math.Max(home, visit));
        return result;
    }

    // rods and lines only get better; the bait is what was last in the bag
    private static JsonObject Tackle(JsonObject? was, JsonObject now, JsonObject? had, Func<string, bool> lowerIsBetter)
    {
        var result = (JsonObject)now.DeepClone();
        if (had is null) return result;
        foreach (var level in (string[])["rod", "upgrades"]) result[level] = Node(Math.Max(Number(had[level]) ?? 0, Number(now[level]) ?? 0));
        var untouched = was is null ? now["bait"] is null
            : JsonNode.DeepEquals(was["bait"], now["bait"]) && JsonNode.DeepEquals(was["left"], now["left"]);
        if (untouched) (result["bait"], result["left"]) = (had["bait"]?.DeepClone(), had["left"]?.DeepClone());
        return result;
    }

    private static JsonObject Without(JsonNode node, string name)
    {
        var copy = node.DeepClone().AsObject();
        copy.Remove(name);
        return copy;
    }

    private static JsonObject Account(long money) => new() { ["money"] = money, ["stars"] = 0 };

    private static JsonObject Parsed(JsonObject state) => JsonNode.Parse(state.ToJsonString())!.AsObject();

    private static bool Counts(string parent, string key) =>
        key is "money" or "xp" or "n" or "rounds" or "weighted" or "earned" or "debt" or "runs" or "bought"
        || parent is "food" or "weapons" or "found" or "jobRounds" or "in" or "out"
        || parent == "stats" && !key.StartsWith("max", StringComparison.Ordinal) && !key.EndsWith("streak", StringComparison.OrdinalIgnoreCase) && key != "topSpeed";

    /// <summary>The own value after the change from <paramref name="was"/> to <paramref name="now"/>; always a new node.</summary>
    private static JsonNode? Change(JsonNode? was, JsonNode? now, JsonNode? had, string key)
    {
        if (now is null || JsonNode.DeepEquals(was, now)) return had?.DeepClone();
        switch (now)
        {
            case JsonObject map:
            {
                var result = had?.DeepClone() as JsonObject ?? [];
                var old = was as JsonObject;
                foreach (var (name, value) in map)
                {
                    if (JsonNode.DeepEquals(old?[name], value)) continue;
                    result[name] = Counts(key, name) && Number(value) is { } n
                        ? Node(Math.Max(0, (Number(result[name]) ?? 0) + n - (Number(old?[name]) ?? 0)))
                        : Change(old?[name], value, result[name], name);
                }
                foreach (var (name, value) in old ?? [])
                {
                    if (map.ContainsKey(name)) continue;
                    if (Counts(key, name) && Number(value) is { } n && Number(result[name]) is { } own && own > n) result[name] = Node(own - n);
                    else result.Remove(name);
                }
                return result;
            }
            case JsonArray list when list.All(x => x is JsonValue v && v.TryGetValue(out string? _)):
            {
                var old = (was as JsonArray ?? []).Select(x => x!.ToString()).ToHashSet();
                var current = list.Select(x => x!.ToString()).ToHashSet();
                var result = (had as JsonArray ?? []).Select(x => x!.ToString()).ToList();
                result.RemoveAll(x => old.Contains(x) && !current.Contains(x));
                foreach (var x in current)
                    if (!old.Contains(x) && !result.Contains(x)) result.Add(x);
                return new JsonArray([.. result.Select(x => (JsonNode)x)]);
            }
            // only objects have an id: a parked car is a list of numbers
            case JsonArray list when list.All(x => x is JsonObject o && o["id"] is not null):
            {
                var result = had?.DeepClone() as JsonArray ?? [];
                var old = was as JsonArray ?? [];
                foreach (var item in list)
                {
                    var before = Find(old, item!);
                    if (JsonNode.DeepEquals(before, item)) continue;
                    var at = Find(result, item!);
                    var merged = Change(before, item, at, "");
                    if (at is null) result.Add(merged);
                    else result[result.IndexOf(at)] = merged;
                }
                foreach (var item in old)
                    if (Find(list, item!) is null && Find(result, item!) is { } gone) result.Remove(gone);
                return result;
            }
            default:
                // without a starting point there is no telling a change from a fresh seat's default: the own value stays
                return was is null && had is not null ? had.DeepClone() : now.DeepClone();
        }
    }

    private static JsonNode? Find(JsonArray list, JsonNode item)
    {
        foreach (var other in list)
            if (JsonNode.DeepEquals(other?["id"], item["id"]) && JsonNode.DeepEquals(other?["mode"], item["mode"])) return other;
        return null;
    }

    private static double? Number(JsonNode? node) =>
        node is JsonValue v && double.TryParse(v.ToJsonString(), CultureInfo.InvariantCulture, out var x) && double.IsFinite(x) ? x : null;

    private static JsonNode Node(double x) => x == Math.Floor(x) && Math.Abs(x) < 9e15 ? JsonValue.Create((long)x) : JsonValue.Create(x);

    // the story keeps a list of players; only the steps passed during the visit come along
    private static void Story(JsonObject mine, JsonNode? joined, JsonNode? left, int guest, int self)
    {
        var done = Done(Player(left, guest)).Except(Done(Player(joined, guest))).ToList();
        if (done.Count == 0) return;
        var story = mine["story"] as JsonObject ?? (JsonObject)(mine["story"] = new JsonObject());
        var players = story["players"] as JsonArray ?? (JsonArray)(story["players"] = new JsonArray());
        var me = Player(story, self);
        if (me is null) players.Add(me = new JsonObject { ["id"] = self, ["done"] = new JsonArray(), ["checkpoints"] = new JsonObject() });
        var list = me["done"] as JsonArray ?? (JsonArray)(me["done"] = new JsonArray());
        foreach (var step in done.Except(Done(me)).ToList()) list.Add((JsonNode)step);

        static JsonObject? Player(JsonNode? story, int id) =>
            (story?["players"] as JsonArray)?.OfType<JsonObject>().FirstOrDefault(p => Number(p["id"]) == id);

        static IEnumerable<string> Done(JsonObject? player) =>
            (player?["done"] as JsonArray ?? []).Select(x => x?.ToString()).OfType<string>().ToList();
    }
}

using System.Globalization;
using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Game.Multiplayer;

/// <summary>
/// What a guest earned, bought and got done in somebody else's game, brought into the guest's own, as the JavaScript game does.
/// The host gives a guest a fresh seat, so only the change since joining counts: the own game never loses by a visit.
/// The host's world (vehicles, streets, clock) and running jobs stay with the host.
/// </summary>
public static class GuestEarnings
{
    // sections that are a map from player id, at the top or under "players"
    private static readonly string[] ById =
    [
        .. "wallet garage shop home property career moments farm freight housing homelife leisure look ledger".Split(' ').Select(name => "economy." + name),
        .. "premises loan herds reputation chain wagon supply".Split(' ').Select(name => "business." + name),
        "wardrobe",
    ];
    private static readonly string[] UnderPlayers = ["combat", "progress", "exploration", "countryside"];

    /// <summary>A copy of the own state with what changed for <paramref name="guest"/> between the two host states.</summary>
    public static JsonObject Merge(JsonObject own, JsonObject joined, JsonObject left, PlayerId guest, PlayerId self, long startMoney)
    {
        var result = Parsed(own);
        var (before, after) = (Parsed(joined), Parsed(left));
        if (result["systems"] is not JsonObject mine || after["systems"] is not JsonObject theirs) return result;
        var (their, my) = (guest.Value.ToString(CultureInfo.InvariantCulture), self.Value.ToString(CultureInfo.InvariantCulture));

        foreach (var key in ById) Entry(key, null);
        foreach (var key in UnderPlayers) Entry(key, "players");
        Story(mine, before["systems"]?["story"], theirs["story"], guest.Value, self.Value);
        // as if read from a file: systems read numbers made here and numbers read there differently
        return Parsed(result);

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
            case JsonArray list when list.All(x => x?["id"] is not null):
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

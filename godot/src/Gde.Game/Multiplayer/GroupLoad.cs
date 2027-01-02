using System.Globalization;
using System.IO.Compression;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Net;

namespace Gde.Game.Multiplayer;

/// <summary>The saved game the group said yes to, sent by whoever proposed it: the slot is on their machine.</summary>
public sealed record LoadGameCommand(PlayerId Player, int Vote, byte[] Pack) : ICommand;

/// <summary>The group's world was replaced by a saved one; one per player, with the place they stand now.</summary>
public sealed record GroupGameLoaded(PlayerId Player, PlayerId By, WorldPos At, bool Seated) : IEvent;

/// <summary>
/// Loading in a session (ADR 0069): a proposal and a group vote, never one player's or the host's right.
/// The world (time, weather, vehicles, what lies in the streets) and the progress of the proposer come from their
/// slot; everybody else keeps the progress they have now (#429). Running missions start again from the checkpoint.
/// </summary>
public static class GroupLoad
{
    private const string Prefix = "load:";

    /// <summary>The most a saved game may take, packed and unpacked: it comes from another machine.</summary>
    public const int MaxBytes = 2 * 1024 * 1024, MaxText = 16 * 1024 * 1024;

    public static string Topic(DateTimeOffset savedAt) => Prefix + savedAt.ToUnixTimeSeconds().ToString(CultureInfo.InvariantCulture);

    /// <summary>When the proposed game was saved; null for another kind of vote.</summary>
    public static DateTimeOffset? SavedAt(string topic) =>
        topic.StartsWith(Prefix, StringComparison.Ordinal) && long.TryParse(topic.AsSpan(Prefix.Length), NumberStyles.None, CultureInfo.InvariantCulture, out var seconds)
        && seconds < 100_000_000_000 ? DateTimeOffset.FromUnixTimeSeconds(seconds) : null;

    // names of save sections that look like text keys
    private const string GroupsSection = "story.groups", VotesSection = "net.votes", AgendaSection = "services.agenda",
        IncidentsSection = "services.incidents", TrainsSection = "transit.trains", JourneysSection = "transit.journeys";

    // the streets fill themselves again and are too big to send; the rest is not for another machine
    private static bool Travels(string key) => key is not ("traffic" or "pedestrians" or "imported") && !Session(key);

    // what belongs to the session that runs now, not to a saved game: it stays as it is
    private static bool Session(string key) =>
        key is GroupsSection or "imported" || key.StartsWith("multiplayer.", StringComparison.Ordinal)
        || key.StartsWith("net.", StringComparison.Ordinal) || key.StartsWith("server.", StringComparison.Ordinal);

    /// <summary>A saved game packed for the one who runs the session; empty when it is too big.</summary>
    public static byte[] Pack(JsonObject state)
    {
        var copy = (JsonObject)state.DeepClone();
        if (copy["systems"] is JsonObject systems)
            foreach (var key in systems.Select(s => s.Key).Where(k => !Travels(k)).ToList()) systems.Remove(key);
        using var packed = new MemoryStream();
        using (var zip = new DeflateStream(packed, CompressionLevel.Optimal, leaveOpen: true))
            zip.Write(Encoding.UTF8.GetBytes(copy.ToJsonString()));
        return packed.Length <= MaxBytes ? packed.ToArray() : [];
    }

    public static JsonObject? Unpack(ReadOnlySpan<byte> pack)
    {
        if (pack.Length is 0 or > MaxBytes) return null;
        try
        {
            using var zip = new DeflateStream(new MemoryStream(pack.ToArray()), CompressionMode.Decompress);
            using var text = new MemoryStream();
            var buffer = new byte[64 * 1024];
            for (int read; (read = zip.Read(buffer)) > 0;)
            {
                if (text.Length + read > MaxText) return null;
                text.Write(buffer, 0, read);
            }
            return JsonNode.Parse(text.ToArray()) as JsonObject;
        }
        catch (Exception e) when (e is InvalidDataException or JsonException) { return null; }
    }

    /// <summary>The seat a saved game was played in.</summary>
    public static PlayerId SeatOf(JsonObject saved) =>
        new(saved["local"] is JsonValue v && int.TryParse(v.ToJsonString(), CultureInfo.InvariantCulture, out var seat) ? seat : 1);

    /// <summary>
    /// The state after the group loads <paramref name="saved"/>, proposed by <paramref name="by"/>, over
    /// <paramref name="now"/>. Neither is changed.
    /// </summary>
    public static JsonObject Merge(JsonObject now, JsonObject saved, PlayerId by)
    {
        // numbers made here and numbers read from a file must look the same to the systems
        var current = Parsed(now);
        var old = Parsed(saved);
        var result = Parsed(saved);
        result.Remove("local");
        result.Remove("place");
        var mine = SeatOf(old).Value;
        var systems = result["systems"] as JsonObject ?? (JsonObject)(result["systems"] = new JsonObject());
        var ours = current["systems"] as JsonObject ?? [];
        var theirs = old["systems"] as JsonObject ?? [];

        var here = Players(current).Select(Id).OfType<int>().ToList();
        var everybody = here.Concat(Players(old).Select(Id).OfType<int>()).Append(mine).Distinct().ToList();

        foreach (var key in systems.Select(s => s.Key).Where(Session).ToList()) systems.Remove(key);
        foreach (var (key, data) in ours)
            if (Session(key) && data is not null) systems[key] = data.DeepClone();
        // the vote that asked for this is over, and other open ones belonged to the world that goes
        if (systems[VotesSection] is JsonObject votes)
        {
            votes["open"] = new JsonArray();
            votes["last"] = result["tick"]?.DeepClone();
        }

        var keys = theirs.Select(s => s.Key).Union(ours.Select(s => s.Key)).Where(k => !Session(k)).ToList();
        foreach (var id in everybody)
        {
            if (id == by.Value) foreach (var key in keys) Share(systems, theirs, key, id, mine);
            else if (here.Contains(id)) foreach (var key in keys) Share(systems, ours, key, id, id);
            // somebody of that saved game who is not here: their seat is free for a newcomer, who starts empty
            else foreach (var key in keys) Share(systems, [], key, id, id);
        }
        Vehicles(systems["vehicles"], mine, by.Value);
        Rides(systems, mine, by.Value);
        Stand(result, current, old, mine, by.Value);
        return Parsed(result);
    }

    private static JsonObject Parsed(JsonObject state) => JsonNode.Parse(state.ToJsonString())!.AsObject();

    private static IEnumerable<JsonObject> Players(JsonObject state) => (state["players"] as JsonArray ?? []).OfType<JsonObject>();

    private static int? Id(JsonNode? player) => Number(player?["id"]);

    private static int? Number(JsonNode? node) =>
        node is JsonValue v && int.TryParse(v.ToJsonString(), NumberStyles.AllowLeadingSign, CultureInfo.InvariantCulture, out var n) ? n : null;

    // lists with a row per player: the name of the field, or the first column
    private static readonly (string Section, string List)[] Rows =
    [
        ("sidejobs", "rounds"), ("sidejobs", "shifts"), ("rewards", "have"), ("rewards", "earned"), ("aviation", "pilots"),
        .. "ghosts records quota paid found catches high tackle".Split(' ').Select(list => ("activities", list)),
        ("football", "careers"), ("craft." + "school", "medals"),
        .. GuestEarnings.AcquaintanceLists.Select(list => ("acquaintances", list)),
    ];

    // what is kept per player beside what a guest takes home (GuestEarnings): an empty name is the section itself
    private static readonly (string Section, string Under)[] Maps =
    [
        ("phone", ""), ("phone", "contacts"), ("recent.play", ""), ("map", ""), ("map", "fog"), ("map", "high"),
        (AgendaSection, "seen"), (IncidentsSection, "news"), ("vehicles.hitchhiker", "rode"),
    ];

    // puts the share seat "from" has in "source" into seat "to" of "target", whatever shape the section keeps it in
    private static void Share(JsonObject target, JsonObject source, string key, int to, int from)
    {
        var (seat, other) = (to.ToString(CultureInfo.InvariantCulture), from.ToString(CultureInfo.InvariantCulture));
        if (GuestEarnings.ById.Contains(key)) Keyed(target, source[key], key, null);
        else if (GuestEarnings.UnderPlayers.FirstOrDefault(u => u.Section == key).Under is { } under) Keyed(target, source[key]?[under], key, under);
        // not every section is an object; those that are keep a share per player under "players"
        else if (Member(source[key], "players") is JsonObject || Member(target[key], "players") is JsonObject) Keyed(target, Member(source[key], "players"), key, "players");
        else if (Member(source[key], "players") is JsonArray || Member(target[key], "players") is JsonArray) Listed("players");
        foreach (var (section, list) in Rows)
            if (section == key) Listed(list);
        foreach (var (section, under) in Maps)
            if (section == key) Keyed(target, under.Length == 0 ? source[key] : Member(source[key], under), key, under.Length == 0 ? null : under);
        // the streken are a bare list of [player, streek]
        if (key == "game.cheats" && target[key] is JsonArray streken)
        {
            for (var i = streken.Count - 1; i >= 0; i--)
                if (Owner(streken[i]) == to) streken.RemoveAt(i);
            foreach (var row in (source[key] as JsonArray ?? []).Where(r => Owner(r) == from))
            {
                var copy = row!.DeepClone();
                copy[0] = to;
                streken.Add(copy);
            }
        }

        void Keyed(JsonObject into, JsonNode? map, string section, string? under)
        {
            var slice = map?[other];
            var holder = into[section] as JsonObject;
            if (under is not null) holder = holder?[under] as JsonObject;
            if (slice is null)
            {
                holder?.Remove(seat);
                return;
            }
            holder = into[section] as JsonObject ?? (JsonObject)(into[section] = new JsonObject());
            if (under is not null) holder = holder[under] as JsonObject ?? (JsonObject)(holder[under] = new JsonObject());
            holder[seat] = slice.DeepClone();
        }

        void Listed(string list)
        {
            var have = target[key]?[list] as JsonArray;
            var rows = (source[key]?[list] as JsonArray ?? []).Where(r => Owner(r) == from).ToList();
            if (have is not null)
                for (var i = have.Count - 1; i >= 0; i--)
                    if (Owner(have[i]) == to) have.RemoveAt(i);
            if (rows.Count == 0) return;
            var section = target[key] as JsonObject ?? (JsonObject)(target[key] = new JsonObject());
            have ??= (JsonArray)(section[list] = new JsonArray());
            foreach (var row in rows)
            {
                var copy = row!.DeepClone();
                if (copy is JsonArray columns) columns[0] = to;
                else copy[copy["player"] is not null ? "player" : "id"] = to;
                have.Add(copy);
            }
        }

        static JsonNode? Member(JsonNode? node, string name) => (node as JsonObject)?[name];

        static int? Owner(JsonNode? row) => row switch
        {
            JsonArray { Count: > 0 } columns => Number(columns[0]),
            JsonObject o => Number(o["player"] ?? o["id"]),
            _ => null,
        };
    }

    // only the proposer sits where they sat; a car does not keep somebody who is somewhere else now
    private static void Vehicles(JsonNode? vehicles, int mine, int by)
    {
        foreach (var vehicle in (vehicles?["list"] as JsonArray ?? []).OfType<JsonObject>())
        {
            if (vehicle["seats"] is JsonArray seats)
                for (var i = 0; i < seats.Count; i++)
                    seats[i] = Number(seats[i]) == mine ? JsonValue.Create(by) : null;
            if (vehicle["stolenBy"] is not null) vehicle["stolenBy"] = Number(vehicle["stolenBy"]) == mine ? JsonValue.Create(by) : null;
        }
    }

    // who owns which car, who drives which train and who is on the way: only the proposer's goes on
    private static void Rides(JsonObject systems, int mine, int by)
    {
        if (systems["game.owned"] is JsonArray owned)
            for (var i = owned.Count - 1; i >= 0; i--)
                if (owned[i] is JsonArray { Count: > 1 } row && Number(row[1]) == mine) row[1] = by;
                else owned.RemoveAt(i);
        foreach (var train in Objects(systems[TrainsSection]))
            if (Number(train["driver"]) is >= 0 and var driver) train["driver"] = driver == mine ? by : -1;
        if (systems[JourneysSection]?["journeys"] is JsonArray journeys) journeys.Clear();

        static IEnumerable<JsonObject> Objects(JsonNode? node) => node switch
        {
            JsonObject o => o.SelectMany(p => Objects(p.Value)).Prepend(o),
            JsonArray a => a.SelectMany(Objects),
            _ => [],
        };
    }

    // everybody who is in the session is there still, together where the proposer stood
    private static void Stand(JsonObject result, JsonObject current, JsonObject old, int mine, int by)
    {
        var anchor = Players(old).FirstOrDefault(p => Id(p) == mine);
        var players = new JsonArray();
        var beside = 0;
        foreach (var player in Players(current))
        {
            var copy = (JsonObject)player.DeepClone();
            if (anchor is not null)
            {
                var offset = Id(player) == by ? 0 : ++beside;
                copy["x"] = (anchor["x"]?.GetValue<double>() ?? 0) + (offset == 0 ? 0 : 2.5);
                copy["y"] = (anchor["y"]?.GetValue<double>() ?? 0) + 1.5 * Math.Max(0, offset - 1);
                copy["h"] = anchor["h"]?.DeepClone();
                copy["heading"] = anchor["heading"]?.DeepClone();
            }
            players.Add((JsonNode)copy);
        }
        result["players"] = players;
    }
}

/// <summary>
/// Accepts the saved game only from whoever proposed it and only right after the group said yes. Loading replaces
/// the simulation, so it is not done inside a tick: whoever runs the session takes it with <see cref="Apply"/>.
/// </summary>
internal sealed class GroupLoadSystem(Simulation simulation) : ISystem, IRunsWhileHeld
{
    private const double SendSeconds = 30;

    private (int Vote, PlayerId By, long Until)? _allowed;
    private (PlayerId By, byte[] Pack)? _pending;

    public string Key => "multiplayer.load";

    /// <summary>How often a saved game was loaded in this session, and by whose proposal last.</summary>
    public int Count { get; private set; }
    public PlayerId By { get; private set; }

    public void Handle(ICommand command, SimContext context)
    {
        if (command is not LoadGameCommand load || _allowed is not { } allowed) return;
        if (load.Vote != allowed.Vote || load.Player != allowed.By || context.Tick > allowed.Until) return;
        _allowed = null;
        _pending = (load.Player, load.Pack);
    }

    public void Tick(SimContext context)
    {
        if (_allowed is { } allowed && context.Tick > allowed.Until) _allowed = null;
    }

    public void On(IEvent happened, SimContext context)
    {
        if (happened is VoteResolved { Kind: VoteKind.Group, Outcome: VoteOutcome.Yes } vote && GroupLoad.SavedAt(vote.Topic) is not null)
            _allowed = (vote.Vote, vote.Proposer, context.Tick + (long)(SendSeconds / Simulation.TickSeconds));
    }

    /// <summary>
    /// Loads what was sent, if anything; call between ticks. <paramref name="before"/> runs while the old world still
    /// stands, to keep it. A game that cannot be loaded leaves everything as it was.
    /// </summary>
    public PlayerId? Apply(Action? before = null)
    {
        if (_pending is not var (by, pack)) return null;
        _pending = null;
        if (GroupLoad.Unpack(pack) is not { } saved) return null;
        var connected = simulation.Players.Where(p => p.Connected).Select(p => p.Id).ToList();
        var count = Count;
        var loaded = false;
        try
        {
            var merged = GroupLoad.Merge(simulation.Save(), saved, by);
            before?.Invoke();
            simulation.Load(merged);
            loaded = true;
        }
        // whatever is wrong with it, the world of before goes on (Load puts it back itself)
        catch (Exception e) when (e is InvalidOperationException or FormatException or ArgumentException or NullReferenceException or KeyNotFoundException or JsonException or OverflowException) { }
        // loading leaves everybody disconnected
        foreach (var id in connected)
            if (simulation.Find(id) is { } player) player.Connected = true;
        if (!loaded) return null;
        (Count, By) = (count + 1, by);
        var driving = (simulation.Save()["systems"]?["vehicles"]?["list"] as JsonArray ?? [])
            .Any(v => (v?["seats"] as JsonArray ?? []).Any(s => s?.ToJsonString() == by.Value.ToString(CultureInfo.InvariantCulture)));
        foreach (var id in connected)
            if (simulation.Find(id) is { } player) simulation.Publish(new GroupGameLoaded(id, by, player.Position, id == by && driving));
        return by;
    }

    public JsonNode? Save()
    {
        if (Count == 0 && _allowed is null) return null;
        var data = new JsonObject { ["count"] = Count, ["by"] = By.Value };
        if (_allowed is { } allowed) data["allowed"] = new JsonArray(allowed.Vote, allowed.By.Value, allowed.Until);
        return data;
    }

    public void Load(JsonNode data)
    {
        Reset();
        Count = data["count"]?.GetValue<int>() ?? 0;
        By = new PlayerId(data["by"]?.GetValue<int>() ?? 0);
        if (data["allowed"] is JsonArray { Count: 3 } a) _allowed = (a[0]!.GetValue<int>(), new PlayerId(a[1]!.GetValue<int>()), a[2]!.GetValue<long>());
    }

    public void Reset()
    {
        _allowed = null;
        (Count, By) = (0, default);
    }
}

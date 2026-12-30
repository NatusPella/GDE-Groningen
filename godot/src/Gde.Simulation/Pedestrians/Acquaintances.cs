using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Pedestrians;

/// <summary>How well somebody knows a player, by the number of earlier days they met (kennissen.js STANDEN).</summary>
public enum Standing { Stranger, Face, Known, Good, Friend }

/// <summary>What a resident notices about a player, the first that applies (kennissen.js opvallend).</summary>
public enum Notice { None, Wanted, Hurt, Night, Wet, Rich }

/// <summary>A resident known well enough gives their number (issue 1618: phone contacts that grow).</summary>
public sealed record ContactGiven(PlayerId Player, int Resident) : IEvent;

/// <summary>A note on the mat, the day after bringing a resident something.</summary>
public sealed record NoteOnMat(PlayerId Player, int Resident, int Which) : IEvent;

/// <summary>
/// Who knows whom, per player (bekenden.js): the residents greeted and the counters visited, counted once per day.
/// </summary>
public sealed class Acquaintances(LifeContent content) : ISystem, Gde.Saving.IAdoptsPlayer
{
    public const int Familiar = 3, Friend = 7, Close = 15;
    private const int Most = 300, ShadyBelow = 30;

    /// <summary>What a resident may ask a player to bring, by the food ids of the shops.</summary>
    public static readonly string[] Treats = ["krentenbol", "koffie", "drop", "eierbal", "kroket"];
    private const int AskOne = 3, NoteCount = 3, FavourDays = 2;

    private readonly Dictionary<(int Player, string Who), (int Days, int Day)> _met = new(Most);
    private readonly Dictionary<(int Player, int Resident), (int Treat, int Day)> _asked = [];
    private readonly List<(int Player, int Resident, int Day, int Treat)> _notes = [];

    /// <summary>The game day; without it no note is delivered.</summary>
    public Func<int>? Day { get; set; }

    /// <summary>Puts what came with a note in the player's bag.</summary>
    public Action<PlayerId, string>? Gift { get; set; }

    /// <summary>What this resident is waiting for from this player, as an index into <see cref="Treats"/>, or -1.</summary>
    public int Wish(PlayerId player, int resident) => _asked.TryGetValue((player.Value, resident), out var wish) ? wish.Treat : -1;

    /// <summary>A known resident sometimes asks for something: the index of the treat, or -1. The same on every machine.</summary>
    public int Ask(PlayerId player, int resident, int day)
    {
        if (_asked.ContainsKey((player.Value, resident))) return -1;
        var seed = (uint)(resident * 2654435761u + (uint)day * 40503u + (uint)player.Value * 97u);
        seed ^= seed >> 13;
        if (seed % AskOne != 0) return -1;
        var treat = (int)(seed / AskOne % (uint)Treats.Length);
        _asked[(player.Value, resident)] = (treat, day);
        return treat;
    }

    /// <summary>The treat was handed over: it counts as two more meetings and a note follows the next day.</summary>
    public void Fulfil(PlayerId player, int resident, string who, int day)
    {
        if (!_asked.Remove((player.Value, resident), out var wish)) return;
        if (_met.TryGetValue((player.Value, who), out var e)) _met[(player.Value, who)] = (Math.Min(999, e.Days + FavourDays), e.Day);
        _notes.Add((player.Value, resident, day, wish.Treat));
    }

    public string Key => "acquaintances";

    public static Standing Of(int days) => days >= Close ? Standing.Friend : days >= Friend ? Standing.Good
        : days >= Familiar ? Standing.Known : days >= 1 ? Standing.Face : Standing.Stranger;

    /// <summary>How much sooner they greet than a stranger does.</summary>
    public static double GreetWeight(Standing standing) => standing switch
    {
        Standing.Friend => 3, Standing.Good => 2.2, Standing.Known => 1.6, Standing.Face => 1.25, _ => 1,
    };

    /// <summary>The share of the usual sum a witness who knows you asks to hang up.</summary>
    public static double SorryShare(Standing standing) => standing switch
    {
        Standing.Friend => 0.25, Standing.Good => 0.5, Standing.Known => 0.8, Standing.Face => 0.95, _ => 1,
    };

    public static Notice Notices(bool wanted, double health, double hour, double wetness, long money) =>
        wanted ? Notice.Wanted : health < 35 ? Notice.Hurt : hour >= 23 || hour < 5 ? Notice.Night
        : wetness > 0.4 ? Notice.Wet : money >= 5000 ? Notice.Rich : Notice.None;

    public int Met(PlayerId player, string who) => _met.TryGetValue((player.Value, who), out var e) ? e.Days : 0;

    /// <summary>A meeting on this day; returns how many days there were before it.</summary>
    public int Note(PlayerId player, string who, int day)
    {
        var key = (player.Value, who);
        var had = _met.TryGetValue(key, out var e);
        if (had && e.Day == day) return e.Days - 1;
        _met[key] = (Math.Min(999, (had ? e.Days : 0) + 1), day);
        if (!had) Trim(player.Value);
        return had ? e.Days : 0;
    }

    private void Trim(int player)
    {
        // the lambda below lives in its own method: its closure would be allocated even when this one returns early
        if (_met.Count > Most) Forget(player);
    }

    private void Forget(int player)
    {
        var mine = _met.Where(p => p.Key.Player == player).ToArray();
        if (mine.Length <= Most) return;
        _met.Remove(mine.MinBy(p => (p.Value.Days, p.Value.Day)).Key);
    }

    /// <summary>What someone behind a counter says instead of the usual line, or null (bekenden.js clerkKnowsLine).</summary>
    public TextKey? Clerk(PlayerId player, string counter, int stars, double reputation, double roll)
    {
        var lines = stars > 0 ? content.Clerk.Wanted
            : reputation < ShadyBelow ? content.Clerk.Shady
            : Met(player, counter) >= Friend ? content.Clerk.Friend
            : Met(player, counter) >= Familiar ? content.Clerk.Regular : null;
        return lines is { Length: > 0 } ? lines[Math.Min(lines.Length - 1, (int)(Math.Clamp(roll, 0, 1) * lines.Length))] : null;
    }

    public void Tick(SimContext context)
    {
        if (_notes.Count == 0 || Day is null) return;
        var today = Day();
        for (var i = _notes.Count - 1; i >= 0; i--)
        {
            var note = _notes[i];
            // any other day will do: a note can come along from a world with another calendar
            if (today == note.Day) continue;
            var player = new PlayerId(note.Player);
            if (context.Find(player) is not { Connected: true }) continue;
            _notes.RemoveAt(i);
            Gift?.Invoke(player, Treats[note.Treat]);
            context.Publish(new NoteOnMat(player, note.Resident, (note.Resident + note.Day) % NoteCount));
        }
    }

    public void Reset()
    {
        _met.Clear();
        _asked.Clear();
        _notes.Clear();
    }

    public JsonNode Save()
    {
        var all = new JsonArray();
        foreach (var ((player, who), (days, day)) in _met.OrderBy(p => p.Key.Player).ThenBy(p => p.Key.Who, StringComparer.Ordinal))
            all.Add(new JsonArray(player, who, days, day));
        var asked = new JsonArray();
        foreach (var ((player, resident), (treat, day)) in _asked.OrderBy(p => p.Key.Player).ThenBy(p => p.Key.Resident))
            asked.Add(new JsonArray(player, resident, treat, day));
        var notes = new JsonArray();
        foreach (var (player, resident, day, treat) in _notes) notes.Add(new JsonArray(player, resident, day, treat));
        return new JsonObject { ["met"] = all, ["asked"] = asked, ["notes"] = notes };
    }

    public void Adopt(PlayerId player, JsonObject share)
    {
        foreach (var row in share["met"]?.AsArray().Take(Most) ?? [])
            _met[(player.Value, row![1]!.GetValue<string>())] = (row[2]!.GetValue<int>(), row[3]!.GetValue<int>());
        foreach (var row in share["asked"]?.AsArray().Take(Most) ?? [])
            _asked[(player.Value, row![1]!.GetValue<int>())] = (Treat(row[2]!), row[3]!.GetValue<int>());
        foreach (var row in share["notes"]?.AsArray().Take(Most) ?? [])
            _notes.Add((player.Value, row![1]!.GetValue<int>(), row[2]!.GetValue<int>(), Treat(row[3]!)));
    }

    private static int Treat(JsonNode node) => Math.Clamp(node.GetValue<int>(), 0, Treats.Length - 1);

    public void Load(JsonNode data)
    {
        Reset();
        foreach (var row in data["met"]?.AsArray() ?? [])
            _met[(row![0]!.GetValue<int>(), row[1]!.GetValue<string>())] = (row[2]!.GetValue<int>(), row[3]!.GetValue<int>());
        foreach (var row in data["asked"]?.AsArray() ?? [])
            _asked[(row![0]!.GetValue<int>(), row[1]!.GetValue<int>())] = (Treat(row[2]!), row[3]!.GetValue<int>());
        foreach (var row in data["notes"]?.AsArray() ?? [])
            _notes.Add((row![0]!.GetValue<int>(), row[1]!.GetValue<int>(), row[2]!.GetValue<int>(), Treat(row[3]!)));
    }
}

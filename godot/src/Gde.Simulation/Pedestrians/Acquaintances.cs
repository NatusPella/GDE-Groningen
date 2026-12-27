using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Pedestrians;

/// <summary>
/// Who knows whom, per player (bekenden.js): the residents greeted and the counters visited, counted once per day.
/// </summary>
public sealed class Acquaintances(LifeContent content) : ISystem, Gde.Saving.IAdoptsPlayer
{
    public const int Familiar = 3, Friend = 7;
    private const int Most = 300, ShadyBelow = 30;

    private readonly Dictionary<(int Player, string Who), (int Days, int Day)> _met = [];

    public string Key => "acquaintances";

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

    public void Tick(SimContext context) { }

    public void Reset() => _met.Clear();

    public JsonNode Save()
    {
        var all = new JsonArray();
        foreach (var ((player, who), (days, day)) in _met.OrderBy(p => p.Key.Player).ThenBy(p => p.Key.Who, StringComparer.Ordinal))
            all.Add(new JsonArray(player, who, days, day));
        return new JsonObject { ["met"] = all };
    }

    public void Adopt(PlayerId player, JsonObject share)
    {
        foreach (var row in share["met"]?.AsArray().Take(Most) ?? [])
            _met[(player.Value, row![1]!.GetValue<string>())] = (row[2]!.GetValue<int>(), row[3]!.GetValue<int>());
    }

    public void Load(JsonNode data)
    {
        _met.Clear();
        foreach (var row in data["met"]?.AsArray() ?? [])
            _met[(row![0]!.GetValue<int>(), row[1]!.GetValue<string>())] = (row[2]!.GetValue<int>(), row[3]!.GetValue<int>());
    }
}

using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Pedestrians;

/// <summary>How well somebody knows a player, by the number of earlier days they met (kennissen.js STANDEN).</summary>
public enum Standing { Stranger, Face, Known, Good, Friend }

/// <summary>What a resident notices about a player, the first that applies (kennissen.js opvallend).</summary>
public enum Notice { None, Wanted, Hurt, Night, Wet, Rich }

/// <summary>
/// Who knows whom, per player (bekenden.js): the residents greeted and the counters visited, counted once per day.
/// </summary>
public sealed class Acquaintances(LifeContent content) : ISystem, Gde.Saving.IAdoptsPlayer
{
    public const int Familiar = 3, Friend = 7, Close = 15;
    private const int Most = 300, ShadyBelow = 30;

    private readonly Dictionary<(int Player, string Who), (int Days, int Day)> _met = new(Most);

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

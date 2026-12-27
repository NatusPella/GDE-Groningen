using Gde.Core;

namespace Gde.Racing;

public enum RaceKind { Sprint, Lap }

/// <summary>A step of the Zomeravondreeks. Without a drawn route it stays closed, as in the JavaScript game.</summary>
public sealed record LadderRace(string Id, RaceKind Kind, int TuneLevel, int[] Prizes, IReadOnlyList<WorldPos>? Route = null)
{
    public TextKey Name => new("racing.ladder." + Id);
}

public enum LadderBlock { None, Unknown, NotDrawn, Locked, Tune }

/// <summary>
/// game/js/zomeravondreeks.js: five races with a rising tuning demand and prize money. Progress is one player's own
/// (best place per race); in multiplayer everybody starts with their own car and earns for themselves.
/// </summary>
public static class RaceLadder
{
    public static readonly IReadOnlyList<LadderRace> Races =
    [
        new("sprint-hoendiep", RaceKind.Sprint, 1, [300, 180, 90]),
        new("ronde-paddepoel", RaceKind.Lap, 2, [450, 270, 130]),
        new("dorpsstraat-zuidlaren", RaceKind.Sprint, 2, [600, 360, 180]),
        new("dijksprint", RaceKind.Sprint, 3, [800, 480, 240]),
        new("finale-ring", RaceKind.Lap, 4, [1200, 720, 360]),
    ];

    /// <summary>Why this player may not start: the ladder first, then the car.</summary>
    public static LadderBlock Check(IReadOnlyList<LadderRace> races, IReadOnlyDictionary<string, int> best, string id, int tuneLevel)
    {
        var i = 0;
        while (i < races.Count && races[i].Id != id) i++;
        if (i == races.Count) return LadderBlock.Unknown;
        if (races[i].Route is null) return LadderBlock.NotDrawn;
        if (i > 0 && !(best.TryGetValue(races[i - 1].Id, out var place) && place is >= 1 and <= 3)) return LadderBlock.Locked;
        return tuneLevel >= races[i].TuneLevel ? LadderBlock.None : LadderBlock.Tune;
    }

    /// <summary>Notes a finish and returns what it pays: only the difference with the best place so far.</summary>
    public static int Finish(IDictionary<string, int> best, string id, int place)
    {
        var race = Races.FirstOrDefault(r => r.Id == id);
        if (race is null || place < 1) return 0;
        var had = best.TryGetValue(id, out var old) && old > 0 ? old : int.MaxValue;
        var now = Math.Min(had, place);
        best[id] = now;
        int Prize(int p) => p is >= 1 and <= 3 ? race.Prizes[p - 1] : 0;
        return Math.Max(0, Prize(now) - Prize(had));
    }

    public static bool Complete(IReadOnlyDictionary<string, int> best) => Races.All(r => best.TryGetValue(r.Id, out var p) && p == 1);
}

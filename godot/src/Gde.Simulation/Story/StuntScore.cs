namespace Gde.Story;

/// <summary>A prop of the stunt evening, or what else a player scored with.</summary>
public enum StuntKind : byte { Parasol, Kliko, Sign, Chair, Table, Drift, Scratch, Person }

public readonly record struct StuntProp(StuntKind Kind, double X, double Y);

/// <summary>
/// The score of a stunt evening (game/js/stuntscore.js, the profile of M01): passing close by a prop without a touch
/// pays most, riding through it pays too, a chain of either counts up to three times. A scrape or a person costs points
/// and the chain.
/// </summary>
public sealed class StuntScore
{
    public const double ComboWindow = 2.5, SeenWithin = 3.4;
    private const int ComboMost = 3, Penalty = 75, PersonMost = 225, DriftPoints = 15, DriftMost = 240;
    private const double DriftEvery = 0.75, PenaltyRest = 1.5, SlalomNear = 1.5, SlalomFar = 2.7, SlalomSpeed = 4;

    private double _last = -99, _drift, _lastScratch = -99, _lastPerson = -99;
    private int _driftTotal, _personLost;

    public int Score { get; private set; }
    public int Combo { get; private set; } = 1;

    public static int BreakPoints(StuntKind kind) => kind switch
    {
        StuntKind.Parasol => 40, StuntKind.Kliko => 30, StuntKind.Sign => 20, StuntKind.Chair => 14, StuntKind.Table => 24, _ => 0,
    };

    public static int SlalomPoints(StuntKind kind, double nearest, double speed) =>
        speed < SlalomSpeed || nearest < SlalomNear || nearest > SlalomFar ? 0 : BreakPoints(kind) * 2;

    /// <summary>Points that count the chain; returns what they came to.</summary>
    public int Chain(double now, int points)
    {
        Combo = now - _last < ComboWindow ? Math.Min(ComboMost, Combo + 1) : 1;
        _last = now;
        Score += points * Combo;
        return points * Combo;
    }

    public int Drift(double delta, bool drifting)
    {
        if (!drifting || _driftTotal >= DriftMost) { _drift = 0; return 0; }
        if ((_drift += delta) <= DriftEvery) return 0;
        _drift = 0;
        var points = Math.Min(DriftPoints, DriftMost - _driftTotal);
        _driftTotal += points;
        Score += points;
        return points;
    }

    /// <summary>A scrape or somebody hit; returns the points lost, or null while it is still the same bump.</summary>
    public int? Lose(double now, bool person)
    {
        ref var last = ref person ? ref _lastPerson : ref _lastScratch;
        if (now - last < PenaltyRest) return null;
        last = now;
        var lost = Math.Min(person ? Math.Min(Penalty, PersonMost - _personLost) : Penalty, Score);
        if (person) _personLost += lost;
        Score -= lost;
        (Combo, _last) = (1, -99);
        return lost;
    }

    /// <summary>Where the props of the evening stand around the middle of the square: the same every time.</summary>
    public static StuntProp[] Arena(double x, double y)
    {
        ReadOnlySpan<(StuntKind Kind, int Count)> mix =
            [(StuntKind.Parasol, 14), (StuntKind.Kliko, 14), (StuntKind.Sign, 10), (StuntKind.Chair, 16), (StuntKind.Table, 10)];
        var total = 0;
        foreach (var (_, count) in mix) total += count;
        var props = new StuntProp[total];
        var n = 0;
        foreach (var (kind, count) in mix)
            for (var i = 0; i < count; i++, n++)
            {
                // a golden-angle spiral; the step of 27 mixes the kinds over it
                var spot = n * 27 % total;
                var angle = spot * 2.399963229728653;
                var radius = 2.5 + 10 * Math.Sqrt((spot + 0.5) / total);
                props[n] = new(kind, x + Math.Cos(angle) * radius, y + Math.Sin(angle) * radius);
            }
        return props;
    }
}

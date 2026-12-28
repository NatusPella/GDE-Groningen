using Gde.Police;

namespace Gde.Game.Map;

/// <summary>A police unit that is after somebody.</summary>
/// <param name="Range">How far it sees, metres; 0 draws no cone (a unit that is down).</param>
public readonly record struct MapUnit(double X, double Y, double Heading, PoliceUnitKind Kind = PoliceUnitKind.Patrol, double Range = 0, bool Sees = false);

/// <summary>Where the police look (game/js/policecones.js): only while they search, the nearest few. Engine free.</summary>
public static class PoliceCones
{
    public const int Most = 5;

    /// <summary>How far in metres and half the opening in radians.</summary>
    public static (double Range, double Half) Of(PoliceUnitKind kind) => kind switch
    {
        PoliceUnitKind.Motor => (38, 0.55),
        PoliceUnitKind.Horse => (42, 0.55),
        PoliceUnitKind.Foot => (32, 0.6),
        PoliceUnitKind.Helicopter => (80, 0.9),
        _ => (55, 0.5),
    };

    public static void Nearest(IReadOnlyList<MapUnit> units, PolicePhase phase, double x, double y, List<MapUnit> into)
    {
        into.Clear();
        if (phase != PolicePhase.Search) return;
        double Far(MapUnit u) => (u.X - x) * (u.X - x) + (u.Y - y) * (u.Y - y);
        foreach (var unit in units)
        {
            var at = 0;
            while (at < into.Count && Far(into[at]) <= Far(unit)) at++;
            if (at >= Most) continue;
            into.Insert(at, unit);
            if (into.Count > Most) into.RemoveAt(Most);
        }
    }
}

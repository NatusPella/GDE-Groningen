namespace Gde.Police;

/// <summary>What one unit can see, for the map in the search phase. Heading in radians, 0 east.</summary>
public readonly record struct VisionCone(double X, double Y, double Heading, double Range, double Half, bool Sees);

/// <summary>
/// The sight cones of the police (#1684, game/js/police/zichtkegel.js), nearest first. Made from the units every
/// screen has, so a guest gets the same. Does not allocate.
/// </summary>
public static class VisionCones
{
    public const double Half = 40 * Math.PI / 180, Reach = 400;

    /// <returns>How many were written into <paramref name="into"/>.</returns>
    public static int Of(ReadOnlySpan<PoliceUnitView> units, double x, double y, Span<VisionCone> into)
    {
        Span<double> distances = stackalloc double[Math.Min(into.Length, 16)];
        var n = 0;
        foreach (ref readonly var unit in units)
        {
            // the helicopter looks straight down and a roadblock is on the map already
            if (unit.Down || unit.Kind is PoliceUnitKind.Helicopter or PoliceUnitKind.Roadblock) continue;
            double dx = unit.Position.X - x, dy = unit.Position.Y - y, d = dx * dx + dy * dy;
            if (d > Reach * Reach) continue;
            var at = n;
            while (at > 0 && distances[at - 1] > d) at--;
            if (at >= distances.Length) continue;
            for (var i = Math.Min(n, distances.Length - 1); i > at; i--) (distances[i], into[i]) = (distances[i - 1], into[i - 1]);
            distances[at] = d;
            into[at] = new(unit.Position.X, unit.Position.Y, unit.Heading,
                unit.Kind == PoliceUnitKind.Foot ? PoliceRules.SeeRangeFoot : PoliceRules.SeeRangeCar, Half, unit.SeesTarget);
            if (n < distances.Length) n++;
        }
        return n;
    }
}

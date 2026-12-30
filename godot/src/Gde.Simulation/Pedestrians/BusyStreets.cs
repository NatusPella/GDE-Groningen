namespace Gde.Pedestrians;

/// <summary>When a busy street is busy.</summary>
public enum BusyKind { Shops, Market, Night }

/// <summary>
/// The streets and squares of the Stad that are fuller than the ways around them: who stands there gets extra walkers
/// along the line itself, on top of the crowd round a player, with the hour of the day deciding how many.
/// </summary>
public static class BusyStreets
{
    /// <summary>A line through a street or square; one walker per <paramref name="Spacing"/> metres when it is at its busiest.</summary>
    public sealed record Street(BusyKind Kind, double Spacing, (double X, double Y)[] Line);

    private const double Step = 8;

    public static readonly Street[] All =
    [
        Along(BusyKind.Shops, 4, (53.2185, 6.5669), (53.2180, 6.5668), (53.2165, 6.5678), (53.2149, 6.5690)), // Herestraat
        Along(BusyKind.Market, 4, (53.2192, 6.5668), (53.2190, 6.5682), (53.2188, 6.5694)), // Grote Markt, west to east
        Along(BusyKind.Market, 5, (53.2186, 6.5670), (53.2184, 6.5688)), // Grote Markt, south side
        Along(BusyKind.Market, 5, (53.2173, 6.5632), (53.2173, 6.5660)), // Vismarkt
        Along(BusyKind.Shops, 8, (53.2170, 6.5650), (53.2150, 6.5655)), // Folkingestraat
        Along(BusyKind.Night, 4.5, (53.2191, 6.5692), (53.2190, 6.5718)), // Poelestraat
    ];

    private static Street Along(BusyKind kind, double spacing, params (double Lat, double Lon)[] points) =>
        new(kind, spacing, [.. points.Select(p => Gde.Trucking.TruckPlaces.ToWorld(p.Lat, p.Lon))]);

    /// <summary>How full a street of this kind is at this hour, 0..1.</summary>
    public static double HourShare(BusyKind kind, double hour)
    {
        var h = Rhythm.Normalise(hour);
        return kind switch
        {
            // the shops open at nine and close at six; the terraces keep a few on the street
            BusyKind.Shops => Math.Max(Between(h, 9, 18.5, 1.5), 0.2 * Between(h, 18.5, 23, 1)),
            BusyKind.Market => Math.Max(Between(h, 9, 18.5, 1.5), 0.45 * Between(h, 18.5, 24, 1)),
            _ => h < 5 ? Between(h + 24, 20, 28, 1.5) : Math.Max(Between(h, 20, 28, 1.5), 0.35 * Between(h, 11, 20, 1)),
        };
    }

    private static double Between(double h, double from, double to, double ramp) => Math.Clamp(Math.Min(h - from, to - h) / ramp, 0, 1);

    /// <summary>
    /// The walkers this street wants round a spot, at full hour share 1: the metres of its line within reach divided by
    /// the spacing. <paramref name="points"/> receives how many points of the line are in reach.
    /// </summary>
    public static double Wanted(Street street, double x, double y, double reach, out int points)
    {
        points = 0;
        var line = street.Line;
        for (var s = 0; s + 1 < line.Length; s++)
        {
            double dx = line[s + 1].X - line[s].X, dy = line[s + 1].Y - line[s].Y;
            var n = Math.Max(1, (int)(Math.Sqrt(dx * dx + dy * dy) / Step));
            for (var k = 0; k < n; k++)
            {
                var t = (k + 0.5) / n;
                double px = line[s].X + dx * t - x, py = line[s].Y + dy * t - y;
                if (px * px + py * py <= reach * reach) points++;
            }
        }
        return points * Step / street.Spacing;
    }

    /// <summary>The <paramref name="index"/>th point in reach, as counted by <see cref="Wanted"/>.</summary>
    public static (double X, double Y) Point(Street street, double x, double y, double reach, int index)
    {
        var line = street.Line;
        for (var s = 0; s + 1 < line.Length; s++)
        {
            double dx = line[s + 1].X - line[s].X, dy = line[s + 1].Y - line[s].Y;
            var n = Math.Max(1, (int)(Math.Sqrt(dx * dx + dy * dy) / Step));
            for (var k = 0; k < n; k++)
            {
                var t = (k + 0.5) / n;
                double px = line[s].X + dx * t, py = line[s].Y + dy * t;
                if ((px - x) * (px - x) + (py - y) * (py - y) <= reach * reach && index-- == 0) return (px, py);
            }
        }
        return (x, y);
    }

    /// <summary>Metres from a spot to the line of the street.</summary>
    public static double Distance(Street street, double x, double y)
    {
        var best = double.MaxValue;
        var line = street.Line;
        for (var s = 0; s + 1 < line.Length; s++)
        {
            double dx = line[s + 1].X - line[s].X, dy = line[s + 1].Y - line[s].Y;
            var t = Math.Clamp(((x - line[s].X) * dx + (y - line[s].Y) * dy) / Math.Max(1e-9, dx * dx + dy * dy), 0, 1);
            double ex = line[s].X + dx * t - x, ey = line[s].Y + dy * t - y;
            best = Math.Min(best, ex * ex + ey * ey);
        }
        return Math.Sqrt(best);
    }
}

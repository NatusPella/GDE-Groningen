namespace Gde.World;

/// <summary>
/// The deck of the Groninger Museum: the H.N. Werkmanbrug, the island with its two squares and the walkway to the round
/// pavilion, all at street level and open to walkers and bikes. The map draws one footprint over deck and buildings alike,
/// so the buildings are listed here on their own (parts of the map, world metres) and the deck is what is left over.
/// Fixed data: the simulation (walls, railings) and the picture (Gde.Game/Landmarks/Museum.cs) read the same.
/// </summary>
public static class MuseumDeck
{
    public const string Landmark = "Groninger Museum";

    /// <summary>Half the width of the bridge deck.</summary>
    public const double BridgeHalf = 2.3;

    /// <summary>The leaf of the bascule bridge, south and north end (the rest of the bridge is fixed).</summary>
    public static readonly Point LeafSouth = new(67.24, 849), LeafNorth = new(66.2, 834);

    /// <summary>Railings are lower than this.</summary>
    public const double RailHeight = 1.1;

    /// <summary>Where the frozen city model of the museum stands: the middle of its footprint.</summary>
    public static bool IsModelSpot(double x, double y) => Math.Abs(x - 83) < 25 && Math.Abs(y - 801) < 15;

    private static Point[] Ring(params double[] xy) =>
        [.. Enumerable.Range(0, xy.Length / 2).Select(i => new Point(xy[2 * i], xy[2 * i + 1]))];

    /// <summary>The outline of everything one can stand on, bridge ends included.</summary>
    public static readonly Point[] Outline = Ring(
        57.8, 766.5, 62.4, 766.1, 63.64, 780.13, 71.74, 779.4, 77.35, 779, 78.57, 792.07, 73.26, 792.46, 64.75, 793.2,
        64.99, 795.51, 65.61, 796.31, 66.12, 797.11, 66.53, 797.9, 66.95, 798.7, 67.36, 799.6, 67.68, 800.5, 67.89, 801.41,
        76, 800.77, 76.36, 804.29, 68.15, 804.92, 68.17, 805.83, 67.98, 806.74, 67.8, 807.65, 67.51, 808.56, 67.12, 809.47,
        66.74, 810.28, 66.35, 811.09, 66.49, 813.61, 80.51, 812.47, 81.52, 825.54, 67.95, 826.65, 70.55, 864.05, 66.05, 864.35,
        63.45, 826.95, 53.89, 827.81, 52.88, 814.84, 61.79, 814.09, 61.55, 811.68, 60.93, 810.98, 60.42, 810.08, 60, 809.29,
        59.59, 808.49, 59.17, 807.59, 58.86, 806.69, 58.64, 805.78, 42.43, 807.16, 42.07, 803.64, 58.38, 802.16, 58.47, 801.26,
        58.55, 800.35, 58.74, 799.34, 59.02, 798.43, 59.41, 797.62, 59.8, 796.71, 60.19, 795.89, 60.05, 793.58, 51.14, 794.23,
        50.02, 781.26, 59.03, 780.51);

    /// <summary>The volumes that stand on or beside the deck: brick pavilion, round pavilion, wings, tower, covered bridge,
    /// east pavilion and the steel roof over it.</summary>
    public static readonly Point[][] Buildings =
    [
        Ring(40.83, 789.37, 8.79, 792, 11.52, 824.07, 43.56, 821.33, 42.3, 808, 42.3, 802),
        Ring(27.33, 822, 34.91, 819.56, 40.33, 813.63, 42, 805.86, 39.47, 798.35, 33.57, 793.01, 25.83, 791.32, 18.15, 793.76,
            12.83, 799.69, 11.15, 807.47, 13.58, 814.98, 19.58, 820.32),
        Ring(78.57, 792.07, 77.35, 779, 92.97, 777.74, 94.08, 790.51, 90.58, 790.77, 91.16, 795.99, 79.05, 796.99),
        Ring(80.51, 812.47, 81.52, 825.54, 97.24, 824.18, 96.03, 811.72, 92.53, 811.97, 92.14, 806.75, 80.03, 807.75),
        Ring(75.85, 797.25, 95.77, 795.71, 96.75, 806.37, 76.83, 808.1, 76, 800.77),
        Ring(96.23, 799.43, 96.49, 802.85, 99.49, 802.5, 101.12, 804.28, 105.36, 805.83, 109.15, 804.96, 112.41, 801.48,
            117.01, 801.1, 116.86, 797.79, 112.35, 798.16, 108.79, 795.2, 104.48, 794.67, 101.29, 796.23, 99.04, 799.18),
        Ring(115.52, 783.31, 148.15, 780.56, 150.99, 812.83, 118.35, 815.58),
        Ring(121.99, 810.99, 115.52, 783.31, 116.16, 779.68, 155.51, 776.92, 157.76, 803.96, 150.25, 804.69, 157.31, 807.19,
            156.67, 817.06, 139.37, 819.56, 139.07, 813.83),
    ];

    /// <summary>Doorways from the deck into the hall and between its rooms: a wall is cut open here.</summary>
    public static readonly (Point From, Point To, double Half)[] Doors =
    [
        (new(68, 802.7), new(80, 802.3), 1.35),
        (new(75, 785.2), new(82, 784.8), 1.1),
        (new(83.95, 793), new(83.95, 800), 1.3),
        (new(85.14, 804), new(85.14, 812), 1.3),
    ];

    /// <summary>The signpost in the middle of the island.</summary>
    public static readonly (Point At, double Radius) Post = (new(63.9, 803.4), 0.9);

    /// <summary>The planter along the café terrace on the south square.</summary>
    public static readonly (Point From, Point To) Planter = (new(73.6, 815.4), new(73.9, 821.6));

    /// <summary>The bridge ends on land, where the railing is open: indexes of outline edges.</summary>
    private static readonly int[] Mouths = [0, 30];

    private static double Cross(Point a, Point b, double x, double y) => (b.X - a.X) * (y - a.Y) - (b.Y - a.Y) * (x - a.X);

    private static bool Inside(Point[] ring, double x, double y)
    {
        var inside = false;
        for (int i = 0, j = ring.Length - 1; i < ring.Length; j = i++)
            if (ring[i].Y > y != ring[j].Y > y && x < (ring[j].X - ring[i].X) * (y - ring[i].Y) / (ring[j].Y - ring[i].Y) + ring[i].X)
                inside = !inside;
        return inside;
    }

    private static double EdgeDistance(Point a, Point b, double x, double y)
    {
        double dx = b.X - a.X, dy = b.Y - a.Y, l2 = dx * dx + dy * dy;
        var t = l2 > 1e-9 ? Math.Clamp(((x - a.X) * dx + (y - a.Y) * dy) / l2, 0, 1) : 0;
        return Math.Sqrt(Math.Pow(a.X + dx * t - x, 2) + Math.Pow(a.Y + dy * t - y, 2));
    }

    /// <summary>Whether the spot is on the deck.</summary>
    public static bool Has(double x, double y) => Inside(Outline, x, y);

    /// <summary>Whether the spot is in a building or against its wall.</summary>
    public static bool Built(double x, double y, double margin = 0.35) => Buildings.Any(ring =>
        Inside(ring, x, y) || Enumerable.Range(0, ring.Length).Any(i => EdgeDistance(ring[i], ring[(i + 1) % ring.Length], x, y) < margin));

    /// <summary>The stretches of the deck's edge that carry a railing, in bays of at most 2.4 m.</summary>
    public static readonly (Point From, Point To)[] Rails = MakeRails();

    private static (Point, Point)[] MakeRails()
    {
        var rails = new List<(Point, Point)>();
        for (var i = 0; i < Outline.Length; i++)
        {
            if (Mouths.Contains(i)) continue;
            Point a = Outline[i], b = Outline[(i + 1) % Outline.Length];
            var length = Math.Sqrt((b.X - a.X) * (b.X - a.X) + (b.Y - a.Y) * (b.Y - a.Y));
            // short pieces of a curve are bays of their own; long edges are cut where a building begins
            var pieces = Math.Max(1, (int)Math.Ceiling(length / 2.4));
            for (var k = 0; k < pieces; k++)
            {
                Point from = new(a.X + (b.X - a.X) * k / pieces, a.Y + (b.Y - a.Y) * k / pieces);
                Point to = new(a.X + (b.X - a.X) * (k + 1) / pieces, a.Y + (b.Y - a.Y) * (k + 1) / pieces);
                if (!Built((from.X + to.X) / 2, (from.Y + to.Y) / 2)) rails.Add((from, to));
            }
        }
        return [.. rails];
    }

    /// <summary>The width of the bridge roads over the island, in place of the two metres of a cycle path on the map.</summary>
    public static double Width(string? name, bool bridge, double width) =>
        bridge && name is "H.N. Werkmanbrug" or "Museumeiland" ? 2 * BridgeHalf : width;

    /// <summary>A road that the deck draws itself, so the baker leaves it out.</summary>
    public static bool Carries(bool bridge, Point[] points) => bridge && points.All(p => Has(p.X, p.Y) || Outline
        .Select((a, i) => EdgeDistance(a, Outline[(i + 1) % Outline.Length], p.X, p.Y)).Min() < 0.6);
}

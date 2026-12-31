namespace Gde.World;

/// <summary>
/// The footprint of the home flat (game/js/homefootprint.js, OSM way 749915414): tower and parking plinth are one row in
/// the data, but the plinth is the garage one walks into. So the row is the tower alone, and no road of the street
/// network runs through the plinth.
/// </summary>
public static class HomeFootprint
{
    /// <summary>A building row of this many floors over the probe is the home flat.</summary>
    public const double Floors = 12;
    public const double ProbeX = -1289.19, ProbeY = -1082.05;

    public static readonly (double X, double Y)[] Tower =
        [(-1303.66, -1090.58), (-1291.84, -1097.21), (-1285.79, -1100.63), (-1272.27, -1076.59), (-1290.35, -1066.43)];

    public static readonly (double X, double Y)[] Plinth =
        [(-1319.65, -1081.66), (-1303.66, -1090.58), (-1290.35, -1066.43), (-1292.23, -1065.4), (-1293.33, -1064.77), (-1291.22, -1058.16), (-1290.79, -1056.76), (-1309.84, -1051.02)];

    public static bool Within(IReadOnlyList<(double X, double Y)> ring, double x, double y)
    {
        var inside = false;
        for (int i = 0, j = ring.Count - 1; i < ring.Count; j = i++)
            if (ring[i].Y > y != ring[j].Y > y && x < (ring[j].X - ring[i].X) * (y - ring[i].Y) / (ring[j].Y - ring[i].Y) + ring[i].X)
                inside = !inside;
        return inside;
    }

    public static bool InPlinth(double x, double y) => Within(Plinth, x, y);

    /// <summary>
    /// How the tower stands (owner, 31-12): a lobby and twenty two storeys, the flat roof on top with a parapet, the
    /// hatch house of the stairs and the helicopter deck.
    /// </summary>
    public const int Storeys = 23;
    public const double Storey = 3.1, RoofAbove = Storeys * Storey, Parapet = 1.1;

    public static bool InTower(double x, double y) => Within(Tower, x, y);

    public static Point[] TowerRing => [.. Tower.Select(p => new Point(p.X, p.Y))];

    /// <summary>The middle of the tower: the ground height under it sets the roof.</summary>
    public static (double X, double Y) Centre => (Tower.Average(p => p.X), Tower.Average(p => p.Y));

    /// <summary>The hatch house of the stairs, at the north end; its door looks south over the roof.</summary>
    public static readonly (double X, double Y) Hatch = (-1289.9, -1072.2);
    public const double HatchWide = 3.0, HatchDeep = 2.4, HatchHigh = 2.7;

    /// <summary>Where one stands in front of the hatch door.</summary>
    public static (double X, double Y) HatchDoor => (Hatch.X, Hatch.Y - HatchDeep / 2 - 0.7);

    /// <summary>The walls of the hatch house.</summary>
    public static Point[] HatchRing =>
    [
        new(Hatch.X - HatchWide / 2, Hatch.Y - HatchDeep / 2), new(Hatch.X + HatchWide / 2, Hatch.Y - HatchDeep / 2),
        new(Hatch.X + HatchWide / 2, Hatch.Y + HatchDeep / 2), new(Hatch.X - HatchWide / 2, Hatch.Y + HatchDeep / 2),
    ];

    public static readonly (double X, double Y) Deck = (-1289.0, -1086.0);
    public const double DeckRadius = 6.5;

    /// <summary>A road segment with an end or its middle in the garage.</summary>
    public static bool Crosses(double ax, double ay, double bx, double by) =>
        InPlinth(ax, ay) || InPlinth(bx, by) || InPlinth((ax + bx) / 2, (ay + by) / 2);

    /// <summary>The ring of a building row as the game uses it.</summary>
    public static Point[] Trim(Point[] ring, double floors)
    {
        if (floors < Floors) return ring;
        var inside = false;
        for (int i = 0, j = ring.Length - 1; i < ring.Length; j = i++)
            if (ring[i].Y > ProbeY != ring[j].Y > ProbeY && ProbeX < (ring[j].X - ring[i].X) * (ProbeY - ring[i].Y) / (ring[j].Y - ring[i].Y) + ring[i].X)
                inside = !inside;
        return inside ? [.. Tower.Select(p => new Point(p.X, p.Y))] : ring;
    }
}

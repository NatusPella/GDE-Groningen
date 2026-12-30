namespace Gde.Forum;

/// <summary>One place in a two-tier rack: the row, its spot along it and the tier.</summary>
public readonly record struct BikeSlot(int Id, double U, double V, int Tier, bool Taken);

/// <summary>
/// The bicycle store under the square beside the Forum: a moving walkway down and one up under a glass canopy, one
/// floor, two-tier racks and the attendant's booth. Pure and fixed like the car park; heights are metres above the square.
/// </summary>
public static class BikeStall
{
    public const double Floor = -4, Ceiling = 2.9;
    public const double West = -68, East = -38, North = 4, South = 34;
    public const double Top = -20, PitWest = -30, DownV = 24.5, UpV = 27, LaneHalf = 0.95;
    /// <summary>Metres per second of the walkway, and the fastest a bike goes that is pushed.</summary>
    public const double BeltSpeed = 0.6, PushSpeed = 1.7;
    public static readonly double[] Rows = [-64, -58.5, -53, -47.5];
    public const double RowFrom = 7, Step = 0.65, RackDepth = 1.9;
    public const int PerRow = 22;

    public static readonly GarageWall[] Parapet =
    [
        new(PitWest, DownV - LaneHalf - 0.15, Top, DownV - LaneHalf - 0.15),
        new(PitWest, UpV + LaneHalf + 0.15, Top, UpV + LaneHalf + 0.15),
        new(PitWest, DownV - LaneHalf - 0.15, PitWest, UpV + LaneHalf + 0.15),
    ];

    public static bool InLane(double u, double v) => u >= East && u <= Top && (Math.Abs(v - DownV) <= LaneHalf || Math.Abs(v - UpV) <= LaneHalf);

    /// <summary>The open part of the way down, where the street ground is gone.</summary>
    public static bool InPit(double u, double v) => u >= PitWest && InLane(u, v);

    public static double LaneHeight(double u) => Floor * Math.Clamp((Top - u) / (Top - East), 0, 1);

    public static bool Plate(double u, double v) => u >= West && u <= East && v >= North && v <= South;

    /// <summary>The surface under something at height <paramref name="z"/>; null where the street decides.</summary>
    public static double? Height(double u, double v, double z)
    {
        if (InLane(u, v) && LaneHeight(u) is var h && (z > ForumGarage.Under ? u >= PitWest : true) && h <= z + 0.9) return h;
        return z <= ForumGarage.Under && Plate(u, v) && Floor <= z + 0.9 ? Floor : null;
    }

    /// <summary>Metres along u per second the walkway moves somebody standing on it at this height.</summary>
    public static double Belt(double u, double v, double z) =>
        InLane(u, v) && u < Top - 0.3 && Math.Abs(z - LaneHeight(u)) < 0.3 ? Math.Abs(v - DownV) <= LaneHalf ? -BeltSpeed : BeltSpeed : 0;

    public static readonly GarageWall[] Walls = BuildWalls();
    public static readonly (double U, double V)[] Columns = [(-61, 24), (-50.5, 24), (-61, 8), (-50.5, 8), (-42, 8), (-42, 20)];
    public static readonly BikeSlot[] Slots = BuildSlots();
    public static readonly GarageWall[] Solids = BuildSolids();

    private static GarageWall[] BuildWalls()
    {
        double near = DownV - LaneHalf - 0.15, far = UpV + LaneHalf + 0.15;
        return
        [
            new(West, North, East, North), new(West, South, East, South), new(West, North, West, South),
            new(East, North, East, near), new(East, far, East, South),
            new(East, near, Top, near), new(East, far, Top, far),
            // the glass between the two walkways
            new(East + 1, (DownV + UpV) / 2, Top - 1, (DownV + UpV) / 2),
            // the booth of the attendant
            new(-42.5, 29.5, -39, 29.5), new(-42.5, 29.5, -42.5, 33),
        ];
    }

    private static BikeSlot[] BuildSlots()
    {
        var slots = new List<BikeSlot>();
        var random = new Random(2019);
        foreach (var u in Rows)
            for (var tier = 0; tier < 2; tier++)
                for (var i = 0; i < PerRow; i++)
                    slots.Add(new BikeSlot(slots.Count, u, RowFrom + i * Step, tier, random.NextDouble() < (tier == 0 ? 0.72 : 0.4)));
        return [.. slots];
    }

    private static GarageWall[] BuildSolids()
    {
        var all = new List<GarageWall>(Walls);
        foreach (var (u, v) in Columns) all.Add(new(u, v, u, v, 0.3));
        foreach (var u in Rows) all.Add(new(u, RowFrom - 0.1, u, RowFrom + (PerRow - 1) * Step + 0.1, 0.75));
        return [.. all];
    }

    /// <summary>The free ground-tier slot within reach of somebody at (u, v), or -1; with taken ones when asked.</summary>
    public static int SlotAt(double u, double v)
    {
        var best = -1;
        var distance = 2.2 * 2.2;
        foreach (ref readonly var slot in Slots.AsSpan())
        {
            if (slot.Tier != 0 || slot.Taken) continue;
            var d = (slot.U - u) * (slot.U - u) + (slot.V - v) * (slot.V - v);
            if (d < distance) (best, distance) = (slot.Id, d);
        }
        return best;
    }
}

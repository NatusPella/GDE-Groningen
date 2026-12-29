using Gde.Vehicles;

namespace Gde.Forum;

/// <summary>A wall or round column of one garage level, in the Forum's own frame (radius 0: a segment).</summary>
public readonly record struct GarageWall(double Au, double Av, double Bu, double Bv, double Radius = 0);

/// <summary>A parking place: its middle, the way a car stands in it (along v or u), and whether a car is left there.</summary>
public readonly record struct GarageBay(int Level, double U, double V, bool AlongV, bool Taken, bool Charging);

/// <summary>A straight ramp for cars from (U0, V0, H0) down to (U1, V1, H1).</summary>
public readonly record struct GarageRamp(double U0, double V0, double H0, double U1, double V1, double H1, double Half)
{
    public double? HeightAt(double u, double v)
    {
        var t = (u - U0) / (U1 - U0);
        return t is < 0 or > 1 || Math.Abs(v - V0) > Half ? null : H0 + (H1 - H0) * t;
    }
}

/// <summary>
/// The car park under the Forum: four levels, an oval void with the ramps through it, and the way in from the street on the
/// south side. Pure and fixed; vehicles, walkers, the camera and the view all read it, so what is seen is what is driven.
/// Heights are metres above the square, in the frame of <see cref="ForumPlan"/>.
/// </summary>
public static class ForumGarage
{
    public const int Levels = 4;
    public const double Storey = 3.2, First = -3.6, Ceiling = 2.9;
    public const double West = -36, East = 36, North = -16, South = 18;
    /// <summary>Half sizes of the void.</summary>
    public const double VoidU = 16, VoidV = 6.8;
    /// <summary>Below this somebody is in the garage, not on the street.</summary>
    public const double Under = -1.2;

    // the way in: from the street, west and down along the south side, under a lid, then north into level -1
    public const double LaneV = 24.5, LaneHalf = 2.5, LaneTop = 38, LaneFoot = 16, PitWest = 23, LinkWest = 8;

    public static double Floor(int level) => First - (level - 1) * Storey;

    public static readonly GarageRamp Entry = new(LaneTop, LaneV, 0, LaneFoot, LaneV, First, LaneHalf);

    public static readonly GarageRamp[] Ramps =
    [
        new(17, 3.3, Floor(1), -17, 3.3, Floor(2), 2.5),
        new(-17, -3.3, Floor(2), 17, -3.3, Floor(3), 2.5),
        new(17, 3.3, Floor(3), -17, 3.3, Floor(4), 2.5),
    ];

    public static bool InVoid(double u, double v)
    {
        double a = u / VoidU, b = v / VoidV;
        return a * a * a * a + b * b * b * b < 1;
    }

    /// <summary>A point of the rim of the void, by angle.</summary>
    public static Spot VoidRim(double angle)
    {
        var (s, c) = Math.SinCos(angle);
        return new(VoidU * Math.Sign(c) * Math.Sqrt(Math.Abs(c)), VoidV * Math.Sign(s) * Math.Sqrt(Math.Abs(s)));
    }

    private static bool Plate(int level, double u, double v) =>
        (u >= West && u <= East && v >= North && v <= South && (level == Levels || !InVoid(u, v)))
        || (level == 1 && u >= LinkWest && u <= LaneFoot && v > South && v <= LaneV + LaneHalf);

    /// <summary>Whether (u, v) lies in the open part of the way in, where the street ground is gone.</summary>
    public static bool InPit(double u, double v) => u >= PitWest && u <= LaneTop && Math.Abs(v - LaneV) <= LaneHalf;

    /// <summary>
    /// The garage surface under something at height <paramref name="z"/>; null where the street ground decides.
    /// </summary>
    public static double? Height(double u, double v, double z)
    {
        if (Stall(u, v)) return BikeStall.Height(u, v, z);
        if (z > Under) return InPit(u, v) && Entry.HeightAt(u, v) is { } open && open <= z + 1.1 ? open : null;
        double? best = null;
        void Offer(double h)
        {
            if (h <= z + 0.9 && (best is null || h > best)) best = h;
        }
        if (Entry.HeightAt(u, v) is { } lane) Offer(lane);
        foreach (var r in Ramps)
            if (r.HeightAt(u, v) is { } h) Offer(h);
        for (var l = 1; l <= Levels; l++)
            if (Plate(l, u, v)) Offer(Floor(l));
        return best;
    }

    /// <summary>Whether (u, v) belongs to the bicycle store and its walkways, not to the car park.</summary>
    public static bool Stall(double u, double v) => u < West || u <= BikeStall.Top && v > 20;

    /// <summary>The level nearest to a height, 1 to <see cref="Levels"/>.</summary>
    public static int LevelAt(double z) => Math.Clamp((int)Math.Round((First - z) / Storey) + 1, 1, Levels);

    // ----- walls -----

    private static readonly GarageWall[][] WallsByLevel = BuildWalls();
    public static readonly GarageBay[] Bays = BuildBays();
    public static readonly (double U, double V)[] Columns = BuildColumns();
    private static readonly GarageWall[][] All = Combine();

    /// <summary>Everything solid on a level: walls, rails, lift shafts, columns and the cars left there.</summary>
    public static ReadOnlySpan<GarageWall> Solids(int level) => All[level - 1];

    /// <summary>The walls and rails of a level, without columns and cars.</summary>
    public static ReadOnlySpan<GarageWall> Walls(int level) => WallsByLevel[level - 1];

    /// <summary>The parapet round the open part of the way in, at street level.</summary>
    public static readonly GarageWall[] Parapet =
    [
        new(PitWest, LaneV - LaneHalf - 0.1, LaneTop, LaneV - LaneHalf - 0.1),
        new(PitWest, LaneV + LaneHalf + 0.1, LaneTop, LaneV + LaneHalf + 0.1),
        new(PitWest, LaneV - LaneHalf - 0.1, PitWest, LaneV + LaneHalf + 0.1),
    ];

    private static GarageWall[][] BuildWalls()
    {
        var levels = new GarageWall[Levels][];
        for (var l = 1; l <= Levels; l++)
        {
            var walls = new List<GarageWall> { new(West, North, East, North), new(West, North, West, South), new(East, North, East, South) };
            if (l == 1)
            {
                double near = LaneV - LaneHalf, far = LaneV + LaneHalf;
                walls.AddRange([new(West, South, LinkWest, South), new(LaneFoot, South, East, South), new(LinkWest, South, LinkWest, far),
                    new(LinkWest, far, LaneTop, far), new(LaneFoot, South, LaneFoot, near), new(LaneFoot, near, LaneTop, near)]);
            }
            else walls.Add(new(West, South, East, South));
            // the glass round the void, open where a ramp meets this floor
            if (l < Levels)
                for (var i = 0; i < 48; i++)
                {
                    Spot a = VoidRim(i * Math.Tau / 48), b = VoidRim((i + 1) * Math.Tau / 48);
                    double mu = (a.U + b.U) / 2, mv = (a.V + b.V) / 2;
                    if (!Ramps.Any(r => Meets(r, l, mu, mv))) walls.Add(new(a.U, a.V, b.U, b.V));
                }
            foreach (var r in Ramps)
                if (Math.Abs(r.H0 - Floor(l)) < 0.1 || Math.Abs(r.H1 - Floor(l)) < 0.1)
                    foreach (var side in (ReadOnlySpan<double>)[-r.Half, r.Half])
                        walls.Add(new(-13, r.V0 + side, 13, r.V0 + side));
            foreach (var (u, v, _) in ForumPlan.Lifts)
            {
                double a = u - ForumPlan.LiftHalfU, b = u + ForumPlan.LiftHalfU, c = v - ForumPlan.LiftHalfV, d = v + ForumPlan.LiftHalfV;
                walls.AddRange([new(a, c, b, c), new(b, c, b, d), new(b, d, a, d), new(a, d, a, c)]);
            }
            levels[l - 1] = [.. walls];
        }
        return levels;

        static bool Meets(GarageRamp r, int level, double u, double v)
        {
            if (Math.Abs(v - r.V0) > r.Half + 0.3) return false;
            if (Math.Abs(r.H0 - Floor(level)) < 0.1) return Math.Sign(u) == Math.Sign(r.U0);
            return Math.Abs(r.H1 - Floor(level)) < 0.1 && Math.Sign(u) == Math.Sign(r.U1);
        }
    }

    private static (double, double)[] BuildColumns()
    {
        var columns = new List<(double, double)>();
        foreach (var u in (ReadOnlySpan<double>)[-29, -19, -9, 1, 21])
            foreach (var v in (ReadOnlySpan<double>)[-10.6, 12.4])
                columns.Add((u, v));
        return [.. columns];
    }

    private static GarageBay[] BuildBays()
    {
        var bays = new List<GarageBay>();
        var random = new Random(1967);
        for (var l = 1; l <= Levels; l++)
        {
            // fuller near the top, as people park
            var full = 0.62 - l * 0.09;
            void Add(double u, double v, bool alongV, bool charging = false)
            {
                var taken = random.NextDouble() < full;
                bays.Add(new GarageBay(l, u, v, alongV, taken && !charging, charging));
            }
            for (var u = -29.6; u <= 30; u += 2.7)
            {
                Add(u, North + 2.6, true);
                if (l != 1 || u < LinkWest - 1.5 || u > LaneFoot + 1.5) Add(u, South - 2.6, true, l == 1 && u < -20);
            }
            for (var v = -8.4; v <= 10; v += 2.7)
            {
                Add(West + 2.6, v, false);
                Add(East - 2.6, v, false);
            }
        }
        return [.. bays];
    }

    private static GarageWall[][] Combine()
    {
        var all = new GarageWall[Levels][];
        for (var l = 1; l <= Levels; l++)
        {
            var list = new List<GarageWall>(WallsByLevel[l - 1]);
            foreach (var (u, v) in Columns) list.Add(new(u, v, u, v, 0.42));
            foreach (var bay in Bays)
            {
                if (bay.Level != l || !bay.Taken) continue;
                double du = bay.AlongV ? 0 : 1.5, dv = bay.AlongV ? 1.5 : 0;
                list.Add(new(bay.U - du, bay.V - dv, bay.U + du, bay.V + dv, 0.85));
            }
            all[l - 1] = [.. list];
        }
        return all;
    }

    // ----- for vehicles and walkers, in world metres -----

    /// <summary>Whether a world spot at height <paramref name="z"/> above the square is in the garage or its way in.</summary>
    public static bool Contains(double x, double y, double z)
    {
        if (Math.Abs(x - ForumPlan.CentreX) > 75 || Math.Abs(y - ForumPlan.CentreY) > 60) return false;
        var p = ForumPlan.ToLocal(x, y);
        return z <= Under ? Height(p.U, p.V, z) is not null : InPit(p.U, p.V) || BikeStall.InPit(p.U, p.V);
    }

    private static Obstacle Solid(in GarageWall w, double top)
    {
        var (ax, ay) = ForumPlan.ToWorld(w.Au, w.Av);
        var (bx, by) = ForumPlan.ToWorld(w.Bu, w.Bv);
        return new(ax, ay, bx, by, w.Radius, top);
    }

    /// <summary>Obstacles within a radius for something underground at height z above the square; tops are absolute.</summary>
    public static int Obstacles(double x, double y, double z, double foot, double radius, Span<Obstacle> found)
    {
        var count = 0;
        var p = ForumPlan.ToLocal(x, y);
        var (walls, top) = At(p.U, p.V, z);
        foreach (var w in walls)
        {
            if (count == found.Length) break;
            if (Distance2(w, p.U, p.V) <= (radius + w.Radius) * (radius + w.Radius)) found[count++] = Solid(w, foot + top);
        }
        return count;
    }

    // what is solid around somebody underground, and how high it reaches
    private static (GarageWall[] Walls, double Top) At(double u, double v, double z)
    {
        if (Stall(u, v)) return (BikeStall.Solids, BikeStall.Floor + BikeStall.Ceiling);
        var level = LevelAt(z);
        return (All[level - 1], Floor(level) + Ceiling);
    }

    /// <summary>The parapet of the way in as obstacles at street level.</summary>
    public static int StreetObstacles(double x, double y, double foot, double radius, Span<Obstacle> found)
    {
        if (Math.Abs(x - ForumPlan.CentreX) > 75 || Math.Abs(y - ForumPlan.CentreY) > 60) return 0;
        var count = 0;
        var p = ForumPlan.ToLocal(x, y);
        foreach (var walls in (GarageWall[][])[Parapet, BikeStall.Parapet])
            foreach (var w in walls)
                if (count < found.Length && Distance2(w, p.U, p.V) <= radius * radius) found[count++] = Solid(w, foot + 1.1);
        return count;
    }

    private static double Distance2(in GarageWall w, double u, double v)
    {
        double du = w.Bu - w.Au, dv = w.Bv - w.Av, l2 = du * du + dv * dv;
        var t = l2 > 0 ? Math.Clamp(((u - w.Au) * du + (v - w.Av) * dv) / l2, 0, 1) : 0;
        double eu = u - w.Au - du * t, ev = v - w.Av - dv * t;
        return eu * eu + ev * ev;
    }

    /// <summary>
    /// A step of somebody on foot (z above the square). Null: the garage has no say. A refused step slides or stays.
    /// </summary>
    public static (double X, double Y, double Z)? Step(double x, double y, double z, double dx, double dy)
    {
        if (Math.Abs(x - ForumPlan.CentreX) > 75 || Math.Abs(y - ForumPlan.CentreY) > 60) return null;
        var from = ForumPlan.ToLocal(x, y);
        var to = ForumPlan.ToLocal(x + dx, y + dy);
        var street = z > Under;
        if (street && !Open(to.U, to.V) && !Open(from.U, from.V)) return null;
        foreach (var (u, v) in new[] { (to.U, to.V), (to.U, from.V), (from.U, to.V) })
        {
            double h;
            if (street)
            {
                // into a pit only over its open end
                if (Open(u, v) != Open(from.U, from.V) && Math.Max(u, from.U) < (Stall(u, v) ? BikeStall.Top : LaneTop) - 0.6) continue;
                h = Height(u, v, z) ?? 0;
            }
            else
            {
                if (Height(u, v, z) is not { } under || Math.Abs(under - z) > 0.55 || Blocked(u, v, z)) continue;
                h = under;
            }
            var (wx, wy) = ForumPlan.ToWorld(u, v);
            return (wx, wy, h);
        }
        return (x, y, z);
    }

    private static bool Open(double u, double v) => InPit(u, v) || BikeStall.InPit(u, v);

    /// <summary>What the moving walkway of the bicycle store adds to a position in one frame, in world metres.</summary>
    public static (double Dx, double Dy) Carry(double x, double y, double z, double delta)
    {
        if (Math.Abs(x - ForumPlan.CentreX) > 70 || Math.Abs(y - ForumPlan.CentreY) > 60) return default;
        var p = ForumPlan.ToLocal(x, y);
        var du = BikeStall.Belt(p.U, p.V, z) * delta;
        if (du == 0) return default;
        var (ax, ay) = ForumPlan.ToWorld(du, 0);
        return (ax - ForumPlan.CentreX, ay - ForumPlan.CentreY);
    }

    /// <summary>Whether a bike here is pushed, not ridden.</summary>
    public static bool Pushes(double x, double y, double z)
    {
        if (Math.Abs(x - ForumPlan.CentreX) > 70 || Math.Abs(y - ForumPlan.CentreY) > 60) return false;
        var p = ForumPlan.ToLocal(x, y);
        return Stall(p.U, p.V) && (z <= Under ? BikeStall.Plate(p.U, p.V) || BikeStall.InLane(p.U, p.V) : BikeStall.InPit(p.U, p.V));
    }

    private static bool Blocked(double u, double v, double z)
    {
        foreach (var w in At(u, v, z).Walls)
            if (Distance2(w, u, v) < (w.Radius + 0.28) * (w.Radius + 0.28)) return true;
        return false;
    }
}

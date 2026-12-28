namespace Gde.Forum;

/// <summary>A point in the Forum's own frame: u along the long axis (east), v across it (south), metres.</summary>
public readonly record struct Spot(double U, double V);

/// <summary>What stands on a floor; the view draws it, a walker bumps into it (decor without a box does not count).</summary>
public enum PropKind : byte { Shelf, Table, Chair, Counter, Desk, Sofa, Bench, CinemaRow, Screen, Wall, Case, Frame, Plant, Core, Tribune, Parasol, BikeRack, Tree, Telescope, Stool }

/// <summary>A box on level <see cref="Level"/>: centre, size along u and v, height. Solid ones block walking.</summary>
public readonly record struct Prop(PropKind Kind, int Level, double U, double V, double LenU, double LenV, double Height, bool Solid = true, int Look = 0);

/// <summary>A sloped walk surface from level <see cref="Level"/> one level up: an escalator (Drift != 0) or a stair.</summary>
public readonly record struct Ramp(int Level, double U0, double V0, double H0, double U1, double V1, double H1, double HalfWidth, int Drift)
{
    public double Length => Math.Sqrt((U1 - U0) * (U1 - U0) + (V1 - V0) * (V1 - V0));

    /// <summary>Height at (u, v), or null when beside the ramp.</summary>
    public double? HeightAt(double u, double v)
    {
        double du = U1 - U0, dv = V1 - V0, len2 = du * du + dv * dv;
        var t = ((u - U0) * du + (v - V0) * dv) / len2;
        if (t is < -0.02 or > 1.02) return null;
        var off = Math.Abs((v - V0) * du - (u - U0) * dv) / Math.Sqrt(len2);
        return off > HalfWidth ? null : H0 + (H1 - H0) * Math.Clamp(t, 0, 1);
    }
}

/// <summary>A doorway in the outline at ground level: edge of the ring, from s0 to s1 along it.</summary>
public readonly record struct Door(int Edge, double S0, double S1);

/// <summary>
/// Forum Groningen as walked and drawn: the faceted shell (a ground ring and a roof ring, the BAG footprint), eleven levels, the
/// atrium with its crossing escalators, the rooms and the furniture. Pure and fixed, so every player of a session has the same one.
/// Heights are metres above the square. References: the plans and sections of the architect (NL Architects, published).
/// </summary>
public static class ForumPlan
{
    public const double CentreX = 356.5, CentreY = 57.74, Angle = -0.2033;
    private static readonly double Ux = Math.Cos(Angle), Uy = Math.Sin(Angle);

    public const double Top = 45.5;
    public const int Roof = 10;
    public static readonly double[] Levels = [0, 5, 9.5, 14, 18.5, 23, 27.5, 32, 36.5, 41, Top];

    /// <summary>The atrium: the slot across the building between these u, on every floor above the ground.</summary>
    public const double VoidWest = -10, VoidEast = 8, TongueWest = -5.5, TongueEast = 3.5, TongueHalf = 6.5, Gallery = 2.6;

    // ground ring = the BAG outline of pand 0014100022188313; roof ring: the facets leaning in (and out to the north-east)
    public static readonly Spot[] Ground =
    [
        new(-40.76, -11.59), new(-39.55, 5.06), new(-31.09, 8.13), new(-17.55, 13.07), new(-1.03, 18.9),
        new(18, 18.88), new(40.71, 18.86), new(39.08, -4.55), new(-1.19, -18.84), new(-13.85, -16.59),
    ];

    public static readonly Spot[] RoofRing =
    [
        new(-36.5, -3), new(-36, 8), new(-29, 9.6), new(-18, 10.6), new(-6, 12),
        new(12, 11), new(36, 1.5), new(36.5, -16), new(-4, -13), new(-20, -9.5),
    ];

    /// <summary>Faces of the shell, edge i runs from ring point i to i+1.</summary>
    public const int Faces = 10;

    // main entrance on the south-west facets (Nieuwe Markt), the café on the west end, a side door north
    public static readonly Door[] Doors = [new(2, 0.3, 0.7), new(3, 0.12, 0.36), new(0, 0.3, 0.72), new(8, 0.35, 0.6)];

    /// <summary>The sunken terrace in the roof, one level down, with its stair.</summary>
    public const double CourtWest = 10, CourtEast = 23, CourtNorth = -9, CourtSouth = 2;

    // ----- frame -----

    public static (double X, double Y) ToWorld(double u, double v) => (CentreX + u * Ux - v * Uy, CentreY + u * Uy + v * Ux);

    public static Spot ToLocal(double x, double y)
    {
        double dx = x - CentreX, dy = y - CentreY;
        return new(dx * Ux + dy * Uy, -dx * Uy + dy * Ux);
    }

    /// <summary>Whether a world spot lies under the building (the ground outline).</summary>
    public static bool Under(double x, double y)
    {
        if (Math.Abs(x - CentreX) > 60 || Math.Abs(y - CentreY) > 45) return false;
        var p = ToLocal(x, y);
        return Inside(p.U, p.V, 0, 0);
    }

    // ----- outline -----

    /// <summary>Ring point i at height h.</summary>
    public static Spot RingAt(int i, double h)
    {
        var t = Math.Clamp(h / Top, 0, 1);
        Spot a = Ground[i % Faces], b = RoofRing[i % Faces];
        return new(a.U + (b.U - a.U) * t, a.V + (b.V - a.V) * t);
    }

    /// <summary>Inside the outline at height h, at least <paramref name="inset"/> from the walls.</summary>
    public static bool Inside(double u, double v, double h, double inset)
    {
        var inside = false;
        for (int i = 0, j = Faces - 1; i < Faces; j = i++)
        {
            Spot a = RingAt(i, h), b = RingAt(j, h);
            if (a.V > v != b.V > v && u < (b.U - a.U) * (v - a.V) / (b.V - a.V) + a.U) inside = !inside;
            if (inset <= 0) continue;
            double du = b.U - a.U, dv = b.V - a.V;
            var s = Math.Clamp(((u - a.U) * du + (v - a.V) * dv) / (du * du + dv * dv), 0, 1);
            double eu = u - a.U - du * s, ev = v - a.V - dv * s;
            if (eu * eu + ev * ev < inset * inset) return false;
        }
        return inside;
    }

    /// <summary>The north and south edge of the outline at u (smallest and largest v); null beyond the ends.</summary>
    public static (double North, double South)? Span(double u, double h)
    {
        double lo = double.MaxValue, hi = double.MinValue;
        for (var i = 0; i < Faces; i++)
        {
            Spot a = RingAt(i, h), b = RingAt(i + 1, h);
            if ((a.U - u) * (b.U - u) > 0 || a.U == b.U) continue;
            var v = a.V + (b.V - a.V) * (u - a.U) / (b.U - a.U);
            (lo, hi) = (Math.Min(lo, v), Math.Max(hi, v));
        }
        return lo <= hi ? (lo, hi) : null;
    }

    // ----- floors -----

    /// <summary>Whether level L has floor at (u, v), furniture aside.</summary>
    public static bool Floor(int level, double u, double v)
    {
        var h = Levels[level];
        if (!Inside(u, v, h, 0.45)) return false;
        if (level == 0) return true;
        if (level == Roof) return !(u > CourtWest && u < CourtEast && v > CourtNorth && v < CourtSouth);
        if (u <= VoidWest || u >= VoidEast) return true;
        // the tongue the escalators start and land on: west on even floors, east on odd ones
        if (Math.Abs(v) <= TongueHalf && (level % 2 == 0 ? u <= TongueWest : u >= TongueEast)) return true;
        // the gallery along one glass side joins the two halves
        if (Span(u, h) is not { } span) return false;
        return level % 2 == 0 ? v <= span.North + Gallery : v >= span.South - Gallery;
    }

    public static readonly Ramp[] Ramps = BuildRamps();

    private static Ramp[] BuildRamps()
    {
        var ramps = new List<Ramp>();
        // floor to floor, an up and a down lane side by side, turning about each floor so they cross
        for (var l = 0; l < Roof - 1; l++)
        {
            var east = l % 2 == 0;
            double u0 = east ? TongueWest : TongueEast, u1 = east ? TongueEast : TongueWest;
            double v0 = east ? 4.4 : -4.4, v1 = east ? 1.6 : -1.6;
            double du = u1 - u0, dv = v1 - v0, len = Math.Sqrt(du * du + dv * dv), pu = -dv / len * 0.8, pv = du / len * 0.8;
            ramps.Add(new Ramp(l, u0 + pu, v0 + pv, Levels[l], u1 + pu, v1 + pv, Levels[l + 1], 0.65, 1));
            ramps.Add(new Ramp(l, u0 - pu, v0 - pv, Levels[l], u1 - pu, v1 - pv, Levels[l + 1], 0.65, -1));
        }
        // the broad stair from the sunken terrace to the roof
        ramps.Add(new Ramp(Roof - 1, 15, -3.5, Levels[Roof - 1], CourtEast + 0.3, -3.5, Top, 2.6, 0));
        return [.. ramps];
    }

    // ----- furniture -----

    /// <summary>The lift shafts, on every level; the doors open towards the atrium.</summary>
    public static readonly (double U, double V, double Face)[] Lifts = [(-24.5, 1.5, 1), (27.5, -2.5, -1)];

    public const double LiftHalfU = 1.6, LiftHalfV = 3.2;

public static readonly Prop[] Props = ForumFurniture.Build();

    /// <summary>The lift within reach of somebody on a level, or -1.</summary>
    public static int LiftAt(double u, double v)
    {
        for (var i = 0; i < Lifts.Length; i++)
        {
            var (lu, lv, face) = Lifts[i];
            if (Math.Abs(u - (lu + face * (LiftHalfU + 1))) <= 1.1 && Math.Abs(v - lv) <= LiftHalfV) return i;
        }
        return -1;
    }

    /// <summary>Where one steps out of lift <paramref name="lift"/>.</summary>
    public static Spot LiftStep(int lift) => new(Lifts[lift].U + Lifts[lift].Face * (LiftHalfU + 1), Lifts[lift].V);

    /// <summary>The level a height belongs to.</summary>
    public static int LevelAt(double h)
    {
        var l = 0;
        while (l < Roof && h > Levels[l + 1] - 0.3) l++;
        return l;
    }

    // ----- walking -----

    private const double Reach = 0.55, Body = 0.28;

    private static bool Blocked(double u, double v, double z)
    {
        foreach (var p in Props)
            if (p.Solid && Math.Abs(z - Levels[p.Level]) < 1.2
                && Math.Abs(u - p.U) < p.LenU / 2 + Body && Math.Abs(v - p.V) < p.LenV / 2 + Body) return true;
        // no walking into the underside of an escalator
        foreach (var r in Ramps)
            if (r.HeightAt(u, v) is { } h && h > z + Reach && h < z + 1.8) return true;
        return false;
    }

    /// <summary>The floor or ramp under somebody at height z who stands at (u, v); null where there is none or something is there.</summary>
    public static double? Stand(double u, double v, double z)
    {
        double? best = null;
        foreach (var r in Ramps)
            if (r.HeightAt(u, v) is { } h && Math.Abs(h - z) <= Reach && (best is null || h > best)) best = h;
        if (best is not null) return best;
        for (var l = 0; l <= Roof; l++)
            if (Math.Abs(Levels[l] - z) <= Reach && Floor(l, u, v)) return Blocked(u, v, Levels[l]) ? null : Levels[l];
        return null;
    }

    /// <summary>The door zone a spot lies in: a strip through the wall, 1.8 m to both sides.</summary>
    public static bool InDoor(double u, double v)
    {
        foreach (var d in Doors)
        {
            Spot a = Ground[d.Edge], b = Ground[(d.Edge + 1) % Faces];
            double du = b.U - a.U, dv = b.V - a.V, len = Math.Sqrt(du * du + dv * dv);
            var s = ((u - a.U) * du + (v - a.V) * dv) / (len * len);
            if (s > d.S0 && s < d.S1 && Math.Abs((v - a.V) * du - (u - a.U) * dv) / len < 1.8) return true;
        }
        return false;
    }

    /// <summary>
    /// A step of a walker (world metres, z above the square). Null: nothing to do with the Forum, the outside world decides.
    /// Otherwise the walker's new place; a refused step slides along the wall or stays.
    /// </summary>
    public static (double X, double Y, double Z)? Step(double x, double y, double z, double dx, double dy)
    {
        if (Math.Abs(x - CentreX) > 60 || Math.Abs(y - CentreY) > 45) return null;
        var from = ToLocal(x, y);
        var to = ToLocal(x + dx, y + dy);
        var inside = z > 1.2 || Inside(from.U, from.V, z, 0);
        var door = z < 0.6 && InDoor(to.U, to.V);
        if (!inside && !door && !(z < 0.6 && InDoor(from.U, from.V))) return null;
        foreach (var (u, v) in new[] { (to.U, to.V), (to.U, from.V), (from.U, to.V) })
        {
            var h = Stand(u, v, z);
            // through the doorway: the wall inset does not count there
            if (h is null && z < 0.6 && InDoor(u, v)) h = 0;
            if (h is null) continue;
            var (wx, wy) = ToWorld(u, v);
            return (wx, wy, h.Value);
        }
        return (x, y, z);
    }

    /// <summary>Metres per second an escalator carries somebody standing on it.</summary>
    public const double EscalatorSpeed = 0.6;

    /// <summary>The push of the escalator under a walker for one frame, in world metres; (0, 0) off an escalator.</summary>
    public static (double Dx, double Dy) Carry(double x, double y, double z, double delta)
    {
        if (z <= 0.01 && Math.Abs(x - CentreX) > 60) return default;
        var p = ToLocal(x, y);
        foreach (var r in Ramps)
        {
            if (r.Drift == 0 || r.HeightAt(p.U, p.V) is not { } h || Math.Abs(h - z) > 0.25) continue;
            // at rest on the landing the step plates carry one off the far end
            var k = r.Drift * EscalatorSpeed * delta / r.Length;
            double du = (r.U1 - r.U0) * k, dv = (r.V1 - r.V0) * k;
            return (du * Ux - dv * Uy, du * Uy + dv * Ux);
        }
        return default;
    }
}

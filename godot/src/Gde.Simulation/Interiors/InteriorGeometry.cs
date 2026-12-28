using Gde.Core;

namespace Gde.Interiors;

public readonly record struct Rect(double U0, double U1, double V0, double V1)
{
    public bool Meets(in Rect other, double gap = 0) => U0 < other.U1 + gap && U1 > other.U0 - gap && V0 < other.V1 + gap && V1 > other.V0 - gap;
    public double Distance(double u, double v)
    {
        double du = Math.Max(Math.Max(U0 - u, 0), u - U1), dv = Math.Max(Math.Max(V0 - v, 0), v - V1);
        return Math.Sqrt(du * du + dv * dv);
    }
    public double Width => U1 - U0;
    public double Depth => V1 - V0;
}

/// <summary>Frame of a front door: origin on the facade line, u along the facade, v into the building (docs: interiorframe.js).</summary>
public readonly record struct DoorFrame(double Ox, double Oy, double Tx, double Ty, double Nx, double Ny)
{
    public WorldPos ToWorld(double u, double v) => new(Ox + Tx * u - Nx * v, Oy + Ty * u - Ny * v);

    public (double U, double V) ToLocal(double x, double y)
    {
        double dx = x - Ox, dy = y - Oy;
        return (dx * Tx + dy * Ty, -(dx * Nx + dy * Ny));
    }

    public WorldPos Door => new(Ox, Oy);
}

public static class Footprints
{
    public const double WallT = 0.3, Inset = 0.25, Step = 0.5, MaxHallW = 26, MaxHallD = 18, DoorClear = 0.7;

    public readonly record struct Edge(double Ax, double Ay, double Tx, double Ty, double Nx, double Ny, double Length)
    {
        public DoorFrame Frame => new(Ax + Tx * Length / 2, Ay + Ty * Length / 2, Tx, Ty, Nx, Ny);
    }

    public static double SignedArea(IReadOnlyList<(double X, double Y)> ring)
    {
        double a = 0;
        for (var i = 0; i < ring.Count; i++)
        {
            var (p, q) = (ring[i], ring[(i + 1) % ring.Count]);
            a += p.X * q.Y - q.X * p.Y;
        }
        return a / 2;
    }

    public static IEnumerable<Edge> Edges(IReadOnlyList<(double X, double Y)> ring)
    {
        var sign = SignedArea(ring) >= 0 ? 1 : -1;
        for (var i = 0; i < ring.Count; i++)
        {
            var (p, q) = (ring[i], ring[(i + 1) % ring.Count]);
            double dx = q.X - p.X, dy = q.Y - p.Y, len = Math.Sqrt(dx * dx + dy * dy);
            if (len > 0.01) yield return new Edge(p.X, p.Y, dx / len, dy / len, sign * dy / len, -sign * dx / len, len);
        }
    }

    /// <summary>
    /// Door candidates, best first. A gable door (church, garage box) prefers the short edges; otherwise the edges
    /// facing the street, nearest first, and without a street point the longest.
    /// </summary>
    public static IEnumerable<Edge> DoorEdges(IReadOnlyList<(double X, double Y)> ring, WorldPos? street, bool gable, double minLength)
    {
        var edges = Edges(ring).Where(e => e.Length >= minLength);
        if (gable) return edges.OrderBy(e => e.Length);
        if (street is not { } s) return edges.OrderByDescending(e => e.Length);
        return edges.OrderBy(e =>
        {
            var f = e.Frame;
            var away = (s.X - f.Ox) * e.Nx + (s.Y - f.Oy) * e.Ny <= 0;
            return (away ? 1e6 : 0) + f.Door.DistanceTo(s) - e.Length * 0.2;
        });
    }

    private static bool Inside(IReadOnlyList<(double X, double Y)> ring, double x, double y)
    {
        var inside = false;
        for (int i = 0, j = ring.Count - 1; i < ring.Count; j = i++)
        {
            var (a, b) = (ring[i], ring[j]);
            if (a.Y > y != b.Y > y && x < (b.X - a.X) * (y - a.Y) / (b.Y - a.Y) + a.X) inside = !inside;
        }
        return inside;
    }

    private static bool ClearOfRing(IReadOnlyList<(double X, double Y)> ring, double x, double y)
    {
        const double need = Inset - 1e-6;
        for (int i = 0, j = ring.Count - 1; i < ring.Count; j = i++)
        {
            var ((ax, ay), (bx, by)) = (ring[j], ring[i]);
            if ((x < ax - need && x < bx - need) || (x > ax + need && x > bx + need) || (y < ay - need && y < by - need) || (y > ay + need && y > by + need)) continue;
            double dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
            var t = l2 > 0 ? Math.Clamp(((x - ax) * dx + (y - ay) * dy) / l2, 0, 1) : 0;
            double ex = x - (ax + t * dx), ey = y - (ay + t * dy);
            if (ex * ex + ey * ey < need * need) return false;
        }
        return true;
    }

    /// <summary>
    /// The point of the facade straight behind the hall, when that is near (the hall of a deep building stops short of
    /// its back wall): the back door of a home (#1677).
    /// </summary>
    public static (double U, double V)? BackDoor(IReadOnlyList<(double X, double Y)> ring, DoorFrame f, Rect hall)
    {
        var u = Math.Clamp(0, hall.U0 + 0.6, hall.U1 - 0.6);
        for (var v = hall.V1; v <= hall.V1 + 2; v += 0.05)
        {
            var p = f.ToWorld(u, v);
            if (!Inside(ring, p.X, p.Y)) return (u, v);
        }
        return null;
    }

    /// <summary>The largest hall behind the door inside the footprint, or null.</summary>
    public static Rect? FindHall(IReadOnlyList<(double X, double Y)> ring, DoorFrame f, double minW, double minD)
    {
        // the search asks for the same points again for every depth it tries
        var known = new Dictionary<(int, int), bool>();
        bool Free(double u, double v)
        {
            var key = ((int)Math.Round(u * 100), (int)Math.Round(v * 100));
            if (known.TryGetValue(key, out var free)) return free;
            var p = f.ToWorld(u, v);
            return known[key] = Inside(ring, p.X, p.Y) && ClearOfRing(ring, p.X, p.Y);
        }
        bool Column(double u, double d)
        {
            for (var v = WallT; v < d - 1e-6; v += Step)
                if (!Free(u, v + 0.01)) return false;
            return Free(u, d);
        }
        bool Row(double v, double a, double b)
        {
            for (var u = a; u < b - 1e-6; u += Step)
                if (!Free(u, v)) return false;
            return Free(b, v);
        }

        Rect? best = null;
        double bestArea = 0;
        for (var d = WallT + minD; d <= WallT + MaxHallD + 1e-6; d += Step)
        {
            if (!Column(0, d)) break;
            double u0 = 0, u1 = 0;
            while (u0 - Step >= -MaxHallW / 2 && Column(u0 - Step, d)) u0 -= Step;
            while (u1 + Step <= MaxHallW / 2 && Column(u1 + Step, d)) u1 += Step;
            if ((u1 - u0 < minW && u1 - u0 > minW - 2 * Step) || u0 > -DoorClear || u1 < DoorClear)
            {
                for (var k = 0; k < 5 && u0 - 0.1 >= -MaxHallW / 2 && Column(u0 - 0.1, d); k++) u0 -= 0.1;
                for (var k = 0; k < 5 && u1 + 0.1 <= MaxHallW / 2 && Column(u1 + 0.1, d); k++) u1 += 0.1;
            }
            if (u1 - u0 < minW - 1e-6 || u0 > -DoorClear || u1 < DoorClear) continue;
            var area = (u1 - u0) * (d - WallT);
            if (best is null || area > bestArea) (best, bestArea) = (new Rect(u0, u1, WallT, d), area);
        }
        if (best is not { } h) return null;
        var (l, r, back) = (h.U0, h.U1, h.V1);
        for (var k = 0; k < 5 && l - 0.1 >= -MaxHallW / 2 && Column(l - 0.1, back); k++) l -= 0.1;
        for (var k = 0; k < 5 && r + 0.1 <= MaxHallW / 2 && Column(r + 0.1, back); k++) r += 0.1;
        for (var k = 0; k < 5 && back + 0.1 <= WallT + MaxHallD && Row(back + 0.1, l, r); k++) back += 0.1;
        return new Rect(Math.Round(l, 2), Math.Round(r, 2), WallT, Math.Round(back, 2));
    }
}

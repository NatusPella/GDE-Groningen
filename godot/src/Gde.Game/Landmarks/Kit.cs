using Gde.Game.Forum;
using Godot;

namespace Gde.Game.Landmarks;

/// <summary>The surfaces of landmark.gdshader.</summary>
internal enum Skin { Plain, Brick, Slate, Glass, Metal, Stone, Lamp, Paving }

/// <summary>A hole in a wall: from s0 to s1 along it, from y0 to y1; an arched one has a half round head inside that box.</summary>
internal readonly record struct Hole(double S0, double S1, double Y0, double Y1, bool Arched = false);

/// <summary>
/// A landmark's triangles in its own frame (x and z on the ground, y up; metres): one mesh per level of detail, one
/// material. Walls take holes, and the windows and doors sit back in them.
/// </summary>
internal sealed class Kit
{
    private readonly Mesher _mesh = new(false);

    /// <summary>Where the next triangles go: a part drawn in a frame of its own (a stand of the stadium).</summary>
    public Transform3D Place { get; set; } = Transform3D.Identity;

    public const uint Frame = 0xe9e4d6, Sill = 0xc9bfa8;

    public static Color C(uint rgb) => new((rgb << 8) | 0xff);

    public static Vector3 V(double x, double y, double z) => new((float)x, (float)y, (float)z);

    public void Quad(Vector3 a, Vector3 b, Vector3 c, Vector3 d, Vector3 outward, uint colour, Skin skin = Skin.Plain)
    {
        // metres over the face: along its first edge and up it
        var u = (b - a).Normalized();
        var n = (b - a).Cross(d - a);
        if (n.LengthSquared() < 1e-9f) n = (c - b).Cross(a - b);
        var v = n.Cross(u).Normalized();
        Vector2 Uv(Vector3 p) => new(p.Dot(u), p.Dot(v));
        _mesh.Quad(Place * a, Place * b, Place * c, Place * d, Place.Basis * outward, C(colour), Uv(a), Uv(b), Uv(c), Uv(d), (float)skin);
    }

    public void Tri(Vector3 a, Vector3 b, Vector3 c, Vector3 outward, uint colour, Skin skin = Skin.Plain)
    {
        var u = (b - a).Normalized();
        var v = (b - a).Cross(c - a).Cross(u).Normalized();
        Vector2 Uv(Vector3 p) => new(p.Dot(u), p.Dot(v));
        _mesh.Tri(Place * a, Place * b, Place * c, Place.Basis * outward, C(colour), Uv(a), Uv(b), Uv(c), (float)skin);
    }

    /// <summary>A box from corner to corner, turned about the vertical round its own middle.</summary>
    public void Box(double x0, double y0, double z0, double x1, double y1, double z1, uint colour, Skin skin = Skin.Plain, double turn = 0)
    {
        double mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, hx = (x1 - x0) / 2, hz = (z1 - z0) / 2, c = Math.Cos(turn), s = Math.Sin(turn);
        Vector3 P(double x, double y, double z) => V(mx + x * c - z * s, y, mz + x * s + z * c);
        void Face(Vector3 p, Vector3 q, Vector3 r, Vector3 t) =>
            Quad(p, q, r, t, (p + q + r + t) / 4 - V(mx, (y0 + y1) / 2, mz), colour, skin);
        Face(P(-hx, y0, -hz), P(hx, y0, -hz), P(hx, y1, -hz), P(-hx, y1, -hz));
        Face(P(hx, y0, hz), P(-hx, y0, hz), P(-hx, y1, hz), P(hx, y1, hz));
        Face(P(-hx, y0, hz), P(-hx, y0, -hz), P(-hx, y1, -hz), P(-hx, y1, hz));
        Face(P(hx, y0, -hz), P(hx, y0, hz), P(hx, y1, hz), P(hx, y1, -hz));
        Face(P(-hx, y1, -hz), P(hx, y1, -hz), P(hx, y1, hz), P(-hx, y1, hz));
        Face(P(-hx, y0, -hz), P(-hx, y0, hz), P(hx, y0, hz), P(hx, y0, -hz));
    }

    /// <summary>A beam with a square section from one point to another.</summary>
    public void Beam(Vector3 from, Vector3 to, double thick, uint colour, Skin skin = Skin.Plain)
    {
        var along = (to - from).Normalized();
        var side = along.Cross(Math.Abs(along.Y) > 0.9f ? Vector3.Right : Vector3.Up).Normalized() * (float)(thick / 2);
        var lift = side.Cross(along).Normalized() * (float)(thick / 2);
        Vector3[] a = [from - side - lift, from + side - lift, from + side + lift, from - side + lift];
        for (var i = 0; i < 4; i++)
        {
            Vector3 p = a[i], q = a[(i + 1) % 4], run = to - from;
            Quad(p, q, q + run, p + run, (p + q) / 2 - from, colour, skin);
        }
    }

    /// <summary>A round or many sided shaft, narrowing from r0 at y0 to r1 at y1, with a lid unless it ends in a point.</summary>
    public void Shaft(double x, double z, double y0, double y1, double r0, double r1, int sides, uint colour, Skin skin = Skin.Plain, double turn = 0)
    {
        Vector3 P(int i, double r, double y) =>
            V(x + Math.Cos(turn + i * Math.Tau / sides) * r, y, z + Math.Sin(turn + i * Math.Tau / sides) * r);
        for (var i = 0; i < sides; i++)
        {
            var outward = P(i, 1, 0) + P(i + 1, 1, 0) - V(2 * x, 0, 2 * z);
            if (r1 < 0.01) Tri(P(i, r0, y0), P(i + 1, r0, y0), V(x, y1, z), outward, colour, skin);
            else
            {
                Quad(P(i, r0, y0), P(i + 1, r0, y0), P(i + 1, r1, y1), P(i, r1, y1), outward, colour, skin);
                Tri(P(i, r1, y1), P(i + 1, r1, y1), V(x, y1, z), Vector3.Up, colour, skin);
            }
        }
    }

    /// <summary>A flat polygon at a height, facing up (or down).</summary>
    public void Cap(IReadOnlyList<Vector2> ring, double y, uint colour, Skin skin = Skin.Plain, bool down = false)
    {
        var index = Geometry2D.TriangulatePolygon([.. ring]);
        for (var i = 0; i + 2 < index.Length; i += 3)
        {
            Vector3 P(int k) => V(ring[index[i + k]].X, y, ring[index[i + k]].Y);
            Tri(P(0), P(1), P(2), down ? Vector3.Down : Vector3.Up, colour, skin);
        }
    }

    /// <summary>The frame of a wall from a to b that faces <see cref="Out"/>.</summary>
    public readonly record struct Face(Vector2 A, Vector2 Along, Vector2 Out, double Length)
    {
        public Vector3 At(double s, double y, double proud = 0) =>
            V(A.X + Along.X * s + Out.X * proud, y, A.Y + Along.Y * s + Out.Y * proud);

        public Vector3 Normal => V(Out.X, 0, Out.Y);

        public static Face Of(Vector2 a, Vector2 b, Vector2 outward)
        {
            var along = (b - a).Normalized();
            var n = new Vector2(along.Y, -along.X);
            return new(a, along, n.Dot(outward) < 0 ? -n : n, (b - a).Length());
        }
    }

    /// <summary>A box on a wall: s0..s1 along it, y0..y1, from back to proud.</summary>
    public void On(Face f, double s0, double s1, double y0, double y1, double back, double proud, uint colour, Skin skin = Skin.Plain)
    {
        var middle = (f.At(s0, y0, back) + f.At(s1, y1, proud)) / 2;
        void Side(Vector3 p, Vector3 q, Vector3 r, Vector3 t) => Quad(p, q, r, t, (p + q + r + t) / 4 - middle, colour, skin);
        Side(f.At(s0, y0, proud), f.At(s1, y0, proud), f.At(s1, y1, proud), f.At(s0, y1, proud));
        Side(f.At(s0, y1, back), f.At(s1, y1, back), f.At(s1, y1, proud), f.At(s0, y1, proud));
        Side(f.At(s0, y0, back), f.At(s1, y0, back), f.At(s1, y0, proud), f.At(s0, y0, proud));
        Side(f.At(s0, y0, back), f.At(s0, y0, proud), f.At(s0, y1, proud), f.At(s0, y1, back));
        Side(f.At(s1, y0, back), f.At(s1, y0, proud), f.At(s1, y1, proud), f.At(s1, y1, back));
    }

    private const int ArcSteps = 8;

    /// <summary>The wall of a face between two heights, with its holes left open.</summary>
    public void Wall(Face f, double y0, double y1, uint colour, Skin skin, IReadOnlyList<Hole>? holes = null)
    {
        holes ??= [];
        var ss = new SortedSet<double> { 0, f.Length };
        var ys = new SortedSet<double> { y0, y1 };
        foreach (var h in holes)
        {
            foreach (var s in new[] { h.S0, h.S1 }) ss.Add(Math.Clamp(s, 0, f.Length));
            foreach (var y in new[] { h.Y0, h.Y1 }) ys.Add(Math.Clamp(y, y0, y1));
        }
        double[] a = [.. ss], b = [.. ys];
        for (var j = 0; j + 1 < b.Length; j++)
            for (var i = 0; i + 1 < a.Length; i++)
            {
                double s = (a[i] + a[i + 1]) / 2, y = (b[j] + b[j + 1]) / 2;
                if (holes.Any(h => s > h.S0 && s < h.S1 && y > h.Y0 && y < h.Y1)) continue;
                Quad(f.At(a[i], b[j]), f.At(a[i + 1], b[j]), f.At(a[i + 1], b[j + 1]), f.At(a[i], b[j + 1]), f.Normal, colour, skin);
            }
        // the corners above an arched head belong to the wall
        foreach (var h in holes.Where(h => h.Arched))
            for (var k = 0; k < ArcSteps; k++)
            {
                var (s0, a0) = Arc(h, k);
                var (s1, a1) = Arc(h, k + 1);
                Quad(f.At(s0, a0), f.At(s1, a1), f.At(s1, h.Y1), f.At(s0, h.Y1), f.Normal, colour, skin);
            }
    }

    private static (double S, double Y) Arc(Hole h, int k)
    {
        double r = (h.S1 - h.S0) / 2, t = Math.PI - k * Math.PI / ArcSteps;
        return ((h.S0 + h.S1) / 2 + Math.Cos(t) * r, h.Y1 - r + Math.Sin(t) * r);
    }

    /// <summary>The inner sides of a hole, back into the wall.</summary>
    public void Reveal(Face f, Hole h, double depth, uint colour, Skin skin = Skin.Plain)
    {
        var spring = h.Arched ? h.Y1 - (h.S1 - h.S0) / 2 : h.Y1;
        void Side(double s0, double y0, double s1, double y1, Vector3 towards) =>
            Quad(f.At(s0, y0), f.At(s1, y1), f.At(s1, y1, -depth), f.At(s0, y0, -depth), towards, colour, skin);
        var along = V(f.Along.X, 0, f.Along.Y);
        Side(h.S0, h.Y0, h.S0, spring, along);
        Side(h.S1, h.Y0, h.S1, spring, -along);
        Side(h.S0, h.Y0, h.S1, h.Y0, Vector3.Up);
        if (!h.Arched) Side(h.S0, h.Y1, h.S1, h.Y1, Vector3.Down);
        else
            for (var k = 0; k < ArcSteps; k++)
            {
                var (s0, y0) = Arc(h, k);
                var (s1, y1) = Arc(h, k + 1);
                Side(s0, y0, s1, y1, Vector3.Down);
            }
    }

    /// <summary>The filling of a hole at a depth: a pane or a door leaf, arched when the hole is.</summary>
    public void Fill(Face f, Hole h, double depth, uint colour, Skin skin)
    {
        var spring = h.Arched ? h.Y1 - (h.S1 - h.S0) / 2 : h.Y1;
        Quad(f.At(h.S0, h.Y0, -depth), f.At(h.S1, h.Y0, -depth), f.At(h.S1, spring, -depth), f.At(h.S0, spring, -depth), f.Normal, colour, skin);
        if (!h.Arched) return;
        for (var k = 0; k < ArcSteps; k++)
        {
            var (s0, y0) = Arc(h, k);
            var (s1, y1) = Arc(h, k + 1);
            Quad(f.At(s0, spring, -depth), f.At(s1, spring, -depth), f.At(s1, y1, -depth), f.At(s0, y0, -depth), f.Normal, colour, skin);
        }
    }

    /// <summary>A stone band over an arched head or a flat lintel over a straight one.</summary>
    public void Head(Face f, Hole h, double wide, double proud, uint colour)
    {
        if (!h.Arched)
        {
            On(f, h.S0 - wide, h.S1 + wide, h.Y1, h.Y1 + wide, 0, proud, colour);
            return;
        }
        double middle = (h.S0 + h.S1) / 2, spring = h.Y1 - (h.S1 - h.S0) / 2, r = (h.S1 - h.S0) / 2;
        for (var k = 0; k < ArcSteps; k++)
        {
            double t0 = Math.PI - k * Math.PI / ArcSteps, t1 = Math.PI - (k + 1) * Math.PI / ArcSteps;
            Vector3 P(double t, double radius) => f.At(middle + Math.Cos(t) * radius, spring + Math.Sin(t) * radius, proud);
            Quad(P(t0, r), P(t1, r), P(t1, r + wide), P(t0, r + wide), f.Normal, colour);
            Quad(P(t0, r + wide), P(t1, r + wide), P(t1, r + wide) - f.Normal * (float)proud, P(t0, r + wide) - f.Normal * (float)proud, Vector3.Up, colour);
        }
    }

    /// <summary>A window in a hole of a wall: reveal, pane, frame and sill, with a mullion and transom when asked.</summary>
    public void Window(Face f, Hole h, bool fine, uint wall, uint surround = Sill, uint glass = 0x24323c, double depth = 0.22)
    {
        Reveal(f, h, depth, wall);
        Fill(f, h, depth, glass, Skin.Glass);
        if (!fine) return;
        var spring = h.Arched ? h.Y1 - (h.S1 - h.S0) / 2 : h.Y1;
        var z = -depth + 0.03;
        foreach (var s in new[] { h.S0 + 0.04, (h.S0 + h.S1) / 2, h.S1 - 0.04 })
            Beam(f.At(s, h.Y0, z), f.At(s, spring, z), 0.08, Frame);
        foreach (var y in new[] { h.Y0 + 0.04, h.Y0 + (spring - h.Y0) * 0.68, spring })
            Beam(f.At(h.S0, y, z), f.At(h.S1, y, z), 0.08, Frame);
        On(f, h.S0 - 0.12, h.S1 + 0.12, h.Y0 - 0.14, h.Y0, -0.05, 0.12, surround);
        Head(f, h, 0.22, 0.06, surround);
    }

    /// <summary>A shut door: two leaves with a pane, a frame and a stone step flush with the ground.</summary>
    public void Door(Face f, Hole h, uint wall, uint wood = 0x4a2f1d, double depth = 0.25)
    {
        Reveal(f, h, depth, wall);
        Fill(f, h, depth, wood, Skin.Plain);
        double middle = (h.S0 + h.S1) / 2, top = h.Arched ? h.Y1 - (h.S1 - h.S0) / 2 : h.Y1;
        Beam(f.At(middle, h.Y0, -depth + 0.02), f.At(middle, top, -depth + 0.02), 0.07, 0x20140c);
        Beam(f.At(h.S0, top, -depth + 0.02), f.At(h.S1, top, -depth + 0.02), 0.1, Frame);
        foreach (var (a, b) in new[] { (h.S0 + 0.15, middle - 0.15), (middle + 0.15, h.S1 - 0.15) })
        {
            On(f, a, b, h.Y0 + 1.25, top - 0.25, -depth, -depth + 0.03, 0x2b3b46, Skin.Glass);
            On(f, a, b, h.Y0 + 0.2, h.Y0 + 0.95, -depth, -depth + 0.03, 0x3a2416);
        }
        foreach (var s in new[] { middle - 0.1, middle + 0.1 })
            Beam(f.At(s, h.Y0 + 0.95, -depth + 0.06), f.At(s, h.Y0 + 1.25, -depth + 0.06), 0.04, 0xc9a24a, Skin.Metal);
        On(f, h.S0 - 0.3, h.S1 + 0.3, h.Y0 - 0.2, h.Y0 + 0.03, -depth, 0.45, 0x8f887a, Skin.Stone);
        Head(f, h, 0.28, 0.08, Sill);
    }

    /// <summary>A pitched roof over a rectangle: ridge along x or z, hipped ends or gables filled in the wall colour.</summary>
    public void Roof(double x0, double x1, double z0, double z1, double eave, double rise, bool alongX, double hip, uint colour,
        uint gable = 0, double over = 0.4)
    {
        // work in (u along the ridge, v across)
        double u0 = alongX ? x0 : z0, u1 = alongX ? x1 : z1, v0 = alongX ? z0 : x0, v1 = alongX ? z1 : x1, vm = (v0 + v1) / 2;
        Vector3 P(double u, double y, double v) => alongX ? V(u, y, v) : V(v, y, u);
        double run = hip > 0 ? Math.Min(hip * (v1 - v0) / 2, (u1 - u0) / 2 - 0.1) : 0;
        double e0 = u0 - (run > 0 ? over : 0), e1 = u1 + (run > 0 ? over : 0), drop = over * rise / ((v1 - v0) / 2);
        Vector3 r0 = P(u0 + run, eave + rise, vm), r1 = P(u1 - run, eave + rise, vm);
        foreach (var (v, out_) in new[] { (v0 - over, -1), (v1 + over, 1) })
            Quad(P(e0, eave - drop, v), P(e1, eave - drop, v), r1, r0, P(0, 1, out_) - P(0, 0, 0), colour, Skin.Slate);
        foreach (var (e, r, u, out_) in new[] { (e0, r0, u0, -1), (e1, r1, u1, 1) })
        {
            var outward = P(out_, 0, 0) - P(0, 0, 0);
            if (run > 0) Tri(P(e, eave - drop, v0 - over), P(e, eave - drop, v1 + over), r, outward + Vector3.Up * 0.5f, colour, Skin.Slate);
            else if (gable != 0) Tri(P(u, eave, v0), P(u, eave, v1), P(u, eave + rise, vm), outward, gable, Skin.Brick);
        }
        Beam(r0, r1, 0.3, 0x4a4c50, Skin.Metal);
    }

    /// <summary>A stepped gable standing on a wall, with a stone coping on every step.</summary>
    public void StepGable(Face f, double middle, double wide, double foot, double rise, int steps, uint wall, double thick = 0.45)
    {
        var step = rise / (steps + 1);
        for (var i = 0; i <= steps; i++)
        {
            var half = wide / 2 * (1 - (double)i / (steps + 1));
            double y = foot + i * step, s0 = middle - half, s1 = middle + half;
            On(f, s0, s1, y, y + step, -thick, 0.02, wall, Skin.Brick);
            var next = i == steps ? 0 : wide / 2 * (1 - (double)(i + 1) / (steps + 1));
            On(f, s0 - 0.1, middle - next, y + step, y + step + 0.18, -thick - 0.08, 0.14, Sill);
            On(f, middle + next, s1 + 0.1, y + step, y + step + 0.18, -thick - 0.08, 0.14, Sill);
        }
        Shaft(f.At(middle, 0, -thick / 2).X, f.At(middle, 0, -thick / 2).Z, foot + rise, foot + rise + 1.4, 0.18, 0, 6, Sill);
    }

    /// <summary>A clock face with two hands on a wall.</summary>
    public void Clock(Face f, double s, double y, double r, double proud)
    {
        const int sides = 24;
        Vector3 P(int i, double radius, double z) => f.At(s + Math.Cos(i * Math.Tau / sides) * radius, y + Math.Sin(i * Math.Tau / sides) * radius, z);
        for (var i = 0; i < sides; i++)
        {
            Tri(f.At(s, y, proud), P(i, r, proud), P(i + 1, r, proud), f.Normal, 0xf4f0e2);
            Quad(P(i, r, proud + 0.03), P(i + 1, r, proud + 0.03), P(i + 1, r * 1.18, proud + 0.03), P(i, r * 1.18, proud + 0.03), f.Normal, 0xc9a24a, Skin.Metal);
        }
        Beam(f.At(s, y, proud + 0.05), f.At(s + r * 0.5, y + r * 0.28, proud + 0.05), r * 0.09, 0x222222);
        Beam(f.At(s, y, proud + 0.06), f.At(s - r * 0.1, y + r * 0.82, proud + 0.06), r * 0.06, 0x222222);
    }

    public int Triangles => _mesh.Count;

    public MeshInstance3D? Instance(Material material, float from = 0, float to = 0)
    {
        if (_mesh.Instance(material, to) is not { } node) return null;
        node.VisibilityRangeBegin = from;
        return node;
    }
}

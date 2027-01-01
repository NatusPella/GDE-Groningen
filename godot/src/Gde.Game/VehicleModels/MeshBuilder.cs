using Godot;

namespace Gde.Game.VehicleModels;

/// <summary>What a vertex is made of; the shader decides colour, gloss and glow from this.</summary>
public enum Surface { Paint, Matte, Glass, HeadLamp, TailLamp, IndicatorLeft, IndicatorRight, BeaconA, BeaconB, LitWindow, NavLamp, Sign, Chrome, BrakeLamp, ReverseLamp }

/// <summary>How a vertex moves: the shader turns wheels and rotors, so one mesh serves the whole model.</summary>
public enum Motion { Static, Wheel, SteeredWheel, RotorUp, RotorForward, Leg, LoadArm, Bucket, PedalLeft, PedalRight, Bumper, Crank, Steer, Wiper, WipedGlass }

/// <summary>Flat shaded triangle soup, built without the engine. +Z is forward, +X is left, y = 0 is the ground or waterline.</summary>
public sealed class MeshData
{
    public readonly List<Vector3> Vertices = [], Normals = [];
    public readonly List<Color> Colors = [];
    /// <summary>x = surface + 32 * motion, y = x of the pivot.</summary>
    public readonly List<Vector2> Uv = [];
    /// <summary>y and z of the pivot.</summary>
    public readonly List<Vector2> Uv2 = [];
    public float WheelRadius = 0.32f;
    public int Triangles => Vertices.Count / 3;

    public void Add(MeshData other)
    {
        Vertices.AddRange(other.Vertices);
        Normals.AddRange(other.Normals);
        Colors.AddRange(other.Colors);
        Uv.AddRange(other.Uv);
        Uv2.AddRange(other.Uv2);
    }
}

/// <summary>One cross section of a lofted body, seen along Z. Points are (x, y) in the same order in every section.</summary>
internal readonly record struct Ring(float Z, Vector2[] Points)
{
    /// <summary>A box section with its corners cut off: bottom half width, top half width, bottom, top.</summary>
    public static Ring Chamfer(float z, float wBottom, float wTop, float yBottom, float yTop, float cut = 0.06f)
    {
        cut = MathF.Max(0, MathF.Min(cut, MathF.Min((yTop - yBottom) * 0.4f, wTop * 0.5f)));
        return new Ring(z, [
            new(wBottom - cut, yBottom), new(wBottom, yBottom + cut), new(wTop, yTop - cut), new(wTop - cut, yTop),
            new(-wTop + cut, yTop), new(-wTop, yTop - cut), new(-wBottom, yBottom + cut), new(-wBottom + cut, yBottom),
        ]);
    }

    // edges of a chamfered ring, for colouring
    public const int LeftLower = 0, LeftSide = 1, LeftUpper = 2, Top = 3, RightUpper = 4, RightSide = 5, RightLower = 6, Bottom = 7;
}

internal sealed class MeshBuilder(bool far)
{
    public readonly MeshData Data = new();
    public bool Far => far;

    private Motion _motion;
    private Vector3 _pivot;

    public static Color Hex(uint rgb) => new(((rgb >> 16) & 255) / 255f, ((rgb >> 8) & 255) / 255f, (rgb & 255) / 255f);

    public void Spin(Motion motion, Vector3 pivot) => (_motion, _pivot) = (motion, pivot);
    public void Still() => _motion = Motion.Static;

    /// <summary>A triangle facing <paramref name="outward"/>; Godot's front faces are clockwise.</summary>
    public void Tri(Vector3 a, Vector3 b, Vector3 c, Vector3 outward, Color color, Surface surface = Surface.Matte)
    {
        var n = (b - a).Cross(c - a);
        var length = n.Length();
        if (length < 1e-7f) return;
        if (n.Dot(outward) < 0) { (b, c) = (c, b); n = -n; }
        n /= length;
        var uv = new Vector2((int)surface + 32 * (int)_motion, _pivot.X);
        var uv2 = new Vector2(_pivot.Y, _pivot.Z);
        foreach (var v in (ReadOnlySpan<Vector3>)[a, c, b])
        {
            Data.Vertices.Add(v);
            Data.Normals.Add(n);
            Data.Colors.Add(color);
            Data.Uv.Add(uv);
            Data.Uv2.Add(uv2);
        }
    }

    public void Quad(Vector3 a, Vector3 b, Vector3 c, Vector3 d, Vector3 outward, Color color, Surface surface = Surface.Matte)
    {
        Tri(a, b, c, outward, color, surface);
        Tri(a, c, d, outward, color, surface);
    }

    public void Paint(Vector3 size, Vector3 at, float shade = 1) => Box(size, at, new Color(shade, shade, shade), Surface.Paint);

    public void Box(Vector3 size, Vector3 at, Color color, Surface surface = Surface.Matte) => Oriented(at, size, Basis.Identity, color, surface);

    public void Oriented(Vector3 at, Vector3 size, Basis basis, Color color, Surface surface = Surface.Matte)
    {
        var x = basis.X * (size.X / 2);
        var y = basis.Y * (size.Y / 2);
        var z = basis.Z * (size.Z / 2);
        Face(x, y, z);
        Face(-x, y, z);
        Face(y, x, z);
        Face(-y, x, z);
        Face(z, x, y);
        Face(-z, x, y);
        void Face(Vector3 n, Vector3 u, Vector3 v) =>
            Quad(at + n - u - v, at + n + u - v, at + n + u + v, at + n - u + v, n, color, surface);
    }

    /// <summary>A square bar from one point to another.</summary>
    public void Beam(Vector3 from, Vector3 to, float thickness, Color color, Surface surface = Surface.Matte)
    {
        var along = to - from;
        var length = along.Length();
        if (length < 1e-4f) return;
        var z = along / length;
        var x = (MathF.Abs(z.Y) > 0.99f ? Vector3.Right : Vector3.Up.Cross(z)).Normalized();
        Oriented((from + to) / 2, new Vector3(thickness, thickness, length), new Basis(x, z.Cross(x), z), color, surface);
    }

    /// <summary>A prism around an axis (0 = X, 1 = Y, 2 = Z), optionally tapered.</summary>
    public void Cylinder(Vector3 at, int axis, float radius, float length, int sides, Color color, Surface surface = Surface.Matte, float endRadius = -1)
    {
        if (endRadius < 0) endRadius = radius;
        var (u, v, w) = axis switch { 0 => (Vector3.Up, Vector3.Back, Vector3.Right), 1 => (Vector3.Back, Vector3.Right, Vector3.Up), _ => (Vector3.Right, Vector3.Up, Vector3.Back) };
        var h = w * (length / 2);
        for (var i = 0; i < sides; i++)
        {
            var a0 = MathF.Tau * i / sides;
            var a1 = MathF.Tau * (i + 1) / sides;
            var p0 = u * MathF.Cos(a0) + v * MathF.Sin(a0);
            var p1 = u * MathF.Cos(a1) + v * MathF.Sin(a1);
            Quad(at - h + p0 * radius, at - h + p1 * radius, at + h + p1 * endRadius, at + h + p0 * endRadius, p0 + p1, color, surface);
            Tri(at - h, at - h + p0 * radius, at - h + p1 * radius, -w, color, surface);
            Tri(at + h, at + h + p0 * endRadius, at + h + p1 * endRadius, w, color, surface);
        }
    }

    /// <summary>Joins sections into a closed skin. <paramref name="skin"/> colours one strip: (section, edge).</summary>
    public void Loft(Ring[] rings, Func<int, int, (Color, Surface)> skin, bool capStart = true, bool capEnd = true, bool inward = false, int skipEdge = -1)
    {
        for (var r = 0; r + 1 < rings.Length; r++)
        {
            var (a, b) = (rings[r], rings[r + 1]);
            var centre = (Centre(a) + Centre(b)) / 2;
            var count = a.Points.Length;
            for (var e = 0; e < count; e++)
            {
                if (e == skipEdge) continue;
                var f = (e + 1) % count;
                Vector3 p = At(a, e), q = At(a, f), s = At(b, f), t = At(b, e);
                var outward = (p + q + s + t) / 4 - centre;
                outward.Z = 0;
                if (outward.LengthSquared() < 1e-8f) outward = Vector3.Up;
                var (color, surface) = skin(r, e);
                Quad(p, q, s, t, inward ? -outward : outward, color, surface);
            }
        }
        if (capStart) Cap(rings[0], -Vector3.Back, skin(0, -1));
        if (capEnd) Cap(rings[^1], Vector3.Back, skin(rings.Length - 2, -2));

        static Vector3 At(Ring ring, int i) => new(ring.Points[i].X, ring.Points[i].Y, ring.Z);
        static Vector3 Centre(Ring ring)
        {
            var sum = Vector2.Zero;
            foreach (var p in ring.Points) sum += p;
            sum /= ring.Points.Length;
            return new Vector3(sum.X, sum.Y, ring.Z);
        }
        void Cap(Ring ring, Vector3 outward, (Color Color, Surface Surface) look)
        {
            for (var i = 1; i + 1 < ring.Points.Length; i++) Tri(At(ring, 0), At(ring, i), At(ring, i + 1), outward, look.Color, look.Surface);
        }
    }

    /// <summary>A tyre with a hub that visibly turns. Far meshes get a static block.</summary>
    public void Wheel(float x, float y, float z, float radius, float width, bool steered = false, bool thin = false)
    {
        var tyre = Hex(0x1b1b1c);
        var rim = Hex(0x9ea2a6);
        var centre = new Vector3(x, y, z);
        if (far)
        {
            Box(new Vector3(width, radius * 1.8f, radius * 1.8f), centre, tyre);
            return;
        }
        Spin(steered ? Motion.SteeredWheel : Motion.Wheel, centre);
        if (thin)
        {
            // an open wheel: ring and spokes
            const int sides = 12;
            var inner = radius * 0.82f;
            for (var i = 0; i < sides; i++)
            {
                Vector3 p0 = Rim(i), p1 = Rim(i + 1);
                var side = Vector3.Right * (width / 2);
                Quad(centre + p0 * radius - side, centre + p1 * radius - side, centre + p1 * radius + side, centre + p0 * radius + side, p0 + p1, tyre);
                foreach (var s in (ReadOnlySpan<float>)[-1, 1])
                    Quad(centre + p0 * inner + side * s, centre + p1 * inner + side * s, centre + p1 * radius + side * s, centre + p0 * radius + side * s, Vector3.Right * s, tyre);
            }
            for (var i = 0; i < 3; i++)
                Oriented(centre, new Vector3(width * 0.3f, inner * 2, 0.012f), new Basis(Vector3.Right, MathF.PI * i / 3), rim, Surface.Chrome);
            static Vector3 Rim(int i) => new(0, MathF.Cos(MathF.Tau * i / sides), MathF.Sin(MathF.Tau * i / sides));
        }
        else
        {
            Cylinder(centre, 0, radius, width, 10, tyre);
            Cylinder(centre, 0, radius * 0.62f, width + 0.02f, 8, rim, Surface.Chrome);
            for (var i = 0; i < 2; i++)
                Oriented(centre, new Vector3(width + 0.035f, radius * 1.1f, radius * 0.14f), new Basis(Vector3.Right, MathF.PI * i / 2), Hex(0x4a4d50));
        }
        Still();
    }
}

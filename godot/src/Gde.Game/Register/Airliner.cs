using Godot;
using B = Gde.Game.City.FaunaMeshes.Builder;

namespace Gde.Game;

/// <summary>
/// The passenger plane of the invented Tureluur Air: a twin jet, built once for the films and later to be flown from
/// Eelde. Metres; the origin lies on the ground under the fuselage just ahead of the main wheels, +Z is the nose and
/// +X the left wing. The gear is its own node ("Onderstel") so that it can be taken in. The cabin is a section of
/// the inside, a set of its own with its floor at y = 0.
/// </summary>
internal static class Airliner
{
    /// <summary>The sill of the front left door.</summary>
    public static readonly Vector3 Door = new(1.45f, 1.9f, 8.45f);

    public const float Length = 28.6f, Span = 24.7f;

    private static readonly Color White = new("eceae4"), Belly = new("c3c7ce"), Teal = new("1f4e6b"), Orange = new("d9522c"),
        Glass = new("141a24"), Seam = new("8d929b"), Metal = new("a9aeb6"), Dark = new("23262d"), Rubber = new("121316"),
        Wall = new("e4e2da"), Trim = new("cfccc3"), Cover = new("f1ead8"), Cloth = new("2f5570"), Carpet = new("3d4250");

    private static ArrayMesh? _body, _gear, _lamps, _cabin, _glow, _stairs;
    private static StandardMaterial3D? _shine;

    // the lamps give their own light
    private static StandardMaterial3D Shine => _shine ??= new StandardMaterial3D
    {
        VertexColorUseAsAlbedo = true, VertexColorIsSrgb = true, ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded, CullMode = BaseMaterial3D.CullModeEnum.Disabled,
    };

    public static Node3D Plane(bool gearDown)
    {
        var plane = new Node3D();
        plane.AddChild(new MeshInstance3D { Mesh = _body ??= Body().Mesh(ModelRegister.Material) });
        if (gearDown) plane.AddChild(new MeshInstance3D { Name = "Onderstel", Mesh = _gear ??= Gear().Mesh(ModelRegister.Material) });
        plane.AddChild(new MeshInstance3D { Mesh = _lamps ??= Lamps().Mesh(Shine) });
        // shown by whoever draws a parked plane
        plane.AddChild(new MeshInstance3D { Name = "Trap", Mesh = _stairs ??= Steps().Mesh(ModelRegister.Material), Visible = false });
        // the name along both sides, leaning with the skin
        foreach (var side in new[] { -1f, 1f })
        {
            const float Angle = 52;
            var at = Skin(3.6f, side * Angle, 1.02f);
            var name = Words("TURELUUR AIR", Teal, 0.0105f);
            name.Position = at;
            name.Basis = new Basis(Vector3.Back, side * Mathf.DegToRad(90 - Angle)) * new Basis(Vector3.Up, side * Mathf.Pi / 2);
            plane.AddChild(name);
        }
        return plane;
    }

    /// <summary>How far the leaf of the front door moves to stand open: out, and forward along the skin.</summary>
    public static readonly Vector3 HatchOpen = new(0.5f, 0, 1.15f);

    /// <summary>The front door in use: the doorway, and the leaf ("Blad") that the caller moves.</summary>
    public static Node3D Hatch()
    {
        var hatch = new Node3D();
        var hole = new B();
        Sheet(hole, (7.9f, 58), (9.0f, 58), (9.0f, 128), (7.9f, 128), Dark, 1.016f);
        var leaf = new B();
        Sheet(leaf, (7.9f, 58), (9.0f, 58), (9.0f, 112), (7.9f, 112), White, 1.022f);
        Sheet(leaf, (7.9f, 112), (9.0f, 112), (9.0f, 118), (7.9f, 118), Teal, 1.022f);
        Sheet(leaf, (7.9f, 118), (9.0f, 118), (9.0f, 128), (7.9f, 128), White, 1.022f);
        Window(leaf, 8.45f, 72, 0.1f, 4.5f);
        hatch.AddChild(new MeshInstance3D { Mesh = hole.Mesh(ModelRegister.Material) });
        hatch.AddChild(new MeshInstance3D { Name = "Blad", Mesh = leaf.Mesh(ModelRegister.Material) });
        return hatch;
    }

    // the stairs at the front left door, as they stand while the plane is parked: the foot where one walks up
    private static B Steps()
    {
        var b = new B();
        const int Treads = 9;
        const float Foot = 4.05f, Top = 1.55f;
        for (var i = 0; i < Treads; i++)
        {
            var f = (i + 0.5f) / Treads;
            b.Box(new(Mathf.Lerp(Foot, Top, f), Door.Y * (i + 1f) / Treads - 0.04f, Door.Z), new Vector3((Foot - Top) / Treads + 0.04f, 0.08f, 0.95f), Metal);
        }
        var slope = MathF.Atan2(Door.Y, Foot - Top);
        var length = new Vector2(Foot - Top, Door.Y).Length();
        foreach (var side in new[] { -0.52f, 0.52f })
        {
            var turn = new Basis(Vector3.Back, -slope);
            var middle = new Vector3((Foot + Top) / 2, Door.Y / 2, Door.Z + side);
            b.Box(middle, new Vector3(length, 0.14f, 0.06f), Seam, turn: turn);
            b.Box(middle + new Vector3(0, 0.95f, 0), new Vector3(length, 0.06f, 0.06f), Orange, turn: turn);
            foreach (var f in new[] { 0.05f, 0.5f, 0.95f })
                b.Box(new(Mathf.Lerp(Foot, Top, f), Door.Y * f + 0.48f, Door.Z + side), new Vector3(0.05f, 0.96f, 0.05f), Seam);
            Wheel(b, new(2.0f, 0.22f, Door.Z + side), 0.22f, 0.12f);
        }
        b.Box(new(2.0f, 0.7f, Door.Z), new Vector3(0.12f, 0.95f, 0.9f), Seam);
        return b;
    }

    public static Node3D Cabin()
    {
        var cabin = new Node3D();
        cabin.AddChild(new MeshInstance3D { Mesh = _cabin ??= Inside().Mesh(ModelRegister.Material) });
        cabin.AddChild(new MeshInstance3D { Mesh = _glow ??= Glow().Mesh(Shine) });
        foreach (var end in new[] { -1f, 1f })
        {
            var exit = Words("UITGANG", new Color("e8f5e0"), 0.0016f);
            exit.Position = new Vector3(0, 2.02f, end * 3.44f);
            exit.Shaded = false;
            exit.OutlineModulate = new Color("1f6b3a");
            exit.OutlineSize = 48;
            if (end > 0) exit.RotationDegrees = new Vector3(0, 180, 0);
            cabin.AddChild(exit);
        }
        return cabin;
    }

    private static Label3D Words(string text, Color color, float pixel) => new()
    {
        Text = text, Modulate = color, PixelSize = pixel, FontSize = 64, OutlineSize = 0, Shaded = true, DoubleSided = false,
    };

    // ---- the skin of the fuselage: rings along z, angles in degrees from the top, positive to the left

    private static readonly (float Z, float R, float Y)[] Rings =
    [
        (-15.5f, 0.12f, 3.42f), (-15.0f, 0.3f, 3.38f), (-13.5f, 0.64f, 3.22f), (-11.5f, 1.02f, 2.98f), (-9.5f, 1.32f, 2.72f), (-7.5f, 1.45f, 2.6f),
        (8.8f, 1.45f, 2.6f), (10.0f, 1.37f, 2.57f), (11.2f, 1.13f, 2.48f), (12.1f, 0.84f, 2.4f), (12.7f, 0.5f, 2.36f), (13.05f, 0.06f, 2.34f),
    ];

    private static Vector3 Skin(float z, float angle, float off = 1)
    {
        var i = 1;
        while (i < Rings.Length - 1 && Rings[i].Z < z) i++;
        var (a, b) = (Rings[i - 1], Rings[i]);
        var t = Math.Clamp((z - a.Z) / (b.Z - a.Z), 0, 1);
        var (r, y) = (Mathf.Lerp(a.R, b.R, t) * off, Mathf.Lerp(a.Y, b.Y, t));
        var turn = Mathf.DegToRad(angle);
        return new Vector3(r * MathF.Sin(turn), y + r * MathF.Cos(turn), z);
    }

    private static void Quad(B b, Vector3 a, Vector3 c, Vector3 d, Vector3 e, Vector3 inside, Color color) =>
        b.Face(a, c, d, inside, color).Face(a, d, e, inside, color);

    // a piece of paint on the skin, between four (z, angle) corners
    private static void Sheet(B b, (float Z, float A) p, (float Z, float A) q, (float Z, float A) r, (float Z, float A) s, Color color, float off = 1.008f, int steps = 4)
    {
        Vector3 At(float u, float v)
        {
            var (z, a) = (Mathf.Lerp(Mathf.Lerp(p.Z, q.Z, u), Mathf.Lerp(s.Z, r.Z, u), v), Mathf.Lerp(Mathf.Lerp(p.A, q.A, u), Mathf.Lerp(s.A, r.A, u), v));
            return Skin(z, a, off);
        }
        for (var i = 0; i < steps; i++)
        for (var j = 0; j < steps; j++)
        {
            float u = (float)i / steps, v = (float)j / steps, du = 1f / steps;
            var inside = new Vector3(0, 2.6f, Mathf.Lerp(p.Z, r.Z, 0.5f));
            Quad(b, At(u, v), At(u + du, v), At(u + du, v + du), At(u, v + du), inside, color);
        }
    }

    private static void Outline(B b, float z0, float z1, float a0, float a1)
    {
        const float W = 0.05f, A = 2.2f;
        Sheet(b, (z0, a0), (z1, a0), (z1, a0 + A), (z0, a0 + A), Seam);
        Sheet(b, (z0, a1 - A), (z1, a1 - A), (z1, a1), (z0, a1), Seam);
        Sheet(b, (z0, a0), (z0 + W, a0), (z0 + W, a1), (z0, a1), Seam);
        Sheet(b, (z1 - W, a0), (z1, a0), (z1, a1), (z1 - W, a1), Seam);
    }

    private static void Window(B b, float z, float angle, float halfZ, float halfA)
    {
        var centre = Skin(z, angle, 1.012f);
        const int Sides = 10;
        for (var k = 0; k < Sides; k++)
        {
            float t = k * MathF.Tau / Sides, u = (k + 1) * MathF.Tau / Sides;
            b.Face(centre, Skin(z + halfZ * MathF.Cos(t), angle + halfA * MathF.Sin(t), 1.012f), Skin(z + halfZ * MathF.Cos(u), angle + halfA * MathF.Sin(u), 1.012f), new Vector3(0, 2.6f, z), Glass);
        }
    }

    // a flat wing: leading and trailing edge at the root and at the tip, with a thickness at each
    private static void Slab(B b, Vector3 rootLead, Vector3 tipLead, Vector3 tipTrail, Vector3 rootTrail, float thickRoot, float thickTip, Vector3 up, Color color, Color? edge = null)
    {
        Vector3 r = up * thickRoot / 2, t = up * thickTip / 2;
        var inside = (rootLead + tipLead + tipTrail + rootTrail) / 4;
        Quad(b, rootLead + r, tipLead + t, tipTrail + t, rootTrail + r, inside, color);
        Quad(b, rootLead - r, tipLead - t, tipTrail - t, rootTrail - r, inside, color);
        Quad(b, rootLead + r, tipLead + t, tipLead - t, rootLead - r, inside, edge ?? color);
        Quad(b, rootTrail + r, tipTrail + t, tipTrail - t, rootTrail - r, inside, color);
        Quad(b, tipLead + t, tipTrail + t, tipTrail - t, tipLead - t, inside, color);
        Quad(b, rootLead + r, rootTrail + r, rootTrail - r, rootLead - r, inside, color);
    }

    // a tube along z through rings (z, radius, colour of the band that runs to it)
    private static void Tube(B b, Vector3 axis, ReadOnlySpan<(float Z, float R, Color Color)> rings, int sides = 16)
    {
        for (var i = 1; i < rings.Length; i++)
        for (var k = 0; k < sides; k++)
        {
            var (from, to) = (rings[i - 1], rings[i]);
            Vector3 P(float z, float r, int n) => axis + new Vector3(r * MathF.Sin(n * MathF.Tau / sides), r * MathF.Cos(n * MathF.Tau / sides), z);
            Quad(b, P(from.Z, from.R, k), P(to.Z, to.R, k), P(to.Z, to.R, k + 1), P(from.Z, from.R, k + 1), axis + new Vector3(0, 0, (from.Z + to.Z) / 2), to.Color);
        }
    }

    private static B Body()
    {
        var b = new B();
        // the fuselage: white, a blue band with the red legs of the bird under it, a grey belly
        ReadOnlySpan<(float To, Color Color)> bands = [(30, White), (55, White), (80, White), (96, White), (112, Teal), (118, Orange), (142, White), (162, Belly), (180, Belly)];
        for (var i = 1; i < Rings.Length; i++)
        {
            var from = 0f;
            foreach (var (to, color) in bands)
            {
                foreach (var side in new[] { -1f, 1f })
                {
                    var mid = (from + to) / 2;
                    var inside = new Vector3(0, Rings[i].Y, (Rings[i - 1].Z + Rings[i].Z) / 2);
                    Vector3 P(int ring, float a) => Skin(Rings[ring].Z, a * side);
                    Quad(b, P(i - 1, from), P(i, from), P(i, mid), P(i - 1, mid), inside, color);
                    Quad(b, P(i - 1, mid), P(i, mid), P(i, to), P(i - 1, to), inside, color);
                }
                from = to;
            }
        }
        foreach (var side in new[] { -1f, 1f })
        {
            // the windows of the cockpit
            Sheet(b, (12.0f, side * 3), (11.85f, side * 30), (11.05f, side * 34), (11.2f, side * 3), Glass, 1.014f);
            Sheet(b, (11.82f, side * 33), (11.45f, side * 60), (10.75f, side * 57), (11.02f, side * 37), Glass, 1.014f);
            for (var z = -6.9f; z <= 7.4f; z += 0.62f) Window(b, z, side * 73, 0.15f, 7.5f);
            // the doors at the front and the back, and the hatches over the wing
            Outline(b, 7.9f, 9.0f, side > 0 ? 58 : -128, side > 0 ? 128 : -58);
            Window(b, 8.45f, side * 72, 0.1f, 4.5f);
            Outline(b, -8.9f, -8.0f, side > 0 ? 58 : -122, side > 0 ? 122 : -58);
            Outline(b, -1.55f, -0.98f, side > 0 ? 60 : -93, side > 0 ? 93 : -60);

            // the wing with its flaps and the winglet in the livery
            Vector3 X(float x, float y, float z) => new(side * x, y, z);
            Slab(b, X(1.1f, 1.95f, 1.6f), X(12f, 2.55f, -2.3f), X(12f, 2.55f, -3.5f), X(1.1f, 1.95f, -2.7f), 0.34f, 0.1f, Vector3.Up, Belly, Metal);
            Quad(b, X(1.6f, 2.13f, -2.05f), X(11.2f, 2.57f, -3.15f), X(11.2f, 2.565f, -3.22f), X(1.6f, 2.12f, -2.13f), X(5, 0, -2), Seam);
            Slab(b, X(12f, 2.55f, -2.35f), X(12.35f, 3.75f, -3.3f), X(12.35f, 3.75f, -3.85f), X(12f, 2.55f, -3.5f), 0.1f, 0.06f, Vector3.Right, Teal);
            Slab(b, X(12.3f, 3.6f, -3.2f), X(12.35f, 3.78f, -3.33f), X(12.35f, 3.78f, -3.85f), X(12.3f, 3.6f, -3.8f), 0.12f, 0.08f, Vector3.Right, Orange);
            // the fairings of the flap tracks
            foreach (var x in new[] { 3.2f, 6.8f, 9.0f }) b.Lump(X(x, 1.88f + x * 0.04f, -2.45f - x * 0.07f), new Vector3(0.22f, 0.22f, 1.5f), White);

            // the engine: a lip, the fan with its blades and spinner deep in it, the nozzle and the pylon
            var axis = new Vector3(side * 4.6f, 1.22f, 0);
            Tube(b, axis, [(1.72f, 0.56f, Dark), (2.05f, 0.62f, Metal), (2.12f, 0.69f, Metal), (1.95f, 0.76f, Metal), (1.3f, 0.8f, White), (0.6f, 0.8f, White), (0.35f, 0.8f, Orange), (0.1f, 0.78f, Teal), (-0.6f, 0.6f, Teal), (-0.62f, 0.42f, Dark), (-1.05f, 0.38f, Metal), (-1.5f, 0.06f, Dark)]);
            Tube(b, axis, [(1.7f, 0.001f, Dark), (1.71f, 0.57f, Dark)]);
            for (var k = 0; k < 14; k++)
            {
                var t = k * MathF.Tau / 14;
                Vector3 P(float r, float turn, float z) => axis + new Vector3(r * MathF.Sin(t + turn), r * MathF.Cos(t + turn), z);
                Quad(b, P(0.16f, 0, 1.78f), P(0.55f, -0.04f, 1.76f), P(0.55f, 0.24f, 1.84f), P(0.16f, 0.3f, 1.82f), axis, Seam);
            }
            Tube(b, axis, [(1.74f, 0.19f, Dark), (1.9f, 0.16f, Metal), (2.06f, 0.09f, White), (2.16f, 0.005f, White)], 10);
            b.Box(X(4.6f, 1.96f, 0.1f), new Vector3(0.16f, 0.34f, 1.7f), Belly);

            // the tail plane
            Slab(b, X(0.6f, 3.05f, -12.0f), X(5.2f, 3.35f, -14.3f), X(5.2f, 3.35f, -15.2f), X(0.4f, 3.05f, -14.2f), 0.2f, 0.07f, Vector3.Up, Belly, Metal);
        }

        // the fin, with the redshank on both sides: white body, red beak and legs
        Slab(b, new(0, 3.7f, -10.0f), new(0, 7.4f, -13.9f), new(0, 7.4f, -15.3f), new(0, 3.5f, -14.6f), 0.24f, 0.1f, Vector3.Right, Teal, Metal);
        foreach (var side in new[] { -0.135f, 0.135f })
        {
            Vector3 P(float z, float y) => new(side, y, z);
            var inside = new Vector3(0, 5.5f, -13.8f);
            void Fan(Color color, params (float Z, float Y)[] points)
            {
                for (var i = 2; i < points.Length; i++) b.Face(P(points[0].Z, points[0].Y), P(points[i - 1].Z, points[i - 1].Y), P(points[i].Z, points[i].Y), inside, color);
            }
            Fan(White, (-13.45f, 5.5f), (-13.7f, 5.85f), (-14.25f, 5.78f), (-14.8f, 5.35f), (-14.15f, 5.25f), (-13.65f, 5.22f));
            Fan(White, (-13.5f, 5.55f), (-13.3f, 6.05f), (-13.55f, 6.12f), (-13.8f, 5.75f));
            Fan(White, (-13.25f, 6.0f), (-13.3f, 6.22f), (-13.55f, 6.24f), (-13.6f, 6.0f));
            Fan(Orange, (-13.29f, 6.14f), (-13.27f, 6.07f), (-12.75f, 5.92f));
            foreach (var z in new[] { -13.8f, -14.15f })
            {
                Fan(Orange, (z, 5.28f), (z - 0.08f, 5.28f), (z + 0.1f, 4.6f), (z + 0.17f, 4.6f));
                Fan(Orange, (z + 0.17f, 4.67f), (z + 0.4f, 4.6f), (z + 0.1f, 4.6f));
            }
        }
        // aerials on the back and the belly
        b.Box(new(0, 4.16f, 2.0f), new Vector3(0.04f, 0.28f, 0.34f), White, turn: new Basis(Vector3.Right, -0.4f));
        b.Box(new(0, 1.06f, 4.0f), new Vector3(0.04f, 0.24f, 0.3f), White);
        return b;
    }

    // a wheel on its axle along x
    private static void Wheel(B b, Vector3 at, float radius, float width)
    {
        const int Sides = 14;
        for (var k = 0; k < Sides; k++)
        {
            float t = k * MathF.Tau / Sides, u = (k + 1) * MathF.Tau / Sides;
            Vector3 P(float a, float x, float r) => at + new Vector3(x, r * MathF.Cos(a), r * MathF.Sin(a));
            Quad(b, P(t, -width / 2, radius), P(u, -width / 2, radius), P(u, width / 2, radius), P(t, width / 2, radius), at, Rubber);
            foreach (var side in new[] { -1f, 1f })
            {
                var x = side * width / 2;
                var inside = at;
                Quad(b, P(t, x, radius), P(u, x, radius), P(u, x * 1.12f, radius * 0.55f), P(t, x * 1.12f, radius * 0.55f), inside, Rubber);
                b.Face(at + new Vector3(x * 1.2f, 0, 0), P(t, x * 1.12f, radius * 0.55f), P(u, x * 1.12f, radius * 0.55f), inside, k % 7 == 0 ? Dark : Metal);
            }
        }
    }

    private static B Gear()
    {
        var b = new B();
        b.Box(new(0, 0.82f, 9.0f), new Vector3(0.14f, 0.95f, 0.14f), Metal);
        b.Box(new(0, 0.9f, 8.72f), new Vector3(0.07f, 0.8f, 0.07f), Seam, turn: new Basis(Vector3.Right, 0.6f));
        b.Box(new(0, 0.36f, 9.0f), new Vector3(0.36f, 0.09f, 0.09f), Seam);
        foreach (var side in new[] { -1f, 1f })
        {
            Wheel(b, new(side * 0.22f, 0.36f, 9.0f), 0.36f, 0.18f);
            b.Box(new(side * 0.36f, 1.0f, 9.0f), new Vector3(0.04f, 0.45f, 0.8f), White);
            b.Box(new(side * 2.3f, 1.3f, -1.2f), new Vector3(0.2f, 1.45f, 0.2f), Metal);
            b.Box(new(side * 1.95f, 1.35f, -1.2f), new Vector3(0.09f, 1.0f, 0.09f), Seam, turn: new Basis(Vector3.Back, side * 0.75f));
            b.Box(new(side * 2.3f, 0.52f, -1.2f), new Vector3(0.66f, 0.12f, 0.12f), Seam);
            foreach (var off in new[] { -0.3f, 0.3f }) Wheel(b, new(side * 2.3f + off, 0.52f, -1.2f), 0.52f, 0.26f);
            b.Box(new(side * 2.76f, 1.5f, -1.2f), new Vector3(0.05f, 0.75f, 0.7f), Belly);
        }
        return b;
    }

    private static B Lamps()
    {
        var b = new B();
        void Lamp(Vector3 at, float size, Color color) => b.Lump(at, Vector3.One * size, color);
        Lamp(new(12.02f, 2.57f, -2.3f), 0.22f, new("ff3524"));
        Lamp(new(-12.02f, 2.57f, -2.3f), 0.22f, new("2cff66"));
        Lamp(new(0, 3.42f, -15.55f), 0.18f, new("ffffff"));
        Lamp(new(0, 4.06f, -1.0f), 0.2f, new("ff3524"));
        Lamp(new(0, 1.14f, 0.4f), 0.2f, new("ff3524"));
        foreach (var side in new[] { -1f, 1f }) Lamp(new(side * 1.5f, 2.0f, 1.45f), 0.14f, new("fff2c4"));
        return b;
    }

    // ---- the cabin: seven rows between z = -3.5 and 3.5, the windows at z = -2.68 + 0.9 k

    private const float Half = 3.5f, Sill = 0.92f, Head = 1.5f, Mid = 1.21f;

    private static readonly (float Y, float X)[] Side = [(0, 1.16f), (0.55f, 1.27f), (Sill, 1.31f), (Mid, 1.32f), (Head, 1.28f), (1.85f, 1.16f), (2.1f, 0.9f), (2.22f, 0.5f), (2.26f, 0)];

    private static float Out(float y)
    {
        var i = 1;
        while (i < Side.Length - 1 && Side[i].Y < y) i++;
        var (a, c) = (Side[i - 1], Side[i]);
        return Mathf.Lerp(a.X, c.X, Math.Clamp((y - a.Y) / (c.Y - a.Y), 0, 1));
    }

    // a strip along the cabin between two points of its cross section, on one side
    private static void Along(B b, float side, (float X, float Y) p, (float X, float Y) q, float z0, float z1, Color color) =>
        Quad(b, new(side * p.X, p.Y, z0), new(side * p.X, p.Y, z1), new(side * q.X, q.Y, z1), new(side * q.X, q.Y, z0), new(side * 3, (p.Y + q.Y) / 2 + 1, 0), color);

    private static void PaneWall(B b, float side, float z)
    {
        const float Wide = 0.45f, Rz = 0.17f, Ry = 0.235f, Tall = Mid - Sill;
        var corner = MathF.Atan2(Tall, Wide);
        var angles = Enumerable.Range(0, 24).Select(k => k * MathF.Tau / 24).Concat([corner, MathF.PI - corner, MathF.PI + corner, MathF.Tau - corner]).Order().ToArray();
        Vector3 At(float dz, float y, float inward = 0) => new(side * (Out(y) - inward), y, z + dz);
        Vector3 Oval(float t, float grow, float inward) => At(MathF.Cos(t) * Rz * grow, Mid + MathF.Sin(t) * Ry * grow, inward);
        Vector3 Edge(float t)
        {
            var (c, s) = (MathF.Cos(t), MathF.Sin(t));
            var reach = Math.Min(Wide / Math.Max(Math.Abs(c), 1e-4f), Tall / Math.Max(Math.Abs(s), 1e-4f));
            return At(c * reach, Mid + s * reach);
        }
        for (var k = 0; k < angles.Length; k++)
        {
            var (t, u) = (angles[k], angles[(k + 1) % angles.Length]);
            var behind = new Vector3(side * 3, Mid, z);
            Quad(b, Oval(t, 1, 0), Edge(t), Edge(u), Oval(u, 1, 0), behind, Wall);
            // the frame stands a little proud of the wall, and the pane sits back in it
            Quad(b, Oval(t, 1, 0.022f), Oval(t, 1.24f, 0.012f), Oval(u, 1.24f, 0.012f), Oval(u, 1, 0.022f), behind, Trim);
            Quad(b, Oval(t, 0.93f, -0.03f), Oval(t, 1, 0.022f), Oval(u, 1, 0.022f), Oval(u, 0.93f, -0.03f), behind, Seam);
        }
    }

    private static void Chair(B b, float x, float z)
    {
        var lean = new Basis(Vector3.Right, -0.13f);
        Vector3 Back(float dx, float up, float off) => new Vector3(x + dx, 0.45f, z - 0.26f) + lean * new Vector3(0, up, off);
        b.Box(new(x, 0.41f, z), new Vector3(0.6f, 0.13f, 0.5f), Cloth);
        b.Box(new(x, 0.41f, z + 0.25f), new Vector3(0.6f, 0.09f, 0.05f), Teal);
        foreach (var leg in new[] { -0.22f, 0.22f }) b.Box(new(x + leg, 0.18f, z - 0.05f), new Vector3(0.05f, 0.36f, 0.34f), Seam);
        b.Box(Back(0, 0.34f, 0), new Vector3(0.58f, 0.68f, 0.11f), Cloth, turn: lean);
        // the headrest with its cloth, rounded at the top
        b.Lump(Back(0, 0.74f, 0), new Vector3(0.5f, 0.3f, 0.19f), Cloth);
        b.Box(Back(0, 0.72f, 0.075f), new Vector3(0.3f, 0.16f, 0.04f), Cover, turn: lean);
        b.Box(Back(0, 0.72f, -0.075f), new Vector3(0.3f, 0.16f, 0.04f), Cover, turn: lean);
        // for the one behind: the folded table, its catch and the pocket
        b.Box(Back(0, 0.44f, -0.075f), new Vector3(0.42f, 0.27f, 0.03f), Trim, turn: lean);
        b.Box(Back(0, 0.6f, -0.095f), new Vector3(0.05f, 0.05f, 0.02f), Orange, turn: lean);
        b.Box(Back(0, 0.13f, -0.075f), new Vector3(0.46f, 0.2f, 0.03f), Dark, turn: lean);
        foreach (var arm in new[] { -0.32f, 0.32f })
        {
            b.Box(new(x + arm, 0.63f, z - 0.04f), new Vector3(0.07f, 0.06f, 0.42f), Seam);
            b.Box(new(x + arm, 0.53f, z - 0.2f), new Vector3(0.05f, 0.18f, 0.07f), Seam);
        }
    }

    private static B Inside()
    {
        var b = new B();
        b.Box(new(0, -0.04f, 0), new Vector3(2.34f, 0.08f, Half * 2), Carpet);
        b.Box(new(0, 0.004f, 0), new Vector3(0.6f, 0.008f, Half * 2), Teal);
        for (var z = -3.3f; z < Half; z += 0.45f) b.Box(new(0, 0.012f, z), new Vector3(0.1f, 0.006f, 0.1f), Orange, turn: new Basis(Vector3.Up, Mathf.Pi / 4));
        const float First = -2.68f;
        foreach (var side in new[] { -1f, 1f })
        {
            for (var i = 1; i < Side.Length; i++)
            {
                if (Side[i].Y is > Sill and <= Head) continue; // the band of the windows
                Along(b, side, (Side[i - 1].X, Side[i - 1].Y), (Side[i].X, Side[i].Y), -Half, Half, Wall);
            }
            for (var k = 0; k < 7; k++) PaneWall(b, side, First + k * 0.9f);
            foreach (var (z0, z1) in new[] { (-Half, First - 0.45f), (First + 5.85f, Half) })
            {
                Along(b, side, (Out(Sill), Sill), (Out(Mid), Mid), z0, z1, Wall);
                Along(b, side, (Out(Mid), Mid), (Out(Head), Head), z0, z1, Wall);
            }
            // a line in the livery under the windows
            Along(b, side, (Out(0.82f) - 0.006f, 0.82f), (Out(0.87f) - 0.006f, 0.87f), -Half, Half, Teal);

            // the bins overhead, rounded, with their lids and catches
            (float X, float Y)[] bin = [(1.24f, 1.63f), (0.86f, 1.66f), (0.74f, 1.72f), (0.72f, 1.83f), (0.8f, 1.97f), (1.0f, 2.04f)];
            for (var i = 1; i < bin.Length; i++) Along(b, side, bin[i - 1], bin[i], -Half, Half, i < 3 ? Trim : Cover);
            for (var z = -2.25f; z < Half; z += 0.9f)
            {
                b.Box(new(side * 0.728f, 1.84f, z), new Vector3(0.02f, 0.25f, 0.015f), Seam);
                b.Box(new(side * 0.715f, 1.76f, z - 0.45f), new Vector3(0.02f, 0.035f, 0.14f), Metal);
                // the little panel over each row: the sign of the belt and the reading lamps
                b.Box(new(side * 1.02f, 1.63f, z - 0.3f), new Vector3(0.2f, 0.02f, 0.3f), Dark);
                b.Box(new(side * 0.98f, 1.616f, z - 0.24f), new Vector3(0.07f, 0.008f, 0.07f), Orange);
            }
            for (var z = -2.6f; z <= 2.0f; z += 0.9f)
                // nothing in front of Tammo, he is what the camera is there for
                if (!(side < 0 && z is > 0 and < 0.5f)) Chair(b, side * 0.74f, z);
        }

        // the two ends: a wall with the doorway and its curtain
        foreach (var end in new[] { -Half, Half })
        {
            var away = new Vector3(0, 1.1f, end * 2);
            foreach (var side in new[] { -1f, 1f })
                for (var i = 1; i < Side.Length; i++)
                    Quad(b, new(0, Side[i - 1].Y, end), new(side * Side[i - 1].X, Side[i - 1].Y, end), new(side * Side[i].X, Side[i].Y, end), new(0, Side[i].Y, end), away, Wall);
            var near = end - Math.Sign(end) * 0.02f;
            b.Box(new(0, 0.95f, near), new Vector3(0.72f, 1.9f, 0.02f), Dark);
            for (var x = -0.3f; x <= 0.31f; x += 0.12f) b.Box(new(x, 0.95f, near - Math.Sign(end) * 0.025f), new Vector3(0.1f, 1.86f, 0.04f), ((int)MathF.Round(x / 0.12f) & 1) == 0 ? Teal : Cloth);
            b.Box(new(0, 1.93f, near - Math.Sign(end) * 0.03f), new Vector3(0.82f, 0.05f, 0.05f), Metal);
        }

        // out of the windows, far behind: the end of the wing with its tip in the livery
        Slab(b, new(-1.6f, 0.34f, -3.6f), new(-6.2f, 0.5f, -4.25f), new(-6.2f, 0.5f, -4.75f), new(-1.6f, 0.34f, -4.95f), 0.1f, 0.05f, Vector3.Up, Belly, Metal);
        Slab(b, new(-6.2f, 0.5f, -4.25f), new(-6.4f, 1.05f, -4.65f), new(-6.4f, 1.05f, -4.95f), new(-6.2f, 0.5f, -4.75f), 0.06f, 0.04f, Vector3.Right, Teal);
        return b;
    }

    // the light strips of the ceiling and along the floor of the aisle
    private static B Glow()
    {
        var b = new B();
        foreach (var side in new[] { -1f, 1f })
        {
            b.Box(new(side * 0.55f, 2.205f, 0), new Vector3(0.06f, 0.012f, Half * 2 - 0.3f), new Color("fff0cc"));
            b.Box(new(side * 0.32f, 0.016f, 0), new Vector3(0.018f, 0.006f, Half * 2 - 0.3f), new Color("9fd8ff"));
        }
        return b;
    }
}

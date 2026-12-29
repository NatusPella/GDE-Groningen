using Gde.Core;
using Gde.Forum;
using Gde.Game.Characters;
using Gde.Game.Ui;
using Godot;

namespace Gde.Game.Forum;

/// <summary>
/// Forum Groningen on screen: the faceted shell and its square (always), the floors, escalators and fit-out (within sight),
/// and the visitors. All of it comes from <see cref="ForumPlan"/>, so what is seen is what is walked.
/// </summary>
public sealed partial class ForumView(Texts texts, Func<double, double, double> ground) : Node3D
{
    private const double InteriorFrom = 190, CrowdFrom = 110;
    private const float DetailTo = 90;

    private Node3D? _shell, _interior;
    private CharacterRenderer? _people;
    private const long Ids = 9_300_000_000;
    private bool _crowd;

    private static readonly StandardMaterial3D Flat = new()
    {
        VertexColorUseAsAlbedo = true, VertexColorIsSrgb = true,
        ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded, CullMode = BaseMaterial3D.CullModeEnum.Disabled,
    };

    private static readonly StandardMaterial3D Lit = new()
    {
        VertexColorUseAsAlbedo = true, VertexColorIsSrgb = true, Roughness = 0.9f, CullMode = BaseMaterial3D.CullModeEnum.Disabled,
    };

    private static readonly StandardMaterial3D Balustrade = new()
    {
        AlbedoColor = new Color(0.72f, 0.86f, 0.9f, 0.22f), Transparency = BaseMaterial3D.TransparencyEnum.Alpha,
        ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded, CullMode = BaseMaterial3D.CullModeEnum.Disabled,
    };

    // the same look for what lies underground: it does not go dark when the building closes
    private static readonly StandardMaterial3D Under = (StandardMaterial3D)Flat.Duplicate();

    private readonly ShaderMaterial _glazing = Shaded("forum_glass");
    private Node3D? _festoons;

    /// <summary>The hours the building is open; its windows are lit and people are inside.</summary>
    public static bool OpenAt(double hour) => hour is >= 8 and < 24;

    // what is seen through the windows is what is inside: after closing the lamps are out and nobody is there
    private void Hours(double hour)
    {
        var open = OpenAt(hour);
        _glazing.SetShaderParameter("open", open ? 1f : 0f);
        Flat.AlbedoColor = open ? Colors.White : new Color(0.16f, 0.17f, 0.22f);
        if (_festoons is not null) _festoons.Visible = hour is >= 21 or < 6;
    }

    private static ShaderMaterial Shaded(string name) => new() { Shader = GD.Load<Shader>($"res://Forum/{name}.gdshader") };

    private static Color C(uint rgb) => new((rgb << 8) | 0xff);

    private static Vector3 P(double u, double h, double v) => Mesher.P(u, h, v);

    public override void _Ready()
    {
        _shell = new Node3D();
        AddChild(_shell);
        BuildShell(_shell);
        BuildSquare(_shell);
        _shell.Rotation = new Vector3(0, (float)-ForumPlan.Angle, 0);
    }

    /// <summary>Call every frame with the focus of the view (world metres), the floating origin and the shared clock.</summary>
    public void Update(double delta, double x, double y, double originX, double originY, double clock)
    {
        var at = new Vector3((float)(ForumPlan.CentreX - originX), (float)ground(ForumPlan.CentreX, ForumPlan.CentreY), (float)(ForumPlan.CentreY - originY));
        _shell!.Position = at;
        var distance = Math.Sqrt(Math.Pow(x - ForumPlan.CentreX, 2) + Math.Pow(y - ForumPlan.CentreY, 2));
        if (distance < InteriorFrom && _interior is null)
        {
            _interior = new Node3D { Rotation = new Vector3(0, (float)-ForumPlan.Angle, 0) };
            AddChild(_interior);
            BuildInterior(_interior);
        }
        if (_interior is not null)
        {
            _interior.Position = at;
            _interior.Visible = distance < InteriorFrom + 20;
        }
        var hour = clock / 60 % 24;
        Hours(hour);
        UpdateUnder(at, distance);
        Crowd(delta, distance < CrowdFrom && OpenAt(hour), at.Y, originX, originY, clock);
    }

    // ----- visitors -----

    private void Crowd(double delta, bool near, float foot, double originX, double originY, double clock)
    {
        if (!near && !_crowd) return;
        if (_people is null) AddChild(_people = CharacterRenderer.Create());
        _crowd = near;
        _people.Begin();
        if (near)
            for (var i = 0; i < ForumCrowd.Count; i++)
            {
                var v = ForumCrowd.At(i, clock);
                var (x, y) = ForumPlan.ToWorld(v.U, v.V);
                var (tx, ty) = ForumPlan.ToWorld(v.U + v.Du, v.V + v.Dv);
                var action = v.Sitting ? CharacterAction.Sit : CharacterAction.Move;
                _people.Set(Ids + i, new WorldPos(x, y, foot + v.H + 0.02), Math.Atan2(tx - x, ty - y), v.Moving ? 1.0 : 0, 3100 + i * 977, action: action);
            }
        if (GetViewport().GetCamera3D() is { } camera) _people.Draw(1, originX, originY, camera, delta);
    }

    // ----- the shell -----

    // a point of face i: s along the edge, t up
    private static Vector3 On(int i, double s, double t, double outBy = 0)
    {
        Spot a = ForumPlan.RingAt(i, t * ForumPlan.Top), b = ForumPlan.RingAt(i + 1, t * ForumPlan.Top);
        var p = P(a.U + (b.U - a.U) * s, t * ForumPlan.Top, a.V + (b.V - a.V) * s);
        return outBy == 0 ? p : p + Out(i, s, t) * (float)outBy;
    }

    private static Vector3 Out(int i, double s, double t)
    {
        var along = On(i, Math.Min(1, s + 0.05), t) - On(i, Math.Max(0, s - 0.05), t);
        var up = On(i, s, Math.Min(1, t + 0.02)) - On(i, s, Math.Max(0, t - 0.02));
        var n = along.Cross(up).Normalized();
        var p = On(i, s, t) + n * 0.5f;
        return ForumPlan.Inside(p.X, p.Z, t * ForumPlan.Top, 0) ? -n : n;
    }

    private enum Pane { Window, Ribbon, Door, Wall }

    // S0..S1 along the foot of the opening, T0..T1 along its head: a band may end on the diagonal
    private readonly record struct Opening(int Face, double S0, double S1, double H0, double H1, Pane Kind, double Slant, double T0, double T1)
    {
        public double Left(double h) => S0 + (T0 - S0) * (h - H0) / (H1 - H0);
        public double Right(double h) => S1 + (T1 - S1) * (h - H0) / (H1 - H0);
    }

    // the openings after the photographs: stepped window ribbons on the north, the tall atrium glass, rows of small squares
    private static List<Opening> Openings()
    {
        var list = new List<Opening>();
        double Length(int i) => (On(i, 1, 0) - On(i, 0, 0)).Length();
        bool Free(int f, double s0, double s1, double h0, double h1) =>
            list.All(o => o.Face != f || s1 < Math.Min(o.S0, o.T0) - 0.01 || s0 > Math.Max(o.S1, o.T1) + 0.01 || h1 < o.H0 - 0.2 || h0 > o.H1 + 0.2);
        void Add(int f, double s0, double s1, double h0, double h1, Pane kind = Pane.Window, double slant = 0, double? t0 = null, double? t1 = null)
        {
            if (Free(f, Math.Min(s0, t0 ?? s0), Math.Max(s1, t1 ?? s1), h0, h1)) list.Add(new(f, s0, s1, h0, h1, kind, slant, t0 ?? s0, t1 ?? s1));
        }

        // doors and the glazed plinth
        foreach (var d in ForumPlan.Doors) Add(d.Edge, d.S0, d.S1, 0, 3.4, Pane.Door);
        foreach (var (f, s0, s1) in new[] { (1, 0.06, 0.94), (2, 0.04, 0.27), (2, 0.73, 0.96), (3, 0.39, 0.97), (4, 0.03, 0.97), (8, 0.04, 0.32), (8, 0.63, 0.96), (9, 0.05, 0.6), (5, 0.1, 0.6) })
            Add(f, s0, s1, 0.25, 4.3, Pane.Ribbon);
        Add(2, 0.3, 0.7, 3.8, 4.3, Pane.Ribbon);

        // the big sloping glass wall of the atrium on the south, in steps
        Add(3, 0.5, 0.99, 5.2, 13.6, Pane.Ribbon, 0.05);
        Add(3, 0.62, 0.99, 14, 22.6, Pane.Ribbon, 0.05);
        Add(3, 0.76, 0.99, 23, 29, Pane.Ribbon, 0.05);
        Add(4, 0.01, 0.5, 5.2, 13.6, Pane.Ribbon, 0.05);
        Add(4, 0.01, 0.4, 14, 22.6, Pane.Ribbon, 0.05);
        Add(4, 0.01, 0.24, 23, 31.6, Pane.Ribbon, 0.05);

        // over the north side broad bands that step down to the east, their ends and the links between them on the slant
        const Pane R = Pane.Ribbon;
        Add(7, 0.12, 1, 34.6, 38.6, R, 0.035, 0.18, 1);
        Add(8, 0, 0.62, 34.6, 38.6, R, 0.035, 0, 0.5);
        Add(8, 0.3, 0.44, 31.7, 34.3, R, 0, 0.42, 0.56);
        Add(7, 0.5, 1, 27.4, 31.4, R, 0.035, 0.56, 1);
        Add(8, 0, 0.5, 27.4, 31.4, R, 0.035);
        Add(8, 0.56, 0.98, 25.2, 29.4, R, 0.04, 0.66, 0.98);
        Add(8, 0.12, 0.72, 19.5, 24, R, 0.04, 0.06, 0.86);
        Add(8, 0.6, 0.76, 14.9, 19.2, R, 0, 0.48, 0.64);
        Add(8, 0.3, 1, 8, 14.6, R, 0.05, 0.4, 1);
        Add(9, 0, 0.3, 8, 14.6, R, 0.05, 0, 0.2);
        // the dark slot above the highest band
        Add(7, 0.3, 0.9, 40.5, 41.2);
        Add(8, 0.1, 0.55, 40.5, 41.2);

        // the west end: rows of broad windows
        foreach (var h in new[] { 6.4, 10.8, 24.4, 28.8, 37.8 })
        {
            Add(0, 0.14, 0.38, h, h + 1.3);
            Add(0, 0.46, 0.7, h, h + 1.3);
            if (h > 20) Add(0, 0.77, 0.88, h, h + 1.3);
        }
        // the band of small windows under the roof, and squares scattered over the stone
        var random = new Random(45);
        for (var f = 0; f < ForumPlan.Faces; f++)
        {
            var len = Length(f);
            for (var x = 1.2; x < len - 2.2; x += 2.6)
                if (random.NextDouble() < 0.82) Add(f, x / len, (x + 1.7) / len, 42.3, 43.4);
            for (var l = 1; l < 9; l++)
                for (var x = 1.5; x < len - 2.5; x += 3.4)
                    if (random.NextDouble() < (f is 3 or 8 ? 0.12 : 0.24))
                    {
                        var h = ForumPlan.Levels[l] + 1.2;
                        var w = random.NextDouble() < 0.3 ? 2.3 : 1.45;
                        if ((x + w) / len < 0.98) Add(f, x / len, (x + w) / len, h, h + 1.05);
                    }
        }
        return list;
    }

    private void BuildShell(Node3D into)
    {
        var stone = new Mesher(false);
        var glass = new Mesher(false);
        var trim = new Mesher(false);
        var openings = Openings();
        var frame = C(0x35393d);
        var mullion = C(0xc9ccc9);
        for (var f = 0; f < ForumPlan.Faces; f++)
        {
            var mine = openings.Where(o => o.Face == f).ToList();
            var len = (On(f, 1, 0) - On(f, 0, 0)).Length();
            // slab by slab: the panes are trapezoids and the stone fills what lies between them
            var hs = new SortedSet<double> { 0, ForumPlan.Top };
            foreach (var h in ForumPlan.Levels) hs.Add(h);
            foreach (var o in mine)
            {
                hs.Add(o.H0);
                hs.Add(o.H1);
            }
            double[] hh = [.. hs];
            for (var j = 0; j + 1 < hh.Length; j++)
            {
                double h0 = hh[j], h1 = hh[j + 1], t0 = h0 / ForumPlan.Top, t1 = h1 / ForumPlan.Top;
                void Strip(double a0, double b0, double a1, double b1, Mesher to)
                {
                    var parts = Math.Max(1, (int)Math.Ceiling(Math.Max(b0 - a0, b1 - a1) * 8));
                    for (var i = 0; i < parts; i++)
                    {
                        double p = i / (double)parts, q = (i + 1) / (double)parts;
                        double sa = a0 + (b0 - a0) * p, sb = a0 + (b0 - a0) * q, sc = a1 + (b1 - a1) * q, sd = a1 + (b1 - a1) * p;
                        var outward = Out(f, (sa + sc) / 2, (t0 + t1) / 2);
                        Vector2 Uv(double a, double h) => new((float)(a * len), (float)h);
                        to.Quad(On(f, sa, t0), On(f, sb, t0), On(f, sc, t1), On(f, sd, t1), outward, Colors.White,
                            Uv(sa, h0), Uv(sb, h0), Uv(sc, h1), Uv(sd, h1));
                    }
                }
                double last0 = 0, last1 = 0;
                foreach (var o in mine.Where(o => o.H0 <= h0 + 1e-6 && o.H1 >= h1 - 1e-6).OrderBy(o => o.S0))
                {
                    Strip(last0, o.Left(h0), last1, o.Left(h1), stone);
                    if (o.Kind != Pane.Door) Strip(o.Left(h0), o.Right(h0), o.Left(h1), o.Right(h1), glass);
                    (last0, last1) = (o.Right(h0), o.Right(h1));
                }
                Strip(last0, 1, last1, 1, stone);
            }
            // frames standing proud of the stone, mullions over the ribbons
            foreach (var o in mine)
            {
                double t0 = o.H0 / ForumPlan.Top, t1 = o.H1 / ForumPlan.Top;
                var thick = o.Kind == Pane.Window ? 0.1f : 0.14f;
                for (var k = 0; k < 4; k++)
                {
                    double a0 = o.S0 + (o.S1 - o.S0) * k / 4, a1 = o.S0 + (o.S1 - o.S0) * (k + 1) / 4;
                    double b0 = o.T0 + (o.T1 - o.T0) * k / 4, b1 = o.T0 + (o.T1 - o.T0) * (k + 1) / 4;
                    trim.Beam(On(f, b0, t1, 0.05), On(f, b1, t1, 0.05), thick, frame);
                    if (o.Kind != Pane.Door && o.H0 > 0) trim.Beam(On(f, a0, t0, 0.05), On(f, a1, t0, 0.05), thick, frame);
                }
                trim.Beam(On(f, o.S0, t0, 0.05), On(f, o.T0, t1, 0.05), thick, frame);
                trim.Beam(On(f, o.S1, t0, 0.05), On(f, o.T1, t1, 0.05), thick, frame);
                if (o.Kind == Pane.Ribbon)
                {
                    var step = 1.25 / len;
                    for (var a = o.S0 + step; a < o.S1 - step / 2; a += step)
                    {
                        var lean = Math.Min(o.Slant * (o.H1 - o.H0) / 6, o.S1 - a);
                        if (a + lean > o.T0 && a + lean < o.T1) trim.Beam(On(f, a, t0, 0.04), On(f, a + lean, t1, 0.04), 0.09f, mullion);
                    }
                    if (o.H1 - o.H0 > 5)
                        trim.Beam(On(f, (o.S0 + o.T0) / 2, (t0 + t1) / 2, 0.04), On(f, (o.S1 + o.T1) / 2, (t0 + t1) / 2, 0.04), 0.12f, mullion);
                }
                if (o.Kind == Pane.Door)
                {
                    // the canopy over an entrance and two open sliding leaves
                    var outward = Out(f, (o.S0 + o.S1) / 2, 0.05);
                    trim.Block(On(f, o.S0, t1), On(f, o.S1, t1), On(f, o.S1, t1) + outward * 1.6f, On(f, o.S0, t1) + outward * 1.6f,
                        new Vector3(0, 0.25f, 0), C(0x8f8674));
                    var wide = (o.S1 - o.S0) * 0.22;
                    foreach (var (a, b) in new[] { (o.S0, o.S0 + wide), (o.S1 - wide, o.S1) })
                        glass.Quad(On(f, a, 0, -0.15), On(f, b, 0, -0.15), On(f, b, 3.0 / ForumPlan.Top, -0.15), On(f, a, 3.0 / ForumPlan.Top, -0.15), outward, Colors.White);
                }
            }
            // the facet edge, a sharp line of darker stone
            trim.Beam(On(f, 0, 0), On(f, 0, 1), 0.16f, C(0xa89c82));
            // the glass parapet of the roof
            var rim = Out(f, 0.5, 0.98);
            var back = new Vector3(rim.X, 0, rim.Z).Normalized() * -0.25f;
            Vector3 lo0 = On(f, 0, 1) + back, lo1 = On(f, 1, 1) + back, up = new(0, 1.8f, 0);
            glass.Quad(lo0, lo1, lo1 + up, lo0 + up, rim, Colors.White);
            trim.Beam(lo0 + up, lo1 + up, 0.09f, mullion);
            trim.Beam(On(f, 0, 1), On(f, 1, 1), 0.3f, C(0xcdc2a8));
            var posts = (int)((lo1 - lo0).Length() / 2.4);
            for (var k = 0; k <= posts; k++)
            {
                var foot = lo0.Lerp(lo1, k / (float)Math.Max(1, posts));
                trim.Beam(foot, foot + up, 0.05f, mullion);
            }
        }
        // the word at the main entrance
        var (es0, es1) = (ForumPlan.Doors[0].S0, ForumPlan.Doors[0].S1);
        var face = ForumPlan.Doors[0].Edge;
        var normal = Out(face, (es0 + es1) / 2, 0.11);
        into.AddChild(new Label3D
        {
            Text = texts[new TextKey("forum.sign.name")], PixelSize = 0.012f, FontSize = 72, OutlineSize = 14,
            Position = On(face, (es0 + es1) / 2, 5.0 / ForumPlan.Top, 0.35),
            Rotation = new Vector3(0, Mathf.Atan2(normal.X, normal.Z), 0), DoubleSided = false,
        });
        Floors(trim, ForumPlan.Roof, C(0xaaa294), C(0xaaa294), false);
        // the joints of the roof paving and a wooden deck by the benches
        for (var u = -36.0; u <= 36; u += 1.5)
            for (var w = -16.0; w <= 12; w += 0.5)
                if (ForumPlan.Floor(ForumPlan.Roof, u, w) && ForumPlan.Floor(ForumPlan.Roof, u, w + 0.5))
                    trim.Quad(P(u, ForumPlan.Top + 0.006, w), P(u + 0.05, ForumPlan.Top + 0.006, w), P(u + 0.05, ForumPlan.Top + 0.006, w + 0.5), P(u, ForumPlan.Top + 0.006, w + 0.5), Vector3.Up, C(0x8d867a));
        for (var u = -21.0; u < -9; u += 0.3)
            if (ForumPlan.Floor(ForumPlan.Roof, u, -5) && ForumPlan.Floor(ForumPlan.Roof, u, 5))
                trim.Box(u, ForumPlan.Top, 0, 0.27, 0.012, 10, C((int)Math.Round(u / 0.3) % 2 == 0 ? 0xa9794cu : 0x9d7047u));
        // the walls of the sunken terrace with their glass railing
        double cw = ForumPlan.CourtWest, ce = ForumPlan.CourtEast, cn = ForumPlan.CourtNorth, cs = ForumPlan.CourtSouth;
        foreach (var (u0, v0, u1, v1) in new[] { (cw, cn, ce, cn), (ce, cs, cw, cs), (cw, cs, cw, cn), (ce, cn, ce, -8.8), (ce, 3.8, ce, cs) })
        {
            Vector3 a = P(u0, ForumPlan.Top, v0), b = P(u1, ForumPlan.Top, v1), rise = new(0, 1.1f, 0);
            glass.Quad(a, b, b + rise, a + rise, Vector3.Forward, Colors.White);
            trim.Beam(a + rise, b + rise, 0.08f, mullion);
            trim.Beam(a, b, 0.4f, C(0xa9a08c));
        }
        var stair = ForumPlan.Ramps[^1];
        for (var k = 1; k < 8; k += 2)
            foreach (var at in new[] { -4.6, -1.6, 3.4 })
            {
                double u = stair.U0 + (stair.U1 - stair.U0) * k / 8.0, h = stair.HeightAt(u, stair.V0) ?? ForumPlan.Top;
                trim.Box(u, h + 0.02, stair.V0 + at, 0.7, 0.1, 1.2, C(0xe07b2c));
            }
        for (var u = cw + 1.5; u < ce; u += 2.6)
            foreach (var v in new[] { cn + 0.05, cs - 0.05 })
                trim.Box(u, ForumPlan.Levels[ForumPlan.Roof - 1] + 2.4, v, 0.14, 0.7, 0.06, C(0xffe2a8));
        var bulbs = new Mesher(false);
        foreach (var (u0, v0, u1, v1) in new[] { (10.0, -9.0, 23.0, 4.0), (23.0, -9.0, 10.0, 4.0), (-32.0, -4.0, -20.0, 4.0), (-32.0, 4.0, -20.0, -4.0) })
            for (var i = 0; i <= 24; i++)
            {
                var t = i / 24.0;
                double u = u0 + (u1 - u0) * t, w = v0 + (v1 - v0) * t, h = ForumPlan.Top + 3.4 - Math.Sin(t * Math.PI) * 0.6;
                bulbs.Box(u, h, w, 0.12, 0.12, 0.12, C(0xffd58a));
                if (i is 0 or 24) trim.Box(u, ForumPlan.Top, w, 0.08, 3.5, 0.08, C(0x35393d));
            }
        _festoons = new Node3D { Visible = false };
        into.AddChild(_festoons);
        if (bulbs.Instance(Under) is { } strings) _festoons.AddChild(strings);
        foreach (var lift in ForumPlan.Lifts)
        {
            trim.Box(lift.U, ForumPlan.Top, lift.V, ForumPlan.LiftHalfU * 2, 2.8, ForumPlan.LiftHalfV * 2, C(0xc3b89c));
            trim.Box(lift.U, ForumPlan.Top + 2.8, lift.V, ForumPlan.LiftHalfU * 2 + 0.3, 0.14, ForumPlan.LiftHalfV * 2 + 0.3, C(0x55585c));
            foreach (var dv in new[] { -2.0, 0, 2.0 })
                trim.Box(lift.U + lift.Face * (ForumPlan.LiftHalfU + 0.02), ForumPlan.Top, lift.V + dv, 0.04, 2.3, 1.3, C(0x6f7478));
        }
        foreach (var node in new[] { stone.Instance(Shaded("forum_stone")), glass.Instance(_glazing), trim.Instance(Lit) })
            if (node is not null) into.AddChild(node);
    }

    // ----- floors -----

    // the floor of a level as trapezoids between the breakpoints of the outline, exactly what ForumPlan.Floor walks
    private static void Floors(Mesher mesh, int level, Color top, Color under, bool ceiling)
    {
        var h = ForumPlan.Levels[level];
        var cuts = new SortedSet<double> { ForumPlan.VoidWest, ForumPlan.VoidEast, ForumPlan.TongueWest, ForumPlan.TongueEast, ForumPlan.CourtWest, ForumPlan.CourtEast };
        for (var i = 0; i < ForumPlan.Faces; i++) cuts.Add(ForumPlan.RingAt(i, h).U);
        double[] u = [.. cuts];
        var thick = level == 0 ? 0.0 : 0.4;
        for (var k = 0; k + 1 < u.Length; k++)
        {
            double a = u[k] + 1e-4, b = u[k + 1] - 1e-4, m = (a + b) / 2;
            if (b <= a || ForumPlan.Span(a, h) is not { } sa || ForumPlan.Span(b, h) is not { } sb) continue;
            var pieces = new List<(double A0, double A1, double B0, double B1)>();
            var inVoid = level > 0 && level < ForumPlan.Roof && m > ForumPlan.VoidWest && m < ForumPlan.VoidEast;
            if (level == ForumPlan.Roof && m > ForumPlan.CourtWest && m < ForumPlan.CourtEast)
            {
                pieces.Add((sa.North, ForumPlan.CourtNorth, sb.North, ForumPlan.CourtNorth));
                pieces.Add((ForumPlan.CourtSouth, sa.South, ForumPlan.CourtSouth, sb.South));
            }
            else if (!inVoid) pieces.Add((sa.North, sa.South, sb.North, sb.South));
            else
            {
                if (level % 2 == 0) pieces.Add((sa.North, sa.North + ForumPlan.Gallery, sb.North, sb.North + ForumPlan.Gallery));
                else pieces.Add((sa.South - ForumPlan.Gallery, sa.South, sb.South - ForumPlan.Gallery, sb.South));
                if (level % 2 == 0 ? m < ForumPlan.TongueWest : m > ForumPlan.TongueEast)
                    pieces.Add((-ForumPlan.TongueHalf, ForumPlan.TongueHalf, -ForumPlan.TongueHalf, ForumPlan.TongueHalf));
            }
            foreach (var (a0, a1, b0, b1) in pieces)
            {
                Vector3 p = P(a, h, a0), q = P(b, h, b0), r = P(b, h, b1), s = P(a, h, a1), down = new(0, (float)-thick, 0);
                mesh.Quad(p, q, r, s, Vector3.Up, top);
                if (!ceiling) continue;
                mesh.Quad(p + down, q + down, r + down, s + down, Vector3.Down, under);
                // the white fascia of an edge in the atrium
                if (!inVoid) continue;
                mesh.Quad(p, q, q + down, p + down, Vector3.Forward, under);
                mesh.Quad(s, r, r + down, s + down, Vector3.Back, under);
            }
        }
    }

    // a glass balustrade with its handrail wherever a floor ends in a drop
    private static void Balustrades(Mesher glass, Mesher trim, int level)
    {
        var h = ForumPlan.Levels[level];
        var up = new Vector3(0, 1.05f, 0);
        const double Cell = 0.5;
        bool Drop(double u, double v) => !ForumPlan.Floor(level, u, v) && ForumPlan.Inside(u, v, h, 0.6);
        bool RampAt(double u, double v) => ForumPlan.Ramps.Any(r => r.HeightAt(u, v) is { } rh && Math.Abs(rh - h) < 1.0);
        for (var u = -42.0; u < 42; u += Cell)
            for (var v = -20.0; v < 20; v += Cell)
            {
                if (!ForumPlan.Floor(level, u, v)) continue;
                foreach (var (du, dv) in new[] { (Cell, 0.0), (-Cell, 0), (0, Cell), (0, -Cell) })
                {
                    if (!Drop(u + du, v + dv) || RampAt(u + du, v + dv) || RampAt(u + du * 2, v + dv * 2)) continue;
                    Vector3 a = P(u + du / 2 - dv / 2, h, v + dv / 2 - du / 2), b = P(u + du / 2 + dv / 2, h, v + dv / 2 + du / 2);
                    glass.Quad(a, b, b + up, a + up, P(du, 0, dv), Colors.White);
                    trim.Beam(a + up, b + up, 0.07f, C(0xd8dadc));
                }
            }
    }

    // ----- the inside -----

    private static readonly Color[] FloorColours =
    [
        C(0xd9d5cc), C(0xd5c29c), C(0xcfb088), C(0xcfb088), C(0x4f5c4c), C(0xd3cdc2), C(0x4f5c4c), C(0xb86f6c), C(0xc8c2b6), C(0xbf9a6c),
    ];

    private void BuildInterior(Node3D into)
    {
        var white = C(0xefeeea);
        var trim = new Mesher(true);
        var glass = new Mesher(true);
        var lamps = new Mesher(false);
        var steps = new Mesher(false);
        for (var level = 0; level < ForumPlan.Roof; level++)
        {
            Floors(trim, level, FloorColours[level], level == 7 ? C(0x6b5348) : white, level > 0);
            if (level > 0) Balustrades(glass, trim, level);
            Lamps(lamps, level);
            var fit = new Mesher(true);
            foreach (var p in ForumPlan.Props)
                if (p.Level == level) Draw(fit, lamps, p, ForumPlan.Levels[level]);
            if (fit.Instance(Flat, level is 0 ? DetailTo + 20 : DetailTo) is { } node) into.AddChild(node);
        }
        var roof = new Mesher(true);
        foreach (var p in ForumPlan.Props)
            if (p.Level == ForumPlan.Roof && p.Kind != PropKind.Core) Draw(roof, lamps, p, ForumPlan.Top);
        if (roof.Instance(Flat, DetailTo + 40) is { } top) into.AddChild(top);

        foreach (var ramp in ForumPlan.Ramps) Escalator(trim, glass, steps, ramp);
        SpiralStair(trim);
        // the blue-green columns of the structure through the atrium
        foreach (var (u, v) in new[] { (-10.4, -9.0), (8.4, 9.0), (-10.4, 9.0), (8.4, -9.0) })
            trim.Box(u, 0, v, 0.55, ForumPlan.Levels[9], 0.55, white);
        foreach (var node in new[] { trim.Instance(Flat), glass.Instance(Balustrade), lamps.Instance(Flat), steps.Instance(Shaded("forum_steps")) })
            if (node is not null) into.AddChild(node);
        Signs(into);
    }

    // strips of light in the ceiling of each floor
    private static void Lamps(Mesher lamps, int level)
    {
        var h = ForumPlan.Levels[level + 1] - 0.42;
        var warm = level == 7 ? C(0xffc27a) : C(0xfff6dd);
        for (var u = -33.0; u <= 33; u += 3.6)
            for (var v = -12.0; v <= 12; v += 4)
                if (ForumPlan.Floor(level + 1, u, v) && level + 1 < ForumPlan.Roof) lamps.Box(u, h, v, 1.3, 0.03, 0.18, warm);
    }

    private static void Escalator(Mesher trim, Mesher glass, Mesher steps, Ramp r)
    {
        double du = (r.U1 - r.U0) / r.Length, dv = (r.V1 - r.V0) / r.Length, nu = -dv, nv = du;
        var across = P(nu, 0, nv) * (float)r.HalfWidth;
        Vector3 a = P(r.U0, r.H0 + 0.02, r.V0), b = P(r.U1, r.H1 + 0.02, r.V1);
        var length = (b - a).Length();
        if (r.Drift != 0)
        {
            steps.Quad(a - across, a + across, b + across, b - across, Vector3.Up, Colors.White,
                new Vector2(0, 0), new Vector2(1, 0), new Vector2(1, length), new Vector2(0, length), r.Drift);
            // the white box girder under it, the look of the atrium
            var deep = new Vector3(0, -0.75f, 0);
            trim.Block(a - across * 1.15f + deep, a + across * 1.15f + deep, b + across * 1.15f + deep, b - across * 1.15f + deep,
                new Vector3(0, 0.72f, 0), C(0xeeedea));
        }
        else
        {
            // the broad wooden stair: tread by tread
            var n = 24;
            for (var i = 0; i < n; i++)
            {
                double f = (i + 0.5) / n, h = r.H0 + (r.H1 - r.H0) * (i + 1) / n;
                trim.Box(r.U0 + du * r.Length * f, h - 0.35, r.V0 + dv * r.Length * f, r.Length / n + 0.02, 0.35, r.HalfWidth * 2,
                    C(i % 2 == 0 ? 0xc49a6cu : 0xbb9062u), Math.Atan2(dv, du));
            }
        }
        foreach (var side in new[] { -1f, 1f })
        {
            var edge = across * side * 1.08f;
            var rail = new Vector3(0, 0.95f, 0);
            glass.Quad(a + edge, b + edge, b + edge + rail, a + edge + rail, across * side, Colors.White);
            trim.Beam(a + edge + rail, b + edge + rail, 0.09f, r.Drift != 0 ? C(0x2b2d30) : C(0xd8dadc));
            trim.Beam(a + edge, b + edge, 0.14f, C(0xc7c9cb));
        }
    }

    // the oak spiral stair beside the café, up to the first floor
    private static void SpiralStair(Mesher trim)
    {
        const double U = -28, V = -9, R = 1.9;
        var rise = ForumPlan.Levels[1];
        for (var i = 0; i < 34; i++)
        {
            var a = i * 0.34;
            var h = rise * i / 34;
            trim.Box(U + Math.Cos(a) * R * 0.55, h, V + Math.Sin(a) * R * 0.55, R * 0.95, 0.09, 0.5, C(0xc6a172), a);
            trim.Box(U + Math.Cos(a) * R, h - 0.1, V + Math.Sin(a) * R, 0.1, 1.15, 0.68, C(0xb08d60), a);
        }
    }

    private static void Draw(Mesher m, Mesher lamps, Prop p, double h)
    {
        double u = p.U, v = p.V;
        var books = new uint[] { 0xb4553fu, 0x3f6d8c, 0xd8a742, 0x5f8a5a, 0xe4ddcc, 0x7a4f7d, 0x2f3a4a, 0xc97a3c };
        var random = new Random(HashCode.Combine((int)(u * 10), (int)(v * 10), p.Level));
        Color Book() => C(books[random.Next(books.Length)]);
        switch (p.Kind)
        {
            case PropKind.Shelf:
            {
                var wood = C(p.Look == 9 ? 0x2c3a30u : p.Look is 3 or 4 ? 0xe9e6dfu : 0xdcc9a4u);
                var alongV = p.LenV > p.LenU;
                double len = alongV ? p.LenV : p.LenU, deep = alongV ? p.LenU : p.LenV;
                m.Box(u, h, v, alongV ? 0.08 : len, p.Height, alongV ? len : 0.08, wood);
                for (var row = 0.08; row < p.Height - 0.3; row += 0.46)
                {
                    m.Box(u, h + row - 0.06, v, p.LenU, 0.06, p.LenV, wood);
                    for (var s = -len / 2 + 0.05; s < len / 2 - 0.15;)
                    {
                        var w = 0.14 + random.NextDouble() * 0.28;
                        w = Math.Min(w, len / 2 - 0.04 - s);
                        var tall = 0.22 + random.NextDouble() * 0.14;
                        var mid = s + w / 2;
                        m.Box(alongV ? u : u + mid, h + row, alongV ? v + mid : v, alongV ? deep * 0.8 : w - 0.02, tall, alongV ? w - 0.02 : deep * 0.8, Book());
                        s += w;
                    }
                }
                foreach (var end in new[] { -len / 2, len / 2 })
                    m.Box(alongV ? u : u + end, h, alongV ? v + end : v, alongV ? deep : 0.08, p.Height, alongV ? 0.08 : deep, wood);
                break;
            }
            case PropKind.Table:
            {
                var top = C(p.Look switch { 5 => 0x6b4a34u, 3 => 0x3a2f33, 2 => 0xe8e4da, _ => 0xc9a878 });
                m.Box(u, h + 0.72, v, p.LenU, 0.05, p.LenV, top);
                m.Box(u, h, v, 0.09, 0.72, 0.09, C(0x3a3c40));
                m.Box(u, h, v, 0.5, 0.04, 0.5, C(0x3a3c40));
                if (p.Look is 1 or 4) m.Box(u + 0.15, h + 0.77, v, 0.3, 0.02, 0.2, Book());
                else m.Box(u - 0.1, h + 0.77, v + 0.05, 0.1, 0.13, 0.1, C(0xf4f1ea));
                break;
            }
            case PropKind.Chair:
            {
                var seat = C(p.Level switch { 0 => 0x2f3236u, 7 => 0x2c3350, 9 => 0x7a3f33, 5 => 0x7a4058, _ => 0x4c6274 });
                var (bu, bv) = p.Look switch { 0 => (-0.2, 0.0), 1 => (0.2, 0.0), 2 => (0.0, -0.2), _ => (0.0, 0.2) };
                m.Box(u, h + 0.42, v, 0.44, 0.07, 0.44, seat);
                m.Box(u + bu, h + 0.49, v + bv, bu == 0 ? 0.44 : 0.06, 0.42, bv == 0 ? 0.44 : 0.06, seat);
                m.Box(u - 0.17, h, v - 0.17, 0.05, 0.42, 0.05, C(0x24262a));
                m.Box(u + 0.17, h, v + 0.17, 0.05, 0.42, 0.05, C(0x24262a));
                m.Box(u + 0.17, h, v - 0.17, 0.05, 0.42, 0.05, C(0x24262a));
                m.Box(u - 0.17, h, v + 0.17, 0.05, 0.42, 0.05, C(0x24262a));
                break;
            }
            case PropKind.Stool:
                m.Box(u, h, v, 0.08, 0.7, 0.08, C(0x2b2d30));
                m.Box(u, h + 0.7, v, 0.36, 0.07, 0.36, C(0xb5623c));
                break;
            case PropKind.Counter:
            {
                m.Box(u, h, v, p.LenU, p.Height - 0.06, p.LenV, C(p.Look switch { 1 => 0xd9d2c2u, 2 => 0x3a2a33, _ => 0x8a5a38 }));
                m.Box(u, h + p.Height - 0.06, v, p.LenU + 0.2, 0.06, p.LenV + 0.2, C(0xf0ece2));
                for (var x = -p.LenU / 2 + 0.3; x < p.LenU / 2; x += 0.7)
                    m.Box(u + x, h + p.Height, v, 0.22, 0.12 + random.NextDouble() * 0.2, 0.22, Book());
                if (p.Look != 1)
                    for (var x = -p.LenU / 2 + 0.6; x < p.LenU / 2; x += 1.6)
                    {
                        lamps.Box(u + x, h + 2.35, v, 0.3, 0.2, 0.3, C(0xffd58a));
                        m.Box(u + x, h + 2.55, v, 0.02, 1.2, 0.02, C(0x24262a));
                    }
                break;
            }
            case PropKind.Desk:
            {
                // the round information desk
                for (var i = 0; i < 16; i++)
                {
                    var a = i * Math.Tau / 16;
                    if (i is 0 or 1) continue;
                    m.Box(u + Math.Cos(a) * 1.4, h, v + Math.Sin(a) * 1.4, 0.45, 1.05, 0.62, C(0xf1efe9), a);
                    m.Box(u + Math.Cos(a) * 1.4, h + 1.05, v + Math.Sin(a) * 1.4, 0.6, 0.05, 0.64, C(0x9a7450), a);
                }
                for (var i = 0; i < 24; i++)
                    lamps.Box(u + Math.Cos(i * Math.Tau / 24) * 2.2, h + 3.4, v + Math.Sin(i * Math.Tau / 24) * 2.2, 0.08, 0.06, 0.6, C(0xffe2a0), i * Math.Tau / 24);
                break;
            }
            case PropKind.Sofa:
            {
                var cloth = C(p.Look == 1 ? 0x7a3550u : 0xb5683cu);
                m.Box(u, h + 0.12, v, p.LenU, 0.32, p.LenV, cloth);
                m.Box(u, h + 0.44, v - p.LenV / 2 + 0.1, p.LenU, 0.42, 0.2, cloth);
                foreach (var end in new[] { -1, 1 }) m.Box(u + end * (p.LenU / 2 - 0.1), h + 0.44, v, 0.2, 0.22, p.LenV, cloth);
                break;
            }
            case PropKind.Bench:
                m.Box(u, h + 0.36, v, p.LenU, 0.09, p.LenV, C(0xb8935f));
                foreach (var end in new[] { -1, 1 }) m.Box(u + end * (p.LenU / 2 - 0.2), h, v, 0.14, 0.36, p.LenV * 0.8, C(0x55585c));
                break;
            case PropKind.CinemaRow:
            {
                m.Box(u, h, v, p.LenU, 0.16, p.LenV, C(0x1f2436));
                for (var y = -p.LenV / 2 + 0.3; y < p.LenV / 2; y += 0.62)
                {
                    m.Box(u, h + 0.3, v + y, 0.5, 0.18, 0.54, C(0x27508c));
                    m.Box(u + 0.25, h + 0.3, v + y, 0.16, 0.75, 0.54, C(0x1f447c));
                    m.Box(u, h + 0.42, v + y + 0.3, 0.52, 0.08, 0.07, C(0x15171f));
                }
                break;
            }
            case PropKind.Screen:
                m.Box(u - 0.06, h + 0.7, v, 0.1, p.Height + 0.2, p.LenV + 0.3, C(0x101014));
                lamps.Box(u, h + 0.8, v, 0.06, p.Height, p.LenV, C(0xbfd6ee));
                break;
            case PropKind.Wall:
                m.Box(u, h, v, p.LenU, p.Height, p.LenV, C(p.Look == 1 ? 0x35384fu : 0xf0eee8));
                if ((int)Math.Abs(u + v) % 3 == 0) lamps.Box(u, h + 2.1, v, p.LenU > p.LenV ? 0.16 : p.LenU + 0.04, 0.16, p.LenU > p.LenV ? p.LenV + 0.04 : 0.16, C(0xffb65c));
                break;
            case PropKind.Case:
            {
                m.Box(u, h, v, p.LenU, 0.8, p.LenV, C(0xf2f0ec));
                var bright = new uint[] { 0xe0503eu, 0x2f9ad6, 0xf2c230, 0x63b25a, 0x9b59b6 };
                var colour = C(bright[p.Look]);
                // a figure of a game or comic on its plinth
                m.Box(u, h + 0.8, v, 0.45, 0.35, 0.35, colour);
                m.Box(u, h + 1.15, v, 0.3, 0.28, 0.3, C(0xf0c7a0));
                m.Box(u - 0.09, h + 1.43, v, 0.1, 0.2, 0.1, colour);
                m.Box(u + 0.09, h + 1.43, v, 0.1, 0.2, 0.1, colour);
                break;
            }
            case PropKind.Frame:
            {
                m.Box(u, h, v, p.LenU, p.Height, p.LenV, C(0x2b2d30));
                var bright = new uint[] { 0xe0503eu, 0x2f9ad6, 0xf2c230, 0x63b25a, 0x9b59b6 };
                for (var x = 0; x < 3; x++)
                    for (var y = 0; y < 3; y++)
                        foreach (var side in new[] { -0.14, 0.14 })
                            lamps.Box(u - 0.7 + x * 0.7, h + 0.35 + y * 0.65, v + side, 0.6, 0.55, 0.02, C(bright[(x * 2 + y + p.Look) % 5]));
                break;
            }
            case PropKind.Plant:
                m.Box(u, h, v, 0.6, 0.55, 0.6, C(0x8d8578));
                m.Box(u, h + 0.55, v, 0.8, 0.5, 0.8, C(0x4f8a46), 0.6);
                m.Box(u, h + 1.0, v, 0.55, 0.55, 0.55, C(0x5c9a50), 0.2);
                break;
            case PropKind.Core:
            {
                var face = ForumPlan.Lifts[p.U < 0 ? 0 : 1].Face;
                m.Box(u, h, v, p.LenU, p.Height - 0.05, p.LenV, C(0xe6e3dc));
                var front = u + face * (p.LenU / 2 + 0.02);
                foreach (var dv in new[] { -2.0, 0, 2.0 })
                {
                    m.Box(front, h, v + dv, 0.04, 2.35, 1.3, C(0x6f7478));
                    m.Box(front + face * 0.01, h, v + dv, 0.04, 2.3, 0.04, C(0x3c4044));
                    lamps.Box(front, h + 2.42, v + dv, 0.04, 0.12, 0.5, C(0xffc85a));
                }
                break;
            }
            case PropKind.Tribune:
                m.Box(u, h, v, p.LenU, p.Height, p.LenV, C(0x55575c));
                m.Box(u - p.LenU / 4, h + p.Height, v + (p.Look % 3 - 1) * 3, p.LenU / 2, 0.05, 2.6, C(0x6b4a34));
                m.Box(u, h, v - p.LenV / 2 - 0.8, p.LenU, p.Height, 1.5, C(0xe9e7e2));
                break;
            case PropKind.Tree:
                // an olive in its pot with a round bench about it
                for (var i = 0; i < 16; i++)
                {
                    var a = i * Math.Tau / 16;
                    m.Box(u + Math.Cos(a) * 1.15, h + 0.38, v + Math.Sin(a) * 1.15, 0.42, 0.08, 0.5, C(0xa9865c), a);
                    if (i % 4 == 0) m.Box(u + Math.Cos(a) * 1.15, h, v + Math.Sin(a) * 1.15, 0.3, 0.38, 0.1, C(0x3a3c40), a);
                }
                m.Box(u, h, v, 1.1, 0.55, 1.1, C(0x6f6a62), 0.78);
                m.Box(u, h + 0.5, v, 0.18, 1.2, 0.18, C(0x6b5138));
                m.Box(u, h + 1.6, v, 1.3, 0.7, 1.3, C(0x7d9a6a), 0.5);
                m.Box(u, h + 2.2, v, 0.8, 0.5, 0.8, C(0x8aa876), 1.1);
                break;
            case PropKind.Telescope:
                m.Box(u, h, v, 0.12, 1.2, 0.12, C(0x55585c));
                m.Box(u, h + 1.2, v, 0.6, 0.18, 0.18, C(0x8c3b32), random.NextDouble() * 6);
                break;
        }
    }

    private void Signs(Node3D into)
    {
        var dark = new StandardMaterial3D { AlbedoColor = C(0x27323a), ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded };
        // on the lift fronts and by the ground floor rooms
        void Sign(string key, double u, double h, double v, double faceU, double faceV, float width = 2.6f)
        {
            var turn = new Vector3(0, Mathf.Atan2((float)faceU, (float)faceV), 0);
            into.AddChild(new MeshInstance3D
            {
                Mesh = new QuadMesh { Size = new Vector2(width, 0.5f), Material = dark }, Position = P(u - faceU * 0.02, h, v - faceV * 0.02), Rotation = turn,
                VisibilityRangeEnd = DetailTo,
            });
            into.AddChild(new Label3D
            {
                Text = texts[new TextKey(key)], Position = P(u, h, v), Rotation = turn, PixelSize = 0.0055f, FontSize = 48, OutlineSize = 6,
                DoubleSided = false, VisibilityRangeEnd = DetailTo,
            });
        }
        for (var l = 0; l < ForumPlan.Roof; l++)
            Sign($"forum.floor.{l}", ForumPlan.Lifts[0].U + ForumPlan.LiftHalfU + 0.08, ForumPlan.Levels[l] + 3.0, ForumPlan.Lifts[0].V, 1, 0, 5.8f);
        Sign("forum.sign.cafe", -32, 3.3, -6.2, 0, 1);
        Sign("forum.sign.info", -14.5, 2.9, -1.5, -1, 0, 1.6f);
        Sign("forum.sign.shop", 14, 3.2, 3, -1, 0);
    }

    // ----- the square -----

    // the light paving of the Nieuwe Markt with its ledges, benches, bikes, trees and the café terrace
    private static void BuildSquare(Node3D into)
    {
        var paving = new Mesher(false);
        var things = new Mesher(false);
        var random = new Random(8);
        bool Out(double u, double v) => !ForumPlan.Inside(u, v, 0, 0);
        // the apron along the south and west facets, in slabs of two tones
        for (var u = -52.0; u < 20; u += 1.2)
            for (var v = -12.0; v < 30; v += 0.8)
            {
                var edge = u < -40.76 ? -14 : ForumPlan.Span(Math.Min(u, 40), 0)?.South ?? 0;
                if (v < edge - 0.8 || v > Math.Min(edge + 13, 30) || !Out(u, v + 0.8) || !Out(u + 1.2, v + 0.8) || !Out(u + 0.6, v + 0.4)) continue;
                var tone = 0.66f + (float)random.NextDouble() * 0.09f;
                Vector3 a = P(u + (int)(v / 0.8) % 2 * 0.3, 0.035, v), b = a + P(1.18, 0, 0), c = b + P(0, 0, 0.78), d = a + P(0, 0, 0.78);
                paving.Quad(a, b, c, d, Vector3.Up, new Color(tone, tone * 0.96f, tone * 0.9f));
            }
        // long stone sitting ledges, benches, planters with summer trees
        foreach (var (u, v) in new[] { (-34.0, 17.0), (-22, 19.5), (-12, 27.0) })
        {
            things.Box(u, 0, v, 6, 0.45, 0.8, C(0xc9bfa8), 0.42);
            things.Box(u, 0.45, v, 6, 0.06, 0.55, C(0x9a7148), 0.42);
        }
        foreach (var (u, v) in new[] { (-48.0, 12.0), (-40, 20), (4, 27), (12, 27) })
        {
            things.Box(u, 0, v, 1.8, 0.55, 1.8, C(0x7d766a));
            things.Box(u, 0.5, v, 0.22, 2.4, 0.22, C(0x6b5138));
            foreach (var (du, dh, dv, size) in new[] { (0.0, 2.6, 0.0, 2.4), (0.6, 3.5, 0.3, 1.7), (-0.5, 3.8, -0.3, 1.5), (0.1, 4.5, 0.1, 1.1) })
                things.Box(u + du, dh, v + dv, size, size * 0.6, size, C(0x5b8f45), random.NextDouble() * 3);
        }
        // bike stands with bicycles by the south-east corner
        for (var u = 0.0; u < 17; u += 0.75)
        {
            var v = 22.5;
            var body = C(new uint[] { 0x2a2c30u, 0x8c3b32, 0x2f5d7c, 0x3f6b46, 0xb9bcc0 }[random.Next(5)]);
            things.Box(u + 0.3, 0, v, 0.04, 0.8, 0.04, C(0x9aa0a4));
            foreach (var end in new[] { -0.55, 0.55 })
                for (var i = 0; i < 10; i++)
                {
                    var a = i * Math.Tau / 10;
                    Vector3 p = P(u, 0.33 + Math.Sin(a) * 0.3, v + end + Math.Cos(a) * 0.3), q = P(u, 0.33 + Math.Sin(a + Math.Tau / 10) * 0.3, v + end + Math.Cos(a + Math.Tau / 10) * 0.3);
                    things.Beam(p, q, 0.045f, C(0x1b1c1f));
                }
            things.Beam(P(u, 0.35, v - 0.55), P(u, 0.75, v - 0.15), 0.05f, body);
            things.Beam(P(u, 0.75, v - 0.15), P(u, 0.8, v + 0.42), 0.05f, body);
            things.Beam(P(u, 0.35, v), P(u, 0.75, v - 0.15), 0.05f, body);
            things.Beam(P(u, 0.35, v), P(u, 0.8, v + 0.42), 0.05f, body);
            things.Beam(P(u, 0.35, v + 0.55), P(u, 1.0, v + 0.38), 0.05f, body);
            things.Box(u, 0.95, v - 0.2, 0.1, 0.05, 0.25, C(0x3a2c22));
        }
        // the café terrace before the west doors
        foreach (var (u, v) in new[] { (-45.0, -9.0), (-45.5, -4.5), (-45.5, 3.5), (-49, -7), (-49, 0), (-45, 8) })
        {
            things.Box(u, 0.72, v, 0.8, 0.05, 0.8, C(0xc9a878));
            things.Box(u, 0, v, 0.08, 2.5, 0.08, C(0x55585c));
            for (var i = 0; i < 8; i++)
            {
                double a = i * Math.Tau / 8, b = (i + 1) * Math.Tau / 8;
                Vector3 tip = P(u, 2.85, v), p = P(u + Math.Cos(a) * 1.5, 2.35, v + Math.Sin(a) * 1.5), q = P(u + Math.Cos(b) * 1.5, 2.35, v + Math.Sin(b) * 1.5);
                things.Tri(tip, p, q, Vector3.Up, C(i % 2 == 0 ? 0xc8503fu : 0xf0e8d8u));
            }
            foreach (var side in new[] { -0.7, 0.7 })
            {
                things.Box(u + side, 0.42, v, 0.42, 0.06, 0.42, C(0x3a4a52));
                things.Box(u + side * 1.28, 0.45, v, 0.05, 0.45, 0.42, C(0x3a4a52));
                things.Box(u + side, 0, v, 0.34, 0.42, 0.34, C(0x2b2d30));
            }
        }
        foreach (var node in new[] { paving.Instance(Lit), things.Instance(Lit, 170) })
            if (node is not null) into.AddChild(node);
    }
}

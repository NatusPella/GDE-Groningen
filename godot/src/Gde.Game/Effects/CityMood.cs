using Gde.Game.Ui;
using Gde.Game.Atmosphere;
using Gde.Vehicles;
using Gde.World;
using Godot;

namespace Gde.Game.Effects;

/// <summary>
/// The evening layer of the city (game/js/ambience3d.js): strings of lights and neon in the narrow streets of the
/// centre, lit towers, the bandstand in the Noorderplantsoen and the light masts at the station. Placed from the map
/// with fixed numbers, so everyone sees the same. The neon texts are made up.
/// </summary>
public partial class CityMood : Node3D
{
    private const double CentreX = 190, CentreY = 120, CentreRadius = 280, BuildAt = 420;
    private const int MaxSpans = 60, BulbsPerSpan = 9;

    private static readonly (string Text, Color Colour)[] Neon =
    [
        ("MOI", new("ff4fa8")), ("OPEN", new("4fc8ff")), ("BAR", new("ffb347")), ("BIER", new("ffb347")),
        ("NACHTHAP", new("ff4fa8")), ("FRITES", new("4fc8ff")), ("GEZELLIG", new("ff4fa8")), ("TAP", new("4fc8ff")),
    ];
    private static readonly Color[] BulbColours = [new("ffe2a8"), new("ffd27a"), new("ffe2a8"), new("ffc4a0"), new("fff0d0")];
    private static readonly (double X, double Y, float Height, float Radius, int Sides)[] Towers =
        [(213.81, 10.1, 60, 7, 6), (256.66, -4.99, 22, 14, 6), (-195.07, 364.49, 32, 12, 5), (86.48, 111.65, 13, 7, 3)];

    private sealed record Part(Node3D Node, double X, double Y);

    private readonly List<Part> _parts = [];
    private readonly Obstacle[] _walls = new Obstacle[256];
    private StandardMaterial3D _bulb = null!, _uplight = null!, _halo = null!;
    private readonly List<(Label3D Label, Color Colour)> _neon = [];
    private MultiMeshInstance3D? _bulbs;
    private bool _streets, _towers, _tent, _masts;
    private float _night = -1;
    private double _timer;

    /// <summary>The walls and ground of the world, and the road graph of the city.</summary>
    public required GameWorld World { get; init; }
    public required NavGraph Graph { get; init; }

    public override void _Ready()
    {
        _bulb = new StandardMaterial3D { ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded, VertexColorUseAsAlbedo = true };
        var gradient = new Gradient { Offsets = [0f, 0.55f, 1f], Colors = [new Color(1, 1, 1, 0), new Color(1, 1, 1, 0.3f), new Color(1, 1, 1, 0.85f)] };
        _uplight = Additive(new GradientTexture2D { Gradient = gradient, FillFrom = Vector2.Zero, FillTo = new Vector2(0, 1), Width = 8, Height = 64 }, new Color("ffcf8a"));
        var round = new Gradient { Offsets = [0f, 0.4f, 1f], Colors = [new Color(1, 1, 1, 0.8f), new Color(1, 1, 1, 0.25f), new Color(1, 1, 1, 0)] };
        _halo = Additive(new GradientTexture2D
        {
            Gradient = round, Fill = GradientTexture2D.FillEnum.Radial, FillFrom = new Vector2(0.5f, 0.5f), FillTo = new Vector2(1, 0.5f), Width = 32, Height = 32,
        }, new Color("fff0c8"));
        _halo.BillboardMode = BaseMaterial3D.BillboardModeEnum.Enabled;
    }

    private static StandardMaterial3D Additive(Texture2D texture, Color colour) => new()
    {
        ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded, Transparency = BaseMaterial3D.TransparencyEnum.Alpha,
        BlendMode = BaseMaterial3D.BlendModeEnum.Add, CullMode = BaseMaterial3D.CullModeEnum.Disabled,
        AlbedoTexture = texture, AlbedoColor = colour,
    };

    private float Ground(double x, double y) => (float)(World.Terrain?.TerrainHeight(x, y) ?? 0);

    public void Update(double originX, double originY, double focusX, double focusY, float night, double delta)
    {
        if ((_timer -= delta) <= 0)
        {
            _timer = 0.5;
            if (!_streets && Near(CentreX, CentreY) && World.Obstacles(focusX, focusY, 90, _walls) > 0 && Within(focusX, focusY, CentreX, CentreY, CentreRadius))
                BuildStreets();
            if (!_towers && Near(CentreX, CentreY, 1400)) BuildTowers();
            if (!_tent && Near(121, -725)) BuildTent(121, -725);
            if (!_masts && Near(-45, 925)) BuildMasts(-45, 925);
        }
        foreach (var part in _parts) part.Node.Position = new Vector3((float)(part.X - originX), 0, (float)(part.Y - originY));
        if (Math.Abs(night - _night) < 0.01f) return;
        _night = night;
        var on = (float)Gde.Environment.Sun.SmoothStep(0.1, 0.45, night);
        var later = (float)Gde.Environment.Sun.SmoothStep(0.18, 0.58, night);
        _bulb.AlbedoColor = (Colors.White * (0.38f + 2.3f * on)) with { A = 1 };
        // by day only the wire hangs there, the bulbs come with the dusk (game/js/ambience3d.js)
        if (_bulbs is not null) _bulbs.Visible = on > 0.01f;
        _uplight.AlbedoColor = new Color("ffcf8a") with { A = 0.62f * later };
        _halo.AlbedoColor = new Color("fff0c8") with { A = 0.7f * on };
        foreach (var (label, colour) in _neon) label.Modulate = (colour * (0.45f + 1.6f * on)) with { A = 0.35f + 0.65f * on };

        bool Near(double x, double y, double range = BuildAt) => Math.Abs(focusX - x) < range && Math.Abs(focusY - y) < range;
    }

    private static bool Within(double ax, double ay, double x, double y, double range) => Math.Abs(ax - x) < range && Math.Abs(ay - y) < range;

    private Node3D Add(double x, double y)
    {
        var node = new Node3D();
        AddChild(node);
        _parts.Add(new Part(node, x, y));
        return node;
    }

    // how far the first wall is from (x, y) towards (nx, ny), or null
    private double? WallAt(double x, double y, double nx, double ny, int count, double most)
    {
        double? best = null;
        for (var i = 0; i < count; i++)
        {
            var w = _walls[i];
            if (w.Radius > 0) continue;
            double ex = w.Bx - w.Ax, ey = w.By - w.Ay, cross = nx * ey - ny * ex;
            if (Math.Abs(cross) < 1e-6) continue;
            double px = w.Ax - x, py = w.Ay - y;
            double t = (px * ey - py * ex) / cross, s = (px * ny - py * nx) / cross;
            if (s is < 0 or > 1 || t < 0.6 || t > most || t >= (best ?? double.MaxValue)) continue;
            best = t;
        }
        return best;
    }

    private void BuildStreets()
    {
        var root = Add(CentreX, CentreY);
        var wires = new List<Vector3>();
        var bulbs = new List<(Vector3 At, Color Colour)>();
        var taken = new List<(double X, double Y)>();
        var random = new Random(20);
        foreach (var edge in Graph.Edges)
        {
            if (taken.Count >= MaxSpans) break;
            if (edge.From > edge.To) continue;
            NavNode a = Graph.Nodes[edge.From], b = Graph.Nodes[edge.To];
            double length = Math.Sqrt((b.X - a.X) * (b.X - a.X) + (b.Y - a.Y) * (b.Y - a.Y));
            if (length < 3 || (a.X - CentreX) * (a.X - CentreX) + (a.Y - CentreY) * (a.Y - CentreY) > CentreRadius * CentreRadius) continue;
            double tx = (b.X - a.X) / length, ty = (b.Y - a.Y) / length, nx = -ty, ny = tx;
            for (var along = 4.0; along < length && taken.Count < MaxSpans; along += 11)
            {
                double x = a.X + tx * along, y = a.Y + ty * along;
                var count = World.Obstacles(x, y, 12, _walls);
                if (WallAt(x, y, nx, ny, count, 9) is not { } left || WallAt(x, y, -nx, -ny, count, 9) is not { } right) continue;
                if (left + right is < 3.5 or > 14 || taken.Any(p => Math.Abs(p.X - x) < 8 && Math.Abs(p.Y - y) < 8)) continue;
                taken.Add((x, y));
                var ground = Ground(x, y);
                var height = ground + 4.6f + (float)random.NextDouble() * 1.4f;
                var from = new Vector3((float)(x + nx * left - CentreX), height, (float)(y + ny * left - CentreY));
                var to = new Vector3((float)(x - nx * right - CentreX), height + (float)random.NextDouble() * 0.4f - 0.2f, (float)(y - ny * right - CentreY));
                var sag = 0.4f + (float)random.NextDouble() * 0.3f;
                var last = from;
                for (var i = 1; i <= BulbsPerSpan + 1; i++)
                {
                    var t = i / (BulbsPerSpan + 1f);
                    var next = from.Lerp(to, t) + Vector3.Down * (sag * 4 * t * (1 - t));
                    wires.Add(last);
                    wires.Add(next);
                    if (i <= BulbsPerSpan) bulbs.Add((next + Vector3.Down * 0.07f, BulbColours[bulbs.Count % BulbColours.Length]));
                    last = next;
                }
                if (taken.Count % 3 != 0) continue;
                var (text, colour) = Neon[random.Next(Neon.Length)];
                var label = new WorldSign
                {
                    Text = text, FontSize = 96, PixelSize = 0.0045f, OutlineSize = 16, OutlineModulate = colour with { A = 0.35f }, DoubleSided = false,
                    Position = new Vector3((float)(x + nx * (left - 0.12) + tx * 2 - CentreX), ground + 3.4f, (float)(y + ny * (left - 0.12) + ty * 2 - CentreY)),
                    // facing the street
                    Rotation = new Vector3(0, (float)Math.Atan2(-nx, -ny), 0),
                };
                root.AddChild(label);
                _neon.Add((label, colour));
            }
        }
        _streets = true;
        _night = -1;
        if (wires.Count == 0) return;

        var arrays = new Godot.Collections.Array();
        arrays.Resize((int)Mesh.ArrayType.Max);
        arrays[(int)Mesh.ArrayType.Vertex] = wires.ToArray();
        var lines = new ArrayMesh();
        lines.AddSurface(Mesh.PrimitiveType.Lines, arrays);
        lines.SurfaceSetMaterial(0, new StandardMaterial3D { AlbedoColor = new Color("1b1814"), ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded });
        root.AddChild(new MeshInstance3D { Mesh = lines, VisibilityRangeEnd = 160, CastShadow = GeometryInstance3D.ShadowCastingSetting.Off });

        var multi = new MultiMesh
        {
            TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, UseColors = true,
            Mesh = new SphereMesh { Radius = 0.07f, Height = 0.14f, RadialSegments = 4, Rings = 1, Material = _bulb },
            InstanceCount = bulbs.Count,
        };
        for (var i = 0; i < bulbs.Count; i++)
        {
            multi.SetInstanceTransform(i, new Transform3D(Basis.Identity, bulbs[i].At));
            multi.SetInstanceColor(i, bulbs[i].Colour);
        }
        root.AddChild(_bulbs = new MultiMeshInstance3D { Multimesh = multi, VisibilityRangeEnd = 320, CastShadow = GeometryInstance3D.ShadowCastingSetting.Off });
    }

    private void BuildTowers()
    {
        _towers = true;
        _night = -1;
        foreach (var tower in Towers)
        {
            var root = Add(tower.X, tower.Y);
            var ground = Ground(tower.X, tower.Y);
            var quad = new QuadMesh { Size = new Vector2(tower.Radius, tower.Height), Material = _uplight };
            for (var i = 0; i < tower.Sides; i++)
            {
                var angle = i * MathF.Tau / tower.Sides;
                root.AddChild(new MeshInstance3D
                {
                    Mesh = quad, Rotation = new Vector3(0, angle, 0), CastShadow = GeometryInstance3D.ShadowCastingSetting.Off,
                    Position = new Vector3(MathF.Sin(angle) * tower.Radius, ground + tower.Height / 2, MathF.Cos(angle) * tower.Radius),
                });
            }
        }
    }

    private static MeshInstance3D Solid(Node3D parent, Mesh mesh, Color colour, Vector3 at)
    {
        var node = new MeshInstance3D { Mesh = mesh, MaterialOverride = new StandardMaterial3D { AlbedoColor = colour, Roughness = 0.9f }, Position = at };
        parent.AddChild(node);
        return node;
    }

    private void BuildTent(double x, double y)
    {
        _tent = true;
        var root = Add(x, y);
        var ground = Ground(x, y);
        var white = new Color("f1efe8");
        Solid(root, new CylinderMesh { TopRadius = 4.6f, BottomRadius = 4.9f, Height = 0.6f, RadialSegments = 8 }, new Color("9b968a"), new Vector3(0, ground + 0.3f, 0));
        var column = new CylinderMesh { TopRadius = 0.12f, BottomRadius = 0.14f, Height = 3.2f, RadialSegments = 6 };
        for (var i = 0; i < 8; i++)
        {
            var angle = i * MathF.Tau / 8;
            Solid(root, column, white, new Vector3(MathF.Cos(angle) * 4.1f, ground + 2.2f, MathF.Sin(angle) * 4.1f));
        }
        Solid(root, new CylinderMesh { TopRadius = 0.1f, BottomRadius = 5, Height = 1.6f, RadialSegments = 8 }, new Color("23443a"), new Vector3(0, ground + 4.6f, 0));
    }

    private void BuildMasts(double x, double y)
    {
        _masts = true;
        _night = -1;
        var root = Add(x, y);
        var pole = new CylinderMesh { TopRadius = 0.09f, BottomRadius = 0.16f, Height = 11, RadialSegments = 6 };
        var glow = new QuadMesh { Size = new Vector2(5.5f, 3.2f), Material = _halo };
        for (var i = 0; i < 6; i++)
        {
            double mx = x + (i % 3 - 1) * 28, my = y + (i / 3) * 30 - 15;
            var ground = Ground(mx, my);
            var at = new Vector3((float)(mx - x), 0, (float)(my - y));
            Solid(root, pole, new Color("2b2f2a"), at + Vector3.Up * (ground + 5.5f));
            root.AddChild(new MeshInstance3D { Mesh = glow, Position = at + Vector3.Up * (ground + 11.2f), CastShadow = GeometryInstance3D.ShadowCastingSetting.Off });
        }
    }
}

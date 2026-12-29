using Gde.Aviation;
using Gde.Core;
using Gde.Game.Ui;
using Godot;

namespace Gde.Game.Craft;

/// <summary>Draws the fields of <see cref="Airfield"/> near the view. Scenery only, built once per field.</summary>
public partial class AirfieldView : Node3D
{
    private const double DrawReach = 1800, DropReach = 2600;

    private sealed class Field
    {
        public required AirStrip Strip;
        public required Node3D Root, Sock;
        public required StandardMaterial3D Lamps;
        public readonly MeshInstance3D[] Papi = new MeshInstance3D[4];
    }

    private static readonly Color[] LampColours = [new(1f, 0.95f, 0.78f), new(0.21f, 0.82f, 0.42f), new(0.88f, 0.23f, 0.19f)];
    private static readonly Color[] FlagColours = [new(0.82f, 0.25f, 0.18f), new(0.94f, 0.75f, 0.19f), new(0.18f, 0.44f, 0.7f), new(0.95f, 0.94f, 0.9f)];

    private readonly CraftData _data = null!;
    private readonly Texts _texts = null!;
    private readonly Dictionary<string, Field> _built = [];
    private readonly BoxMesh _box = new() { Size = Vector3.One };
    private StandardMaterial3D _white = null!, _red = null!, _off = null!, _metal = null!, _orange = null!;

    public AirfieldView() => throw new NotSupportedException();

    public AirfieldView(CraftData data, Texts texts) => (_data, _texts) = (data, texts);

    public override void _Ready()
    {
        (_white, _red, _off) = (Flat(LampColours[0]), Flat(LampColours[2]), Flat(new Color(0.6f, 0.59f, 0.56f)));
        _metal = new() { AlbedoColor = new Color(0.82f, 0.83f, 0.84f) };
        _orange = new() { AlbedoColor = new Color(0.91f, 0.33f, 0.11f) };
    }

    private static StandardMaterial3D Flat(Color colour) => new()
    {
        AlbedoColor = colour, ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded, DisableFog = true,
    };

    /// <param name="height">Ground height at a point, or null while the ground there is not read yet.</param>
    public void Sync(Func<double, double, double?> height, Camera3D? camera, double night, double windAngle, double windStrength,
        double originX, double originY)
    {
        foreach (var strip in _data.Strips.Select(s => new AirStrip(s.Id, s.X, s.Y, s.Heading, s.Length, s.Width)).Append(Airfield.Runway))
        {
            var (mx, my) = Airfield.Point(strip, strip.Length / 2);
            var distance = Math.Sqrt((mx - originX) * (mx - originX) + (my - originY) * (my - originY));
            if (!_built.TryGetValue(strip.Id, out var field))
            {
                if (distance > DrawReach || height(mx, my) is null) continue;
                _built[strip.Id] = field = Build(strip, height);
                AddChild(field.Root);
            }
            else if (distance > DropReach)
            {
                field.Root.QueueFree();
                _built.Remove(strip.Id);
                continue;
            }
            var at = field.Strip;
            field.Root.Position = new Vector3((float)(at.X - originX), 0, (float)(at.Y - originY));
            field.Lamps.AlbedoColor = night > 0.15 ? Colors.White : new Color(0.55f, 0.55f, 0.55f);
            field.Sock.Rotation = new Vector3(0, -(float)windAngle, -(float)Airfield.SockDroop(windStrength));
            if (camera is null) continue;
            double x = camera.Position.X + originX, y = camera.Position.Z + originY;
            var (px, py) = Airfield.Point(at, at.Length * 0.12);
            var white = Airfield.Papi(at, x, y, camera.Position.Y - (height(px, py) ?? 0));
            // the white boxes are on the far side from the runway
            for (var i = 0; i < 4; i++) field.Papi[i].MaterialOverride = white < 0 ? _off : i >= 4 - white ? _white : _red;
        }
    }

    // built around the start of the strip, so the whole field moves with the origin as one node
    private Field Build(AirStrip strip, Func<double, double, double?> height)
    {
        var root = new Node3D();
        Vector3 At(double x, double y, double above) => new((float)(x - strip.X), (float)((height(x, y) ?? 0) + above), (float)(y - strip.Y));
        MeshInstance3D Box(Node3D parent, Vector3 at, Vector3 size, Material material, float turn = 0)
        {
            var part = new MeshInstance3D { Mesh = _box, MaterialOverride = material, Position = at, Rotation = new Vector3(0, turn, 0), Scale = size };
            parent.AddChild(part);
            return part;
        }

        var along = -(float)strip.Heading;
        var glow = Flat(Colors.White);
        glow.VertexColorUseAsAlbedo = true;
        var lamps = Airfield.Lamps(strip);
        var many = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, UseColors = true, Mesh = _box, InstanceCount = lamps.Count };
        for (var i = 0; i < lamps.Count; i++)
        {
            var (x, y, colour) = lamps[i];
            many.SetInstanceTransform(i, new Transform3D(Basis.FromScale(new Vector3(0.45f, 0.5f, 0.45f)), At(x, y, 0.35)));
            many.SetInstanceColor(i, LampColours[(int)colour]);
        }
        root.AddChild(new MultiMeshInstance3D { Multimesh = many, MaterialOverride = glow });

        var paint = Flat(new Color(0.93f, 0.93f, 0.93f));
        foreach (var (x, y) in Airfield.Stripes(strip)) Box(root, At(x, y, 0.16), new Vector3(12, 0.04f, 0.5f), paint, along);

        var (wx, wy) = Airfield.Windsock(strip);
        Box(root, At(wx, wy, 3), new Vector3(0.16f, 6, 0.16f), _metal);
        var sock = new Node3D { Position = At(wx, wy, 6) };
        root.AddChild(sock);
        for (var i = 0; i < 4; i++)
            Box(sock, new Vector3(0.3f + i * 0.6f, 0, 0), new Vector3(0.6f, 0.75f - i * 0.12f, 0.75f - i * 0.12f), i % 2 == 0 ? _orange : _white);

        // no club flags along the real runway
        for (var i = 0; strip.Id != Airfield.Runway.Id && i < 4; i++)
        {
            var (x, y) = Airfield.Flag(strip, i);
            Box(root, At(x, y, 3.5), new Vector3(0.12f, 7, 0.12f), _metal);
            var cloth = Flat(FlagColours[i]);
            var flag = At(x, y, 6.2) + new Vector3(1.65f, 0, 0);
            Box(root, flag, new Vector3(3.2f, 1.2f, 0.04f), cloth);
            var name = _texts[new TextKey(strip.Id == "eelde" ? $"craft.airfield.eelde.{i}" : "craft.airfield.flag")];
            foreach (var side in (ReadOnlySpan<int>)[1, -1])
                root.AddChild(new WorldSign
                {
                    Text = name, FontSize = 64, PixelSize = 0.0042f, Modulate = new Color(0.08f, 0.12f, 0.17f), OutlineModulate = Colors.White, OutlineSize = 10,
                    Position = flag + new Vector3(0, 0, 0.04f * side), RotationDegrees = new Vector3(0, side > 0 ? 0 : 180, 0),
                });
        }

        var built = new Field { Strip = strip, Root = root, Sock = sock, Lamps = glow };
        for (var i = 0; i < 4; i++)
        {
            var (x, y) = Airfield.PapiBox(strip, i);
            Box(root, At(x, y, 0.35), new Vector3(0.24f, 0.7f, 0.24f), _metal);
            built.Papi[i] = Box(root, At(x, y, 0.9), new Vector3(1, 0.9f, 1.6f), _off, along);
        }
        return built;
    }
}

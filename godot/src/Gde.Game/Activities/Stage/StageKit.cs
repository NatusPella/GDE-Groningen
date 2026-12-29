using Gde.Game.Ui;
using Godot;

namespace Gde.Game.Activities.Stage;

/// <summary>A field laid on the map: its middle and the map direction of its X and Y axis.</summary>
public readonly record struct Field(double X, double Y, double Ex, double Ey, double Fx, double Fy)
{
    public static Field North(double x, double y) => new(x, y, 1, 0, 0, -1);
    public static Field South(double x, double y) => new(x, y, 1, 0, 0, 1);
    public static Field Turned(double x, double y, double angle) => new(x, y, Math.Cos(angle), Math.Sin(angle), -Math.Sin(angle), Math.Cos(angle));

    /// <summary>A field point as an offset from the middle, in scene axes.</summary>
    public Vector3 Offset(double x, double y, double height = 0) => new((float)(x * Ex + y * Fx), (float)height, (float)(x * Ey + y * Fy));

    /// <summary>A heading on the field as a heading on the map.</summary>
    public double Heading(double heading) =>
        Math.Atan2(Math.Cos(heading) * Ey + Math.Sin(heading) * Fy, Math.Cos(heading) * Ex + Math.Sin(heading) * Fx);
}

/// <summary>The few shapes every set is built from, with shared materials.</summary>
internal sealed class StageKit
{
    private readonly Dictionary<(Color, bool), StandardMaterial3D> _materials = [];
    private readonly BoxMesh _box = new() { Size = Vector3.One };
    private readonly CylinderMesh _cylinder = new() { TopRadius = 0.5f, BottomRadius = 0.5f, Height = 1, RadialSegments = 12, Rings = 1 };
    private readonly SphereMesh _sphere = new() { Radius = 0.5f, Height = 1, RadialSegments = 12, Rings = 6 };

    public StandardMaterial3D Material(Color colour, bool glow = false)
    {
        if (_materials.TryGetValue((colour, glow), out var material)) return material;
        material = new StandardMaterial3D { AlbedoColor = colour, Roughness = 0.9f, CullMode = BaseMaterial3D.CullModeEnum.Disabled };
        if (colour.A < 1) material.Transparency = BaseMaterial3D.TransparencyEnum.Alpha;
        if (glow) (material.EmissionEnabled, material.Emission) = (true, colour);
        return _materials[(colour, glow)] = material;
    }

    private MeshInstance3D Add(Node3D parent, Mesh mesh, Vector3 position, Vector3 scale, Color colour, bool glow)
    {
        var node = new MeshInstance3D { Mesh = mesh, MaterialOverride = Material(colour, glow), Position = position, Scale = scale };
        parent.AddChild(node);
        return node;
    }

    public MeshInstance3D Box(Node3D parent, Vector3 position, Vector3 size, Color colour, bool glow = false) =>
        Add(parent, _box, position, size, colour, glow);

    public MeshInstance3D Ball(Node3D parent, Vector3 position, float diameter, Color colour, bool glow = false) =>
        Add(parent, _sphere, position, Vector3.One * diameter, colour, glow);

    /// <summary>An upright cylinder; <paramref name="position"/> is its middle.</summary>
    public MeshInstance3D Post(Node3D parent, Vector3 position, float diameter, float height, Color colour, bool glow = false) =>
        Add(parent, _cylinder, position, new Vector3(diameter, height, diameter), colour, glow);

    /// <summary>A round bar from one point to another.</summary>
    public MeshInstance3D Bar(Node3D parent, Vector3 from, Vector3 to, float diameter, Color colour)
    {
        var along = to - from;
        var node = Post(parent, (from + to) / 2, diameter, 1, colour);
        var y = along.Normalized();
        var x = y.Cross(Mathf.Abs(y.Y) > 0.99f ? Vector3.Right : Vector3.Up).Normalized();
        node.Basis = new Basis(x * diameter, y * along.Length(), x.Cross(y) * diameter);
        return node;
    }

    /// <summary>Flat faces given as quads, four corners each.</summary>
    public MeshInstance3D Quads(Node3D parent, ReadOnlySpan<Vector3> corners, Color colour)
    {
        var tool = new SurfaceTool();
        tool.Begin(Mesh.PrimitiveType.Triangles);
        for (var i = 0; i + 3 < corners.Length; i += 4)
        {
            var normal = (corners[i + 2] - corners[i]).Cross(corners[i + 1] - corners[i]).Normalized();
            if (normal.Y < 0) normal = -normal;
            tool.SetNormal(normal);
            foreach (var k in (ReadOnlySpan<int>)[0, 1, 2, 0, 2, 3]) tool.AddVertex(corners[i + k]);
        }
        var node = new MeshInstance3D { Mesh = tool.Commit(), MaterialOverride = Material(colour) };
        parent.AddChild(node);
        return node;
    }

    /// <summary>A painted line on the floor.</summary>
    public void Line(Node3D parent, Vector3 from, Vector3 to, float width, Color colour)
    {
        var side = (to - from).Cross(Vector3.Up).Normalized() * width / 2;
        Quads(parent, [from - side, to - side, to + side, from + side], colour);
    }

    public Label3D Text(Node3D parent, Vector3 position, string text, float height, Color colour, bool billboard = true)
    {
        var label = new WorldSign
        {
            Text = text, Position = position, Modulate = colour, FontSize = 96, PixelSize = height / 96, OutlineSize = 12,
            Billboard = billboard ? BaseMaterial3D.BillboardModeEnum.Enabled : BaseMaterial3D.BillboardModeEnum.Disabled,
        };
        parent.AddChild(label);
        return label;
    }
}

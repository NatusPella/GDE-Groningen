using Gde.Game.Ui;
using Godot;

namespace Gde.Game.Folk;

/// <summary>Low-poly boxes and cylinders for the props of this folder.</summary>
internal static class Shapes
{
    private static readonly Dictionary<Color, StandardMaterial3D> Materials = [];

    public static StandardMaterial3D Paint(Color colour)
    {
        if (!Materials.TryGetValue(colour, out var material)) Materials[colour] = material = new StandardMaterial3D { AlbedoColor = colour, Roughness = 0.85f };
        return material;
    }

    public static MeshInstance3D Box(Node3D parent, Color colour, double sx, double sy, double sz, double x, double y, double z, double pitch = 0)
    {
        var mesh = new MeshInstance3D
        {
            Mesh = new BoxMesh { Size = new Vector3((float)sx, (float)sy, (float)sz) },
            Position = new Vector3((float)x, (float)y, (float)z), Rotation = new Vector3((float)pitch, 0, 0), MaterialOverride = Paint(colour),
        };
        parent.AddChild(mesh);
        return mesh;
    }

    public static MeshInstance3D Cylinder(Node3D parent, Color colour, double bottom, double top, double height, double x, double y, double z, int sides = 8)
    {
        var mesh = new MeshInstance3D
        {
            Mesh = new CylinderMesh { BottomRadius = (float)bottom, TopRadius = (float)top, Height = (float)height, RadialSegments = sides, Rings = 1 },
            Position = new Vector3((float)x, (float)y, (float)z), MaterialOverride = Paint(colour),
        };
        parent.AddChild(mesh);
        return mesh;
    }

    public static Label3D Words(Node3D parent, float height)
    {
        var label = new Ui.WorldMarker(0.006f)
        {
            Font = Ui.UiTheme.Condensed, FontSize = 48, PixelSize = 0.006f, OutlineSize = 18, Billboard = BaseMaterial3D.BillboardModeEnum.Enabled,
            Width = 520, AutowrapMode = TextServer.AutowrapMode.WordSmart, Position = new Vector3(0, height, 0), Visible = false,
        };
        parent.AddChild(label);
        return label;
    }
}

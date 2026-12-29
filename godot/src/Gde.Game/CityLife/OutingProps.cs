using Gde.Game.Ui;
using Gde.CityLife;
using Gde.Core;
using Gde.Game.VehicleModels;
using Godot;

namespace Gde.Game.CityLife;

/// <summary>The low-poly things of the outings, built from boxes and tubes; +x is the front of each.</summary>
internal static class OutingProps
{
    private static readonly Color Wood = new(0.42f, 0.29f, 0.17f), White = new(0.93f, 0.92f, 0.88f), Red = new(0.68f, 0.2f, 0.15f),
        Green = new(0.23f, 0.45f, 0.22f), Blue = new(0.18f, 0.44f, 0.69f), Brick = new(0.6f, 0.33f, 0.24f), Dark = new(0.2f, 0.2f, 0.22f),
        Brass = new(0.78f, 0.64f, 0.29f), Sand = new(0.85f, 0.75f, 0.52f);

    private static readonly Dictionary<Color, StandardMaterial3D> Paints = [];

    private static StandardMaterial3D Paint(Color color) =>
        Paints.TryGetValue(color, out var m) ? m : Paints[color] = new StandardMaterial3D { AlbedoColor = color, Roughness = 0.75f };

    private static void Box(this Node3D node, float x, float y, float z, float w, float h, float d, Color color, float turn = 0) =>
        node.AddChild(new MeshInstance3D
        {
            Mesh = new BoxMesh { Size = new Vector3(w, h, d) }, Position = new Vector3(x, y, z), MaterialOverride = Paint(color), Rotation = new Vector3(0, turn, 0),
        });

    private static void Tube(this Node3D node, float x, float y, float z, float top, float bottom, float h, Color color, int sides = 10) =>
        node.AddChild(new MeshInstance3D
        {
            Mesh = new CylinderMesh { TopRadius = top, BottomRadius = bottom, Height = h, RadialSegments = sides, Rings = 0 },
            Position = new Vector3(x, y, z), MaterialOverride = Paint(color),
        });

    private static void Sign(this Node3D node, string text, Vector3 at, float pixel = 0.006f) =>
        node.AddChild(new WorldSign
        {
            Text = text, Position = at, PixelSize = pixel, FontSize = 48, OutlineSize = 12, Billboard = BaseMaterial3D.BillboardModeEnum.FixedY,
            Modulate = new Color(1, 0.97f, 0.85f), OutlineModulate = new Color(0.1f, 0.18f, 0.12f),
        });

    public static Node3D Build(OutingKind kind, string name)
    {
        var node = new Node3D();
        var top = 3.2f;
        switch (kind)
        {
            case OutingKind.Tennis:
                node.Box(0, 0.02f, 0, 20, 0.04f, 10, new Color(0.62f, 0.3f, 0.22f));
                node.Box(0, 0.05f, 0, 0.1f, 0.02f, 10, White);
                node.Box(0, 0.5f, 0, 0.06f, 0.9f, 10, Dark);
                foreach (var x in (ReadOnlySpan<float>)[-10, 10]) node.Box(x, 1.2f, 0, 0.12f, 2.4f, 10, new Color(0.3f, 0.5f, 0.6f, 1));
                node.Box(8.8f, 0.6f, 0, 0.7f, 1.2f, 0.6f, Blue);
                break;
            case OutingKind.Boat:
                node.Box(4, 0.2f, 0, 8, 0.15f, 2, Wood);
                foreach (var x in (ReadOnlySpan<float>)[2, 5, 7.8f]) node.Tube(x, -0.4f, 0.9f, 0.1f, 0.1f, 1.4f, Dark);
                var sloop = ModelRegister.Vehicle("sloep", White, lights: VehicleLights.Off);
                (sloop.Position, sloop.Rotation) = (new Vector3(5, -0.05f, 2.4f), new Vector3(0, Mathf.Pi / 2, 0));
                node.AddChild(sloop);
                break;
            case OutingKind.Mill:
                node.Tube(0, 3.2f, 0, 2.2f, 3.6f, 6.4f, Brick, 8);
                node.Tube(0, 6.5f, 0, 4.4f, 4.4f, 0.2f, Wood, 8);
                node.Tube(0, 9.2f, 0, 1.6f, 2.2f, 5.4f, Dark, 8);
                node.Tube(0, 12.4f, 0, 0.1f, 1.8f, 1.2f, Green, 8);
                foreach (var turn in (ReadOnlySpan<float>)[0.6f, -0.97f])
                    node.AddChild(new MeshInstance3D { Mesh = new BoxMesh { Size = new Vector3(0.12f, 13, 0.9f) }, Position = new Vector3(2.4f, 10.5f, 0), Rotation = new Vector3(turn, 0, 0), MaterialOverride = Paint(White) });
                top = 4.2f;
                break;
            case OutingKind.Tower:
                var tower = new Node3D { Rotation = new Vector3(0.09f, 0, 0) };
                tower.Box(0, 8, 0, 4.6f, 16, 4.6f, Brick);
                tower.Box(0, 12, 0, 4.7f, 1.6f, 1.6f, Dark);
                tower.Tube(0, 19.4f, 0, 0.1f, 3.2f, 6.8f, Dark, 4);
                node.AddChild(tower);
                break;
            case OutingKind.Mound:
                node.Tube(0, 0.25f, 0, 6, 11, 1.1f, Green, 14);
                node.Box(1.4f, 1, 0, 0.1f, 1.4f, 0.1f, Wood);
                break;
            case OutingKind.Bell:
                foreach (var z in (ReadOnlySpan<float>)[-1.1f, 1.1f]) node.Box(0, 1.5f, z, 0.25f, 3, 0.25f, Wood);
                node.Box(0, 3.1f, 0, 1.2f, 0.2f, 2.8f, Red);
                node.Tube(0, 2.3f, 0, 0.18f, 0.55f, 0.8f, Brass);
                top = 4;
                break;
            case OutingKind.Cafe or OutingKind.Quiz:
                node.Box(-1.2f, 1.5f, 0, 0.3f, 3, 5, Brick);
                node.Box(-0.6f, 2.8f, 0, 1.6f, 0.12f, 5.2f, Green);
                node.Box(0.9f, 0.55f, 0, 0.7f, 1.1f, 2.6f, Wood);
                break;
            case OutingKind.Shop:
                node.Box(0.9f, 0.5f, 0, 0.8f, 1, 2.8f, Wood);
                foreach (var z in (ReadOnlySpan<float>)[-1.4f, 1.4f]) node.Box(0.4f, 1.3f, z, 0.1f, 2.6f, 0.1f, Wood);
                node.Box(0.4f, 2.6f, 0, 1.6f, 0.1f, 3.2f, Red);
                foreach (var z in (ReadOnlySpan<float>)[-0.8f, 0, 0.8f]) node.Tube(0.9f, 1.15f, z, 0.18f, 0.18f, 0.3f, z == 0 ? Brass : White);
                break;
            case OutingKind.Kiosk:
                node.Box(0, 0.05f, 0, 7, 0.06f, 7, Sand);
                node.Box(0.6f, 1.2f, -1.9f, 2.6f, 2.4f, 2.2f, White);
                node.Box(0.6f, 2.55f, -1.9f, 3.2f, 0.25f, 2.8f, Blue);
                node.Tube(0.5f, 1.1f, 1.5f, 0.05f, 0.05f, 2.2f, Wood);
                node.Tube(0.5f, 2.3f, 1.5f, 0.05f, 1.5f, 0.5f, Red);
                break;
            case OutingKind.Bikes:
                for (var i = -2; i <= 2; i++) node.Box(0, 0.45f, i * 0.6f, 1.6f, 0.1f, 0.06f, Dark);
                node.Box(-0.8f, 0.6f, 0, 0.08f, 1.2f, 3, Blue);
                top = 2;
                break;
        }
        node.Sign(name, new Vector3(0, top, 0));
        return node;
    }

    /// <summary>The signpost at the platform; each blade points the way of its place.</summary>
    public static Node3D Signpost(IEnumerable<(string Text, double Angle)> blades, WorldPos at)
    {
        var node = new Node3D();
        node.Tube(0, 1.4f, 0, 0.07f, 0.09f, 2.8f, Dark);
        var height = 2.6f;
        foreach (var (text, angle) in blades)
        {
            var turn = (float)-angle;
            var along = new Vector3(MathF.Cos((float)angle), 0, MathF.Sin((float)angle));
            node.Box(along.X * 0.8f, height, along.Z * 0.8f, 1.6f, 0.3f, 0.05f, White, turn);
            node.AddChild(new WorldSign
            {
                Text = text, Position = new Vector3(along.X * 0.8f, height, along.Z * 0.8f), Rotation = new Vector3(0, turn, 0),
                PixelSize = 0.0022f, FontSize = 48, Modulate = Dark, OutlineSize = 0, DoubleSided = true, RenderPriority = 1,
            });
            height -= 0.4f;
        }
        return node;
    }

    public static Node3D Egg()
    {
        var node = new Node3D();
        node.AddChild(new MeshInstance3D
        {
            Mesh = new SphereMesh { Radius = 0.28f, Height = 0.5f, RadialSegments = 10, Rings = 5 },
            MaterialOverride = new StandardMaterial3D { AlbedoColor = new Color(0.95f, 0.72f, 0.2f), Metallic = 0.7f, Roughness = 0.3f, EmissionEnabled = true, Emission = new Color(0.25f, 0.18f, 0.02f) },
        });
        return node;
    }
}

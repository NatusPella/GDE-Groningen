using Godot;

namespace Gde.Cutscenes;

/// <summary>Props and film sets built from boxes. Lengths run along +Z, the heading of a prop.</summary>
internal static class Shapes
{
    private static readonly Dictionary<Color, StandardMaterial3D> Materials = [];

    public static MeshInstance3D Box(Vector3 size, Vector3 at, Color colour)
    {
        if (!Materials.TryGetValue(colour, out var material)) Materials[colour] = material = new StandardMaterial3D { AlbedoColor = colour, Roughness = 0.9f };
        return new MeshInstance3D { Mesh = new BoxMesh { Size = size }, Position = at, MaterialOverride = material };
    }

    // the Wad is a surface of its own, not a heap of solids: north of the prop's origin lies the sea, as far as one sees
    private static Node3D Wad() => new MeshInstance3D
    {
        Mesh = new PlaneMesh { Size = new Vector2(30000, 19000), CenterOffset = new Vector3(0, 0, -5500), Material = new ShaderMaterial { Shader = GD.Load<Shader>("res://Cutscenes/wad.gdshader") } },
        CastShadow = GeometryInstance3D.ShadowCastingSetting.Off,
    };

    public static Node3D Prop(string kind, double[]? foot)
    {
        if (kind == "wadplaat") return Wad();
        var node = new Node3D();
        foreach (var part in PropShapes.Of(kind, foot) ?? [new Part(Solid.Box, 0.3f, 0.3f, 0.3f, 0, 0.15f, 0, 0xb39966)])
            node.AddChild(Mesh(part));
        return node;
    }

    private static MeshInstance3D Mesh(in Part part)
    {
        var (size, at, colour) = (new Vector3(part.W, part.H, part.L), new Vector3(part.X, part.Y, part.Z), new Color((uint)(part.Rgb << 8 | 0xff)));
        if (part.Solid == Solid.Box) return Box(size, at, colour);
        var mesh = Box(size, at, colour);
        switch (part.Solid)
        {
            case Solid.Ball: mesh.Mesh = new SphereMesh { Radius = part.W / 2, Height = part.H, RadialSegments = 10, Rings = 5 }; break;
            case Solid.Post: mesh.Mesh = new CylinderMesh { TopRadius = part.W / 2, BottomRadius = part.W / 2, Height = part.H, RadialSegments = 10, Rings = 0 }; break;
            case Solid.Wheel:
                mesh.Mesh = new CylinderMesh { TopRadius = part.H / 2, BottomRadius = part.H / 2, Height = part.W, RadialSegments = 12, Rings = 0 };
                mesh.Rotation = new Vector3(0, 0, Mathf.Pi / 2);
                break;
        }
        return mesh;
    }

    /// <summary>A room around <paramref name="floor"/> (x and z), large enough to hold every camera of the scene.</summary>
    public static Node3D Room(Rect2 floor, string set, float height = 2.9f)
    {
        var room = new Node3D();
        var def = PropShapes.Set(set);
        var centre = floor.GetCenter();
        var wall = new Color((uint)(def.Wall << 8 | 0xff));
        void Add(Vector3 size, Vector3 at, Color colour)
        {
            var box = Box(size, at, colour);
            box.CastShadow = GeometryInstance3D.ShadowCastingSetting.Off;
            room.AddChild(box);
        }
        Add(new Vector3(floor.Size.X, 0.1f, floor.Size.Y), new Vector3(centre.X, -0.05f, centre.Y), new Color((uint)(def.Floor << 8 | 0xff)));
        foreach (var x in new[] { floor.Position.X, floor.End.X }) Add(new Vector3(0.1f, height, floor.Size.Y), new Vector3(x, height / 2, centre.Y), wall);
        foreach (var z in new[] { floor.Position.Y, floor.End.Y }) Add(new Vector3(floor.Size.X, height, 0.1f), new Vector3(centre.X, height / 2, z), wall.Darkened(0.08f));
        Add(new Vector3(floor.Size.X, 0.1f, floor.Size.Y), new Vector3(centre.X, height + 0.05f, centre.Y), wall.Lightened(0.35f));
        if (def.Window) Add(new Vector3(1.4f, 1.0f, 0.02f), new Vector3(centre.X, 1.55f, floor.End.Y - 0.07f), new Color(0.75f, 0.85f, 0.95f));
        foreach (var (side, along, parts) in def.Fixtures)
        {
            // a fixture stands with its back to the wall and faces into the room
            var (spot, yaw) = side switch
            {
                0 => (new Vector3(floor.Position.X + floor.Size.X * along, 0, floor.End.Y - 0.35f), Mathf.Pi),
                1 => (new Vector3(floor.Position.X + 0.35f, 0, floor.Position.Y + floor.Size.Y * along), Mathf.Pi / 2),
                2 => (new Vector3(floor.End.X - 0.35f, 0, floor.Position.Y + floor.Size.Y * along), -Mathf.Pi / 2),
                _ => (new Vector3(floor.Position.X + floor.Size.X * along, 0, floor.Position.Y + 0.35f), 0f),
            };
            var fixture = new Node3D { Position = spot, Rotation = new Vector3(0, yaw, 0) };
            foreach (var part in parts) fixture.AddChild(Mesh(part));
            room.AddChild(fixture);
        }
        room.AddChild(new OmniLight3D { Position = new Vector3(centre.X, 2.5f, centre.Y), OmniRange = 9, LightEnergy = 0.8f, LightColor = new Color(1f, 0.9f, 0.75f) });
        return room;
    }
}

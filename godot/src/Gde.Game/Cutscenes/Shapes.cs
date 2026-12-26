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

    public static Node3D Prop(string kind, double[]? foot)
    {
        var node = new Node3D();
        void Add(float w, float h, float l, float y, Color colour, float x = 0, float z = 0) => node.AddChild(Box(new Vector3(w, h, l), new Vector3(x, y, z), colour));
        var dark = new Color(0.07f, 0.07f, 0.08f);
        switch (kind)
        {
            case "fiets":
                Add(0.06f, 0.65f, 0.65f, 0.33f, dark, z: 0.6f);
                Add(0.06f, 0.65f, 0.65f, 0.33f, dark, z: -0.6f);
                Add(0.07f, 0.07f, 1.2f, 0.6f, new Color(0.1f, 0.3f, 0.25f));
                Add(0.5f, 0.05f, 0.05f, 1.0f, dark, z: 0.5f);
                break;
            case "matras": Add(1.5f, 0.22f, 2.0f, 0.11f, new Color(0.85f, 0.83f, 0.75f)); break;
            case "duif": Add(0.16f, 0.16f, 0.3f, 0, new Color(0.55f, 0.57f, 0.62f)); Add(0.55f, 0.03f, 0.14f, 0.05f, new Color(0.45f, 0.47f, 0.52f)); break;
            case "tas" or "aktetas" or "koelbox": Add(0.4f, 0.3f, 0.18f, 0, new Color(0.35f, 0.22f, 0.12f)); break;
            case "koffer": Add(0.3f, 0.55f, 0.7f, 0.28f, new Color(0.45f, 0.12f, 0.12f)); break;
            case "doos" or "krat": Add(0.5f, 0.4f, 0.5f, 0.2f, new Color(0.65f, 0.5f, 0.3f)); break;
            case "klembord" or "briefje" or "map" or "kaart" or "tablet" or "pinpas": Add(0.22f, 0.02f, 0.3f, 0, new Color(0.93f, 0.92f, 0.86f)); break;
            case "radio": Add(0.4f, 0.24f, 0.14f, 0.12f, new Color(0.3f, 0.2f, 0.15f)); break;
            case "bord": Add(0.08f, 1.6f, 0.08f, 0.8f, dark); Add(0.9f, 0.6f, 0.06f, 1.7f, new Color(0.9f, 0.9f, 0.9f)); break;
            case "pinautomaat" or "automaat" or "zuil": Add(0.8f, 1.6f, 0.6f, 0.8f, new Color(0.2f, 0.35f, 0.5f)); Add(0.5f, 0.35f, 0.02f, 1.2f, dark, z: 0.31f); break;
            default:
                if (foot is null) Add(0.3f, 0.3f, 0.3f, 0.15f, new Color(0.7f, 0.6f, 0.4f));
                else
                {
                    var (length, width, height) = ((float)foot[0], (float)foot[1], (float)foot[2]);
                    var paint = kind switch { "politie" => new Color(0.9f, 0.9f, 0.92f), "trekker" => new Color(0.15f, 0.45f, 0.2f), "bakkie" => new Color(0.75f, 0.6f, 0.15f), _ => new Color(0.6f, 0.15f, 0.12f) };
                    Add(width, height * 0.45f, length, height * 0.35f, paint);
                    Add(width * 0.9f, height * 0.42f, length * 0.45f, height * 0.78f, paint.Darkened(0.3f), z: -length * 0.08f);
                    foreach (var x in new[] { -width / 2, width / 2 })
                        foreach (var z in new[] { -length * 0.32f, length * 0.32f }) Add(0.25f, 0.6f, 0.6f, 0.3f, dark, x, z);
                }
                break;
        }
        return node;
    }

    /// <summary>A room around <paramref name="floor"/> (x and z), large enough to hold every camera of the scene.</summary>
    public static Node3D Room(Rect2 floor, bool kitchen)
    {
        var room = new Node3D();
        const float height = 2.9f;
        var centre = floor.GetCenter();
        var wall = kitchen ? new Color(0.82f, 0.74f, 0.55f) : new Color(0.72f, 0.73f, 0.7f);
        void Add(Vector3 size, Vector3 at, Color colour)
        {
            var box = Box(size, at, colour);
            box.CastShadow = GeometryInstance3D.ShadowCastingSetting.Off;
            room.AddChild(box);
        }
        Add(new Vector3(floor.Size.X, 0.1f, floor.Size.Y), new Vector3(centre.X, -0.05f, centre.Y), new Color(0.45f, 0.3f, 0.18f));
        foreach (var x in new[] { floor.Position.X, floor.End.X }) Add(new Vector3(0.1f, height, floor.Size.Y), new Vector3(x, height / 2, centre.Y), wall);
        foreach (var z in new[] { floor.Position.Y, floor.End.Y }) Add(new Vector3(floor.Size.X, height, 0.1f), new Vector3(centre.X, height / 2, z), wall.Darkened(0.08f));
        Add(new Vector3(1.4f, 1.0f, 0.02f), new Vector3(centre.X, 1.55f, floor.End.Y - 0.07f), new Color(0.75f, 0.85f, 0.95f));
        room.AddChild(new OmniLight3D { Position = new Vector3(centre.X, 2.5f, centre.Y), OmniRange = 9, LightEnergy = 0.8f, LightColor = new Color(1f, 0.9f, 0.75f) });
        return room;
    }
}

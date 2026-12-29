using Godot;

namespace Gde.Game.Combat;

/// <summary>Low-poly weapons of boxes and cylinders (after models3d_weapons.js). The grip is at the origin, forward is +Z.</summary>
public static class WeaponModels
{
    private static readonly Color Wood = new("8a5a32"), Dark = new("26282c"), Metal = new("8d949c"), Red = new("c23b2b"),
        Yellow = new("e2b51f"), Green = new("2f8f5b"), Straw = new("c9a35a"), Toy = new("2aa9e0");

    private static readonly Dictionary<Color, StandardMaterial3D> Materials = [];

    public static Node3D Build(string weapon)
    {
        var root = new Node3D { Name = weapon };
        switch (weapon)
        {
            case "knuppel": Rod(root, 0.035, 0.05, -0.1, 0.35, Wood); Rod(root, 0.05, 0.065, 0.35, 0.75, Wood); break;
            case "hockeystick": Rod(root, 0.02, 0.02, -0.1, 0.9, Wood); Box(root, new(0.035, 0.07, 0.3), new(0, -0.1, 0.94), Red); break;
            case "bezem": Rod(root, 0.022, 0.022, -0.3, 1.0, Wood); Box(root, new(0.42, 0.1, 0.2), new(0, 0, 1.08), Straw); break;
            case "fietspomp": Rod(root, 0.04, 0.04, -0.05, 0.4, Red); Rod(root, 0.015, 0.015, 0.4, 0.6, Metal); Box(root, new(0.18, 0.04, 0.04), new(0, 0, 0.62), Dark); break;
            case "klomp": Box(root, new(0.14, 0.14, 0.3), new(0, 0, 0.14), Yellow); Box(root, new(0.1, 0.08, 0.12), new(0, -0.01, 0.34), Yellow); break;
            case "polsstok": Rod(root, 0.028, 0.028, -0.6, 2.6, Metal); Rod(root, 0.05, 0.05, 2.6, 2.7, Dark); break;
            case "frituurschep": Rod(root, 0.016, 0.016, -0.05, 0.5, Metal); Box(root, new(0.22, 0.03, 0.24), new(0, 0, 0.62), Metal); break;
            case "pistol": Grip(root); Box(root, new(0.05, 0.07, 0.26), new(0, 0.02, 0.09), Dark); break;
            case "revolver": Grip(root); Box(root, new(0.07, 0.08, 0.1), new(0, 0.02, 0.05), Metal); Rod(root, 0.018, 0.018, 0.1, 0.32, Metal); break;
            case "uzi": Grip(root); Box(root, new(0.06, 0.09, 0.3), new(0, 0.03, 0.08), Dark); Box(root, new(0.035, 0.18, 0.05), new(0, -0.12, 0.08), Dark); Rod(root, 0.016, 0.016, 0.23, 0.34, Metal); break;
            case "waterpistool": Grip(root); Box(root, new(0.07, 0.09, 0.26), new(0, 0.02, 0.09), Toy); Box(root, new(0.09, 0.1, 0.1), new(0, 0.11, 0.02), Yellow); break;
            case "shotgun": LongGun(root, 0.75, 0.028); break;
            case "jachtgeweer": LongGun(root, 0.95, 0.018); Rod(root, 0.028, 0.028, 0.05, 0.35, Dark, 0.11); break;
            case "karabijn": LongGun(root, 0.6, 0.018); Box(root, new(0.035, 0.14, 0.07), new(0, -0.07, 0.16), Dark); break;
            case "mitrailleur": LongGun(root, 0.8, 0.026); Box(root, new(0.12, 0.14, 0.16), new(0, -0.07, 0.18), Green); break;
            case "dubbelloops": LongGun(root, 0.7, 0.022); Box(root, new(0.03, 0.035, 0.6), new(0.045, 0.03, 0.42), Metal); break;
            case "carbidbus": Rod(root, 0.11, 0.11, 0, 0.34, Metal); Rod(root, 0.115, 0.115, 0.3, 0.34, Red); break;
            case "vuurwerk": Rod(root, 0.006, 0.006, -0.3, 0.25, Wood); Rod(root, 0.035, 0.035, 0.2, 0.42, Red); Rod(root, 0.035, 0.001, 0.42, 0.5, Yellow); break;
        }
        return root;
    }

    private static void Grip(Node3D root) => Box(root, new(0.04, 0.14, 0.06), new(0, -0.06, 0), Dark);

    private static void LongGun(Node3D root, double barrel, double radius)
    {
        Box(root, new(0.05, 0.1, 0.3), new(0, -0.03, -0.12), Wood);
        Box(root, new(0.06, 0.08, 0.3), new(0, 0.01, 0.15), Dark);
        Rod(root, radius, radius, 0.3, 0.3 + barrel, Metal, 0.03);
    }

    private static void Box(Node3D root, Vector3D size, Vector3D at, Color color) =>
        Part(root, new BoxMesh { Size = size.ToVector() }, at.ToVector(), color);

    private static void Rod(Node3D root, double fromRadius, double toRadius, double from, double to, Color color, double up = 0)
    {
        var mesh = new CylinderMesh { BottomRadius = (float)fromRadius, TopRadius = (float)toRadius, Height = (float)(to - from), RadialSegments = 7, Rings = 1 };
        var part = Part(root, mesh, new Vector3(0, (float)up, (float)((from + to) / 2)), color);
        part.RotationDegrees = new Vector3(90, 0, 0);
    }

    private static MeshInstance3D Part(Node3D root, Mesh mesh, Vector3 at, Color color)
    {
        if (!Materials.TryGetValue(color, out var material))
            Materials[color] = material = new StandardMaterial3D { AlbedoColor = color, Roughness = 0.6f };
        var part = new MeshInstance3D { Mesh = mesh, Position = at, MaterialOverride = material };
        root.AddChild(part);
        return part;
    }

    private readonly record struct Vector3D(double X, double Y, double Z)
    {
        public Vector3 ToVector() => new((float)X, (float)Y, (float)Z);
    }
}

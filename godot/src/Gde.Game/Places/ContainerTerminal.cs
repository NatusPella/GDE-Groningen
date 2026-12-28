using Gde.Places;
using Godot;

namespace Gde.Game.Places;

/// <summary>What stands on the terminal of M13 (containerterminal.js): containers, crane, reels, bollards, fence and light masts.</summary>
public sealed partial class ContainerTerminal : Node3D
{
    private const double Ax = ContainerYard.AnchorX, Ay = ContainerYard.AnchorY;
    private readonly Dictionary<int, StandardMaterial3D> _materials = [];
    private Func<double, double, double> _ground = null!;
    private Vector2 _origin = new(float.NaN, float.NaN);

    /// <summary>Built when somebody comes near and again when the origin of the world moves.</summary>
    public void Update(double x, double y, double originX, double originY, Func<double, double, double> ground)
    {
        var near = (x - Ax) * (x - Ax) + (y - Ay) * (y - Ay) < 600 * 600;
        Visible = near;
        var origin = new Vector2((float)originX, (float)originY);
        if (!near || origin == _origin) return;
        (_origin, _ground) = (origin, ground);
        foreach (var child in GetChildren()) child.QueueFree();
        foreach (var box in ContainerYard.Boxes)
        {
            var up = (float)(ContainerYard.BoxHeight * (box.Level + 0.5));
            Block(box.X, box.Y, up, new Vector3((float)box.Length, (float)ContainerYard.BoxHeight - 0.05f, (float)ContainerYard.BoxWidth), box.Colour);
            // the ribs of the sides
            for (var rib = -box.Length / 2 + 0.6; rib < box.Length / 2; rib += 1.2)
                Block(box.X + rib, box.Y, up, new Vector3(0.12f, (float)ContainerYard.BoxHeight - 0.3f, (float)ContainerYard.BoxWidth + 0.08f), box.Colour);
        }
        foreach (var (ax, ay, bx, by) in ContainerYard.Fences)
        {
            var length = Math.Sqrt((bx - ax) * (bx - ax) + (by - ay) * (by - ay));
            for (var at = 0.0; at <= length; at += 2.5)
                Block(ax + (bx - ax) * at / length, ay + (by - ay) * at / length, (float)ContainerYard.FenceHeight / 2,
                    new Vector3(0.1f, (float)ContainerYard.FenceHeight, 0.1f), 0x777d84);
            foreach (var rail in (ReadOnlySpan<float>)[1.1f, 2.05f])
                Block((ax + bx) / 2, (ay + by) / 2, rail, new Vector3(Math.Max(0.06f, (float)Math.Abs(bx - ax)), 0.06f, Math.Max(0.06f, (float)Math.Abs(by - ay))), 0x777d84);
        }
        // the harbour crane over the quay with its cage
        foreach (var (lx, ly) in (ReadOnlySpan<(double, double)>)[(7.5, 14), (14.5, 14), (7.5, 22), (14.5, 22)])
            Block(lx, ly, 7, new Vector3(0.5f, 14, 0.5f), 0xe0a821);
        Block(11, 18, 14.2f, new Vector3(8, 0.7f, 9), 0xe0a821);
        Block(2, 18, 15, new Vector3(24, 0.8f, 1.2f), 0xe0a821);
        Block(12.5, 18, 12.8f, new Vector3(2.4f, 2, 2.4f), 0x3a4a55);
        foreach (var (rx, ry, r) in (ReadOnlySpan<(double, double, double)>)[(16.5, 14.8, 1.6), (19, 11.5, 1.2)])
            Round(rx, ry, (float)r, (float)r, 0.9f, 0x8a6a3c, true);
        for (var by = -2.0; by <= 44; by += 9) Round(3.4, by, 0.35f, 0.28f, 0.6f, 0x2a2f36);
        foreach (var (mx, my) in (ReadOnlySpan<(double, double)>)[(31.5, -44), (31.5, -6), (5, 40)])
        {
            Block(mx, my, 6, new Vector3(0.25f, 12, 0.25f), 0x777d84);
            Block(mx, my, 12.2f, new Vector3(1.4f, 0.35f, 0.6f), 0xf4f0d8);
        }
    }

    private void Block(double x, double y, float height, Vector3 size, int colour) => Put(x, y, height, new BoxMesh { Size = size }, colour, default);

    private void Round(double x, double y, float bottom, float top, float height, int colour, bool lying = false) =>
        Put(x, y, lying ? bottom : height / 2, new CylinderMesh { BottomRadius = bottom, TopRadius = top, Height = height, RadialSegments = 10 },
            colour, lying ? new Vector3(Mathf.Pi / 2, 0, 0) : default);

    private void Put(double x, double y, float height, PrimitiveMesh mesh, int colour, Vector3 turn)
    {
        if (!_materials.TryGetValue(colour, out var material))
            _materials[colour] = material = new StandardMaterial3D { AlbedoColor = new Color((uint)(colour << 8 | 0xff)), Roughness = 0.85f };
        var at = new Vector3((float)(Ax + x - _origin.X), (float)(_ground(Ax + x, Ay + y) + height), (float)(Ay + y - _origin.Y));
        AddChild(new MeshInstance3D { Mesh = mesh, MaterialOverride = material, Position = at, Rotation = turn });
    }
}

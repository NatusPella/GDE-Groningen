using Gde.Economy;
using Godot;

namespace Gde.Game.Driving;

/// <summary>
/// The implements on the lift (#1885): one low-poly model per farm task with its moving parts, its fill level and its
/// broken state. Forward is +X, so everything lies at negative X behind the tractor.
/// </summary>
public partial class TractorGearView
{
    private sealed class Tool
    {
        public required Node3D Root;
        /// <summary>Turns with the PTO.</summary>
        public readonly List<Node3D> Rotors = [];
        /// <summary>Turns with the ground: discs and rollers.</summary>
        public readonly List<Node3D> Wheels = [];
        public Node3D? Heap;
        public CpuParticles3D? Spray, Grain;
        public Node3D? Pipe;
    }

    private static readonly StandardMaterial3D Steel = Paint("4a4d52"), Yellow = Paint("e0a82e"), Red = Paint("b8382c"), Green = Paint("3f7d3a"),
        Dark = Paint("25272b"), CombinePaint = Paint("c43d2b"), BeetPaint = Paint("d97f1e"), Grain = Paint("d9b24a"), Muck = Paint("5a4028"), Seed = Paint("c8a870");

    private static StandardMaterial3D Paint(string colour) => new() { AlbedoColor = new Color(colour), Roughness = 0.7f };

    private static Node3D Spinner(Node3D parent, Vector3 at, Mesh mesh, Material material, Vector3 lie)
    {
        // the outer node turns round its own Z (the axle), the mesh inside lies the right way
        var axle = new Node3D { Position = at };
        axle.AddChild(new MeshInstance3D { Mesh = mesh, MaterialOverride = material, Rotation = lie });
        parent.AddChild(axle);
        return axle;
    }

    private static CylinderMesh Disc(float radius, float thick) => new() { TopRadius = radius, BottomRadius = radius, Height = thick, RadialSegments = 8, Rings = 1 };

    // an open box with what is in it; the heap grows from the floor
    private static Node3D Bin(Node3D parent, Vector3 at, Vector3 size, Material walls, Material load)
    {
        parent.AddChild(Box(new Vector3(size.X, 0.08f, size.Z), at, walls));
        foreach (var side in (ReadOnlySpan<float>)[-1, 1])
        {
            parent.AddChild(Box(new Vector3(0.06f, size.Y, size.Z), at + new Vector3(side * size.X / 2, size.Y / 2, 0), walls));
            parent.AddChild(Box(new Vector3(size.X, size.Y, 0.06f), at + new Vector3(0, size.Y / 2, side * size.Z / 2), walls));
        }
        // scaled from the floor: the node sits on it and the box above the node
        var heap = new Node3D { Position = at };
        heap.AddChild(Box(new Vector3(size.X - 0.1f, size.Y * 1.1f, size.Z - 0.1f), new Vector3(0, size.Y * 0.55f, 0), load));
        parent.AddChild(heap);
        return heap;
    }

    private static CpuParticles3D Mist(Color colour, Vector3 at, Vector3 extents, float size, Vector3 gravity)
    {
        var material = new StandardMaterial3D
        {
            AlbedoColor = colour, Transparency = BaseMaterial3D.TransparencyEnum.Alpha, ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded,
            BillboardMode = BaseMaterial3D.BillboardModeEnum.Particles,
            // round and soft: the bare quad shows as a square
            AlbedoTexture = new GradientTexture2D
            {
                Gradient = new Gradient { Offsets = [0.45f, 1], Colors = [Colors.White, new Color(1, 1, 1, 0)] },
                Fill = GradientTexture2D.FillEnum.Radial, FillFrom = new Vector2(0.5f, 0.5f), FillTo = new Vector2(1, 0.5f), Width = 32, Height = 32,
            },
        };
        return new CpuParticles3D
        {
            Mesh = new QuadMesh { Size = new Vector2(size, size), Material = material }, Position = at, Amount = 60, Lifetime = 0.8, Emitting = false,
            EmissionShape = CpuParticles3D.EmissionShapeEnum.Box, EmissionBoxExtents = extents, Direction = Vector3.Down, Spread = 25,
            InitialVelocityMin = 0.4f, InitialVelocityMax = 1.2f, Gravity = gravity,
        };
    }

    // a wide deck with two turning discs behind the tractor
    private static Tool Mower()
    {
        var tool = new Tool { Root = new Node3D { Position = new Vector3(-0.75f, 0, 0) } };
        var root = tool.Root;
        root.AddChild(Box(new Vector3(0.9f, 0.18f, 2.8f), new Vector3(-0.6f, 0.02f, 0), Red));
        root.AddChild(Box(new Vector3(0.7f, 0.1f, 0.12f), new Vector3(-0.15f, 0.2f, 0), Dark));
        foreach (var side in (ReadOnlySpan<float>)[-0.7f, 0.7f])
        {
            var disc = new Node3D { Position = new Vector3(-0.6f, -0.14f, side) };
            disc.AddChild(new MeshInstance3D { Mesh = Disc(0.62f, 0.04f), MaterialOverride = Steel });
            disc.AddChild(Box(new Vector3(1.3f, 0.05f, 0.1f), Vector3.Zero, Yellow));
            root.AddChild(disc);
            tool.Rotors.Add(disc);
        }
        return tool;
    }

    // the moving head of a harvester and the tank that fills: an open rim on the roof of its body, in its own paint
    private static Tool HarvestHead(double length)
    {
        var tool = new Tool { Root = new Node3D() };
        var root = tool.Root;
        var beets = length > BeetLength;
        if (beets)
        {
            foreach (var side in (ReadOnlySpan<float>)[-0.8f, 0.8f])
            {
                var disc = new Node3D { Position = new Vector3((float)length - 0.1f, 0.3f, side) };
                disc.AddChild(new MeshInstance3D { Mesh = Disc(0.55f, 0.05f), MaterialOverride = Steel });
                disc.AddChild(Box(new Vector3(1.15f, 0.06f, 0.1f), new Vector3(0, 0.04f, 0), Dark));
                root.AddChild(disc);
                tool.Rotors.Add(disc);
            }
        }
        else
        {
            var reel = new Node3D { Position = new Vector3((float)length + 0.2f, 0.75f, 0) };
            for (var i = 0; i < 4; i++)
            {
                var angle = i * Mathf.Pi / 2;
                reel.AddChild(Box(new Vector3(0.07f, 0.07f, 4.7f), new Vector3(MathF.Cos(angle) * 0.45f, MathF.Sin(angle) * 0.45f, 0), Yellow));
            }
            foreach (var side in (ReadOnlySpan<float>)[-2.35f, 0, 2.35f])
            {
                reel.AddChild(Box(new Vector3(0.9f, 0.06f, 0.06f), new Vector3(0, 0, side), Dark));
                reel.AddChild(Box(new Vector3(0.06f, 0.9f, 0.06f), new Vector3(0, 0, side), Dark));
            }
            root.AddChild(reel);
            tool.Rotors.Add(reel);
        }
        // the roof of the model: its height, the middle from the back and the size (maaidorser and bietenrooier of the pack)
        var roof = beets ? new Vector3((float)length / 2 - 0.6f, 3.27f, 0) : new Vector3((float)length / 2 - 0.55f, 3.48f, 0);
        var size = beets ? new Vector3(3.6f, 0.36f, 2.4f) : new Vector3(2.3f, 0.34f, 1.7f);
        tool.Heap = Bin(root, roof, size, beets ? BeetPaint : CombinePaint, Grain);
        if (beets) return tool;
        var pipe = new Node3D { Position = new Vector3((float)length / 2 - 0.9f, 3.55f, 0) };
        pipe.AddChild(Box(new Vector3(4.6f, 0.3f, 0.3f), new Vector3(-2.3f, 0.1f, 0), CombinePaint));
        pipe.AddChild(Box(new Vector3(0.4f, 0.5f, 0.4f), new Vector3(-4.6f, -0.05f, 0), Dark));
        pipe.AddChild(tool.Grain = Mist(new Color(0.87f, 0.7f, 0.28f), new Vector3(-4.6f, -0.35f, 0), new Vector3(0.08f, 0.05f, 0.08f), 0.16f, new Vector3(0, -7, 0)));
        tool.Grain.Amount = 140;
        root.AddChild(tool.Pipe = pipe);
        return tool;
    }

    /// <summary>The implement of a task as it hangs on the lift, for a still on the farm screens.</summary>
    public static Node3D Model(FarmTask task) => Build(task).Root;

    private static Tool Build(FarmTask task)
    {
        var tool = new Tool { Root = new Node3D { Position = new Vector3(-0.75f, 0, 0) } };
        var root = tool.Root;
        void Add(float w, float h, float d, float x, float y, float z, Material m, float yaw = 0) =>
            root.AddChild(Box(new Vector3(w, h, d), new Vector3(x, y, z), m, yaw));
        switch (task)
        {
            case FarmTask.Plough:
                Add(2.2f, 0.12f, 0.12f, -0.9f, 0.25f, 0, Red, 0.5f);
                for (var i = 0; i < 4; i++)
                {
                    float x = -0.15f - i * 0.5f, z = -0.55f + i * 0.36f;
                    Add(0.08f, 0.45f, 0.08f, x, 0.05f, z, Red);
                    // the mouldboard, turned across the furrow
                    Add(0.6f, 0.28f, 0.05f, x - 0.15f, -0.18f, z, Steel, 0.7f);
                }
                break;
            case FarmTask.Cultivate:
                foreach (var x in (ReadOnlySpan<float>)[-0.2f, -0.7f]) Add(0.12f, 0.12f, 2.6f, x, 0.2f, 0, Yellow);
                for (var i = 0; i < 9; i++) Add(0.07f, 0.45f, 0.05f, i % 2 == 0 ? -0.2f : -0.7f, -0.05f, -1.2f + i * 0.3f, Dark);
                tool.Wheels.Add(Spinner(root, new Vector3(-1.15f, -0.05f, 0), Disc(0.22f, 2.6f), Steel, new Vector3(Mathf.Pi / 2, 0, 0)));
                break;
            case FarmTask.Sow:
                tool.Heap = Bin(root, new Vector3(-0.45f, 0.35f, 0), new Vector3(0.7f, 0.55f, 2.6f), Green, Seed);
                for (var i = 0; i < 8; i++)
                    tool.Wheels.Add(Spinner(root, new Vector3(-0.95f, -0.08f, -1.15f + i * 0.33f), Disc(0.2f, 0.05f), Steel, new Vector3(Mathf.Pi / 2, 0, 0)));
                break;
            case FarmTask.Fertilise:
                tool.Heap = Bin(root, new Vector3(-0.5f, 0.35f, 0), new Vector3(0.9f, 0.7f, 1.3f), Red, Muck);
                foreach (var side in (ReadOnlySpan<float>)[-0.35f, 0.35f])
                {
                    var disc = new Node3D { Position = new Vector3(-0.5f, 0.18f, side) };
                    disc.AddChild(new MeshInstance3D { Mesh = Disc(0.28f, 0.04f), MaterialOverride = Steel });
                    disc.AddChild(Box(new Vector3(0.52f, 0.06f, 0.05f), new Vector3(0, 0.04f, 0), Dark));
                    root.AddChild(disc);
                    tool.Rotors.Add(disc);
                }
                root.AddChild(tool.Spray = Mist(new Color(0.45f, 0.32f, 0.2f, 0.9f), new Vector3(-1, 0.15f, 0), new Vector3(0.4f, 0.05f, 2.2f), 0.09f, new Vector3(0, -3, 0)));
                break;
            case FarmTask.Harvest:
                // the lifter with its turning web and the bunker behind it
                Add(0.6f, 0.2f, 2.0f, -0.3f, 0, 0, Green);
                tool.Rotors.Add(Spinner(root, new Vector3(-0.35f, 0.2f, 0), Disc(0.2f, 1.9f), Dark, new Vector3(Mathf.Pi / 2, 0, 0)));
                tool.Heap = Bin(root, new Vector3(-1.35f, 0.15f, 0), new Vector3(1.3f, 0.75f, 1.9f), Green, Muck);
                break;
            case FarmTask.Spray:
                tool.Heap = Bin(root, new Vector3(-0.4f, 0.3f, 0), new Vector3(0.6f, 0.75f, 1.3f), Yellow, Paint("7fbf8a"));
                Add(0.08f, 0.08f, 9, -0.9f, 0.35f, 0, Steel);
                for (var i = 0; i < 13; i++) Add(0.05f, 0.16f, 0.05f, -0.9f, 0.23f, -4.4f + i * 0.73f, Dark);
                root.AddChild(tool.Spray = Mist(new Color(0.8f, 0.9f, 1, 0.45f), new Vector3(-0.9f, 0.15f, 0), new Vector3(0.1f, 0.02f, 4.4f), 0.16f, new Vector3(0, -2, 0)));
                break;
        }
        return tool;
    }
}

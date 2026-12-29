using Gde.Core;
using Godot;

namespace Gde.Game.SideJobs;

/// <summary>
/// Beside the beet heap: a weighbridge with its hut on one side of the way in and on the other a trailer that tips its
/// bed as the tractor comes (game/js/bietenhal.js). Only a picture, of the shift this player drives: nothing is solid
/// and nothing goes over the network.
/// </summary>
public sealed partial class HarvestYard : Node3D
{
    private const double Distance = 8.5, TipFrom = 45, TipTo = 14, TipAngle = 0.62;

    private Node3D? _bed;
    private double _raised;

    /// <summary>
    /// The place of one of the two, <paramref name="side"/> 1 or -1 of the way in from <paramref name="way"/> (radians
    /// on the map): turned a little where the first place is not free, and nothing where none is.
    /// </summary>
    public static (double X, double Y)? Plan(double heapX, double heapY, double way, int side, Func<double, double, bool> free)
    {
        foreach (var turn in (ReadOnlySpan<double>)[0, 0.35, -0.35, 0.7, -0.7])
        {
            var angle = way + side * Math.PI / 2 + turn;
            double x = heapX + Math.Cos(angle) * Distance, y = heapY + Math.Sin(angle) * Distance;
            if (free(x, y) && free(x + 4, y) && free(x - 4, y) && free(x, y + 4) && free(x, y - 4)) return (x, y);
        }
        return null;
    }

    /// <summary>How far the bed is up with the tractor this far from the heap, 0 to 1.</summary>
    public static double Raised(double distance)
    {
        var f = Math.Clamp((TipFrom - distance) / (TipFrom - TipTo), 0, 1);
        return f * f * (3 - 2 * f);
    }

    /// <summary>Stands the two beside the heap. Positions are relative to this node, which sits at the heap.</summary>
    public void Build(WorldPos heap, double way, Func<double, double, bool> free, Func<double, double, double> ground, string sign)
    {
        void Put(int side, Action<Node3D> make)
        {
            if (Plan(heap.X, heap.Y, way, side, free) is not var (x, y)) return;
            var node = new Node3D
            {
                Position = new Vector3((float)(x - heap.X), (float)ground(x, y), (float)(y - heap.Y)),
                Rotation = new Vector3(0, -(float)way, 0),
            };
            AddChild(node);
            make(node);
        }
        Put(1, node => Bridge(node, sign));
        Put(-1, Trailer);
    }

    /// <summary>The bed follows how near the tractor is, slowly.</summary>
    public void Tip(double distance, double delta)
    {
        if (_bed is null) return;
        _raised += (Raised(distance) - _raised) * Math.Min(1, delta * 0.8);
        _bed.Rotation = new Vector3(0, 0, (float)(_raised * TipAngle));
    }

    private static readonly Dictionary<uint, StandardMaterial3D> Paints = [];

    private static StandardMaterial3D Paint(string colour)
    {
        var c = new Color(colour);
        if (!Paints.TryGetValue(c.ToRgba32(), out var material)) Paints[c.ToRgba32()] = material = new StandardMaterial3D { AlbedoColor = c };
        return material;
    }

    private static void Box(Node3D on, float w, float h, float d, string colour, float x, float y, float z) =>
        on.AddChild(new MeshInstance3D { Mesh = new BoxMesh { Size = new Vector3(w, h, d) }, MaterialOverride = Paint(colour), Position = new Vector3(x, y, z) });

    // a flat deck in the ground with yellow edges, the hut with its window to the deck, and the sign
    private static void Bridge(Node3D node, string sign)
    {
        Box(node, 7, 0.14f, 3.1f, "6e7378", 0, 0.07f, 0);
        Box(node, 6.6f, 0.06f, 2.7f, "8a9096", 0, 0.17f, 0);
        foreach (var s in (ReadOnlySpan<float>)[-1, 1]) Box(node, 7.2f, 0.18f, 0.1f, "d8c23a", 0, 0.28f, s * 1.6f);
        Box(node, 2.2f, 2.2f, 2, "b8b0a0", -1.2f, 1.1f, 2.9f);
        Box(node, 2.4f, 0.12f, 2.2f, "6f4d2a", -1.2f, 2.26f, 2.9f);
        Box(node, 1, 0.8f, 0.04f, "9fd0e0", -1.2f, 1.45f, 1.88f);
        Box(node, 0.1f, 2.4f, 0.1f, "777d88", 2.2f, 1.2f, 2.2f);
        Box(node, 2.2f, 0.75f, 0.06f, "f0ede4", 2.2f, 2.3f, 2.2f);
        foreach (var (z, yaw) in ((float, float)[])[(2.16f, Mathf.Pi), (2.24f, 0)])
            node.AddChild(new Ui.WorldSign
            {
                Text = sign, Position = new Vector3(2.2f, 2.3f, z), Rotation = new Vector3(0, yaw, 0), Modulate = new Color("2f6a3a"),
                PixelSize = 0.004f, FontSize = 52, DoubleSided = false,
            });
    }

    // a chassis on three axles with a bed full of beets that tips about its hinge at the back
    private void Trailer(Node3D node)
    {
        Box(node, 6.2f, 0.18f, 2.1f, "3a3f46", 0, 0.62f, 0);
        foreach (var x in (ReadOnlySpan<float>)[-2.8f, -1.7f, -0.6f])
            foreach (var s in (ReadOnlySpan<float>)[-1, 1])
                node.AddChild(new MeshInstance3D
                {
                    Mesh = new CylinderMesh { TopRadius = 0.5f, BottomRadius = 0.5f, Height = 0.3f, RadialSegments = 12, Rings = 0 },
                    MaterialOverride = Paint("1d1f21"), Position = new Vector3(x, 0.5f, s), Rotation = new Vector3(Mathf.Pi / 2, 0, 0),
                });
        Box(node, 0.9f, 0.4f, 0.5f, "777d88", 3.2f, 0.7f, 0);
        _bed = new Node3D { Position = new Vector3(-3, 0.75f, 0) };
        node.AddChild(_bed);
        Box(_bed, 5.8f, 0.1f, 2.2f, "c8782a", 2.9f, 0.05f, 0);
        foreach (var s in (ReadOnlySpan<float>)[-1, 1]) Box(_bed, 5.8f, 0.9f, 0.08f, "c8782a", 2.9f, 0.5f, s * 1.1f);
        Box(_bed, 0.08f, 0.9f, 2.2f, "c8782a", 5.8f, 0.5f, 0);
        for (var i = 0; i < 14; i++)
        {
            var radius = 0.26f + i % 3 * 0.04f;
            _bed.AddChild(new MeshInstance3D
            {
                Mesh = new SphereMesh { Radius = radius, Height = radius * 2, RadialSegments = 6, Rings = 3 },
                MaterialOverride = Paint(i % 2 == 1 ? "b89a6a" : "a88858"),
                Position = new Vector3(0.7f + i % 7 * 0.7f, 0.32f + i / 7 * 0.22f, (i * 37 % 17 - 8) * 0.1f),
            });
        }
    }
}

using Gde.Core;
using Gde.Game.Province;
using Gde.Traffic;
using Gde.World;
using Godot;

namespace Gde.Game.Street;

/// <summary>
/// The traffic lights and stop lines near the camera, in the colour the traffic sees (game/js/trafficlights.js). A car
/// post has the main head, the low repeater, a white band and, over a main road, a mast arm; a left turn of its own
/// has an arrow head. Cyclists and pedestrians have their own posts with a push button. The posts stand where
/// <see cref="SignalPlacement"/> puts them: on the pictured spot, else right of the stop line.
/// </summary>
public sealed partial class SignalLamps(Func<double, double, double> ground, Func<double, double, bool> paved, Func<double, double, bool> loaded, string? pictures = null) : Node3D
{
    private const double Reach = 220;
    private const int Most = 1024;
    private const float ArmHigh = 4.9f;
    // the face of a post looks at the traffic, so the road (the left of the traffic) is at -X of the post
    private const float Side = -1;

    private static readonly Color Grey = new(0.56f, 0.57f, 0.58f), Black = new(0.09f, 0.1f, 0.11f), White = new(0.93f, 0.93f, 0.91f),
        Yellow = new(0.93f, 0.7f, 0.06f), Sign = new(0.12f, 0.31f, 0.6f), Paint = new(0.91f, 0.9f, 0.88f);

    private MultiMesh _cars = null!, _bikes = null!, _walkers = null!, _arms = null!, _leftHeads = null!, _sideArrows = null!, _paint = null!, _lamps = null!, _arrows = null!;
    private TrafficNetwork? _built;
    private IReadOnlyList<PicturedThing>? _pictured;
    private List<SignalPost> _posts = [];
    private List<StopLine> _lines = [];
    private readonly List<(SignalPost Post, float Height)> _near = [];
    private readonly List<(StopLine Line, float Height)> _nearLines = [];
    private (double X, double Y, double OriginX, double OriginY) _placed = (double.NaN, 0, 0, 0);

    /// <summary>The posts of the whole network now drawn.</summary>
    public IReadOnlyList<SignalPost> Posts => _posts;

    public override void _Ready()
    {
        _cars = Many(CarPost());
        _bikes = Many(BikePost());
        _walkers = Many(PedestrianPost());
        _arms = Many(ProvinceMeshes.Box((new(2.2f * Side, ArmHigh + 0.55f, -0.04f), new(4.4f, 0.12f, 0.12f), Grey), (new(0, 4.6f, -0.04f), new(0.1f, 1.8f, 0.1f), Grey), Head(4.0f * Side, ArmHigh, 0)[0], Head(4.0f * Side, ArmHigh, 0)[1]));
        _leftHeads = Many(ProvinceMeshes.Box((new(2.2f * Side, ArmHigh + 0.45f, 0), new(0.06f, 0.2f, 0.06f), Grey), Head(2.2f * Side, ArmHigh - 0.1f, 0)[0], Head(2.2f * Side, ArmHigh - 0.1f, 0)[1]));
        // the arrow lamp beside the main head, on a post without an arm
        _sideArrows = Many(ProvinceMeshes.Box((new(-0.34f, 3.09f, 0), new(0.3f, 0.34f, 0.2f), Black)));
        _paint = Many(ProvinceMeshes.Box((new(0, 0, 0), new(1, 0.012f, 0.35f), Paint)));
        var lit = new StandardMaterial3D { ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded, VertexColorUseAsAlbedo = true, CullMode = BaseMaterial3D.CullModeEnum.Disabled };
        _lamps = Lit(new SphereMesh { Radius = 0.1f, Height = 0.2f, RadialSegments = 12, Rings = 6, Material = lit });
        _arrows = Lit(Arrow(lit));
    }

    private MultiMesh Add(MultiMesh many)
    {
        AddChild(new MultiMeshInstance3D { Multimesh = many, CustomAabb = new Aabb(new Vector3(-5000, -50, -5000), new Vector3(10000, 500, 10000)), CastShadow = GeometryInstance3D.ShadowCastingSetting.Off });
        return many;
    }

    private MultiMesh Many(Mesh mesh) => Add(new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, Mesh = mesh, InstanceCount = Most, VisibleInstanceCount = 0 });

    private MultiMesh Lit(Mesh mesh) => Add(new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, UseColors = true, Mesh = mesh, InstanceCount = Most * 8, VisibleInstanceCount = 0 });

    // the tiles bring no lights of their own any more
    public void Add(object cell, double x, double y, InstanceKind kind, Instance[] items) { }

    public void Remove(object cell) { }

    // a black head with three hooded dark lenses, its face towards +Z; top lens at high + 0.3
    private static (Vector3, Vector3, Color)[] Head(float x, float high, float z) =>
    [
        (new(x, high, z), new(0.34f, 0.98f, 0.22f), Black),
        (new(x, high + 0.47f, z + 0.14f), new(0.26f, 0.03f, 0.14f), Black),
    ];

    private static ArrayMesh CarPost()
    {
        var parts = new List<(Vector3, Vector3, Color)>
        {
            (new(0, 1.7f, -0.04f), new(0.12f, 3.4f, 0.12f), Grey),
            (new(0, 2.55f, -0.04f), new(0.14f, 0.3f, 0.14f), White),
            // the backing plate with its white edge round the main head
            (new(0, 3.4f, -0.1f), new(0.56f, 1.2f, 0.03f), White), (new(0, 3.4f, -0.085f), new(0.5f, 1.14f, 0.03f), Black),
            // the low repeater for who stands at the line
            (new(0, 1.35f, 0.03f), new(0.2f, 0.52f, 0.14f), Black),
            // the pedestrian head on the road side of the post, looking across
            (new(-0.12f, 2.3f, -0.04f), new(0.12f, 0.46f, 0.18f), Black),
        };
        parts.AddRange(Head(0, 3.4f, 0));
        for (var i = 0; i < 3; i++) parts.Add((new(0, 3.86f - i * 0.31f, 0.16f), new(0.26f, 0.025f, 0.1f), Black));
        return ProvinceMeshes.Box([.. parts]);
    }

    private static ArrayMesh BikePost() => ProvinceMeshes.Box(
        (new(0, 1.05f, -0.03f), new(0.09f, 2.1f, 0.09f), Grey), (new(0, 1.95f, 0.02f), new(0.2f, 0.56f, 0.14f), Black),
        // the push button box with its yellow front, and the blue bicycle plate
        (new(0, 1.05f, 0.07f), new(0.16f, 0.22f, 0.1f), Yellow), (new(0, 1.03f, 0.13f), new(0.05f, 0.05f, 0.03f), Black),
        (new(0, 2.42f, 0.02f), new(0.3f, 0.3f, 0.02f), Sign), (new(-0.06f, 2.39f, 0.035f), new(0.08f, 0.08f, 0.01f), White), (new(0.06f, 2.39f, 0.035f), new(0.08f, 0.08f, 0.01f), White), (new(0, 2.45f, 0.035f), new(0.13f, 0.02f, 0.01f), White));

    private static ArrayMesh PedestrianPost() => ProvinceMeshes.Box(
        (new(0, 1.3f, -0.03f), new(0.09f, 2.6f, 0.09f), Grey), (new(0, 2.4f, 0.03f), new(0.24f, 0.5f, 0.14f), Black),
        (new(0, 1.05f, 0.07f), new(0.16f, 0.22f, 0.1f), Yellow), (new(0, 1.03f, 0.13f), new(0.05f, 0.05f, 0.03f), Black));

    // a flat arrow in the X-Y plane pointing to -X (the left of who looks at the face +Z is -X)
    private static ArrayMesh Arrow(Material material)
    {
        var surface = new SurfaceTool();
        surface.Begin(Mesh.PrimitiveType.Triangles);
        foreach (var p in (ReadOnlySpan<Vector2>)[new(-0.11f, 0), new(-0.01f, 0.1f), new(-0.01f, -0.1f),
            new(-0.01f, 0.04f), new(0.1f, 0.04f), new(0.1f, -0.04f), new(-0.01f, 0.04f), new(0.1f, -0.04f), new(-0.01f, -0.04f)])
        {
            surface.SetColor(Colors.White);
            surface.AddVertex(new Vector3(p.X, p.Y, 0));
        }
        var mesh = surface.Commit();
        mesh.SurfaceSetMaterial(0, material);
        return mesh;
    }

    /// <param name="time">The clock of the traffic, seconds: the same on host and guest.</param>
    public void UpdateFrame(TrafficNetwork network, double time, double originX, double originY, double focusX, double focusY)
    {
        if (_built != network && Loaded(network))
        {
            _pictured ??= pictures is not null && System.IO.File.Exists(pictures) ? StreetPictureData.Read(pictures) : [];
            (_posts, _lines) = SignalPlacement.Plan(network, _pictured, paved);
            (_built, _placed) = (network, (double.NaN, 0, 0, 0));
        }
        // until the ground under a new network is in, the lights of the old one stay
        if (_built is null) return;
        network = _built;
        if (double.IsNaN(_placed.X) || originX != _placed.OriginX || originY != _placed.OriginY || Math.Abs(focusX - _placed.X) + Math.Abs(focusY - _placed.Y) > 25)
            Stand(network, originX, originY, focusX, focusY);
        var (lamps, arrows) = (0, 0);
        foreach (var (post, height) in _near)
        {
            var at = At(post.X, post.Y, height, post.Fx, post.Fy, originX, originY);
            switch (post.Kind)
            {
                case SignalPostKind.Pedestrian:
                    var walk = network.Signals.PedestrianColour(post.Controller, time);
                    Lens(ref lamps, at, new(0, walk == SignalColour.Green ? 2.28f : 2.52f, 0.11f), 0.75f, walk);
                    break;
                case SignalPostKind.Bike:
                    var bike = network.Signals.Colour(post.Edge, time, VehicleKind.Bike);
                    Lens(ref lamps, at, new(0, 2.12f - Step(bike) * 0.17f, 0.09f), 0.65f, bike);
                    break;
                default:
                    var colour = network.Signals.Colour(post.Edge, time);
                    Lens(ref lamps, at, new(0, 3.71f - Step(colour) * 0.31f, 0.12f), 1.1f, colour);
                    Lens(ref lamps, at, new(0, 1.51f - Step(colour) * 0.16f, 0.1f), 0.6f, colour);
                    var people = network.Signals.PedestrianColour(post.Controller, time);
                    Lens(ref lamps, at, new(-0.17f, people == SignalColour.Green ? 2.18f : 2.42f, -0.04f), 0.6f, people);
                    var armed = Armed(network, post);
                    if (armed) Lens(ref lamps, at, new(4.0f * Side, ArmHigh + 0.31f - Step(colour) * 0.31f, 0.12f), 1.1f, colour);
                    if (!network.Signals.HasLeftArrow(post.Edge)) break;
                    var left = network.Signals.Colour(post.Edge, time, VehicleKind.Car, true);
                    _arrows.SetInstanceTransform(arrows, at * new Transform3D(Basis.Identity, armed
                        ? new Vector3(2.2f * Side, ArmHigh + 0.21f - Step(left) * 0.31f, 0.12f) : new Vector3(-0.34f, 3.09f, 0.11f)));
                    _arrows.SetInstanceColor(arrows++, Colour(left));
                    break;
            }
        }
        _lamps.VisibleInstanceCount = lamps;
        _arrows.VisibleInstanceCount = arrows;
    }

    // planning looks at the road under every post: all tiles are asked for at once, none is waited for
    private bool Loaded(TrafficNetwork network)
    {
        var ready = true;
        foreach (var at in network.Signals.Controllers) ready &= loaded(at.X, at.Y);
        return ready;
    }

    // over a main road the post carries an arm with a head above the lane; the arm reaches from the kerb to the left of the traffic
    private static bool Armed(TrafficNetwork network, SignalPost post) => post.Kind == SignalPostKind.Car && network.RoadRank(post.Edge) >= 3;

    private void Stand(TrafficNetwork network, double originX, double originY, double focusX, double focusY)
    {
        _placed = (focusX, focusY, originX, originY);
        _near.Clear();
        _nearLines.Clear();
        var counts = new int[7];
        foreach (var found in _posts)
        {
            if (Math.Abs(found.X - focusX) > Reach || Math.Abs(found.Y - focusY) > Reach || _near.Count == Most) continue;
            var post = found;
            var height = (float)ground(post.X, post.Y);
            _near.Add((post, height));
            var at = At(post.X, post.Y, height, post.Fx, post.Fy, originX, originY);
            var (many, slot) = post.Kind switch { SignalPostKind.Car => (_cars, 0), SignalPostKind.Bike => (_bikes, 1), _ => (_walkers, 2) };
            many.SetInstanceTransform(counts[slot]++, at);
            if (!Armed(network, post))
            {
                if (post.Kind == SignalPostKind.Car && network.Signals.HasLeftArrow(post.Edge)) _sideArrows.SetInstanceTransform(counts[6]++, at);
                continue;
            }
            _arms.SetInstanceTransform(counts[3]++, at);
            if (network.Signals.HasLeftArrow(post.Edge)) _leftHeads.SetInstanceTransform(counts[4]++, at);
        }
        foreach (var line in _lines)
        {
            if (Math.Abs(line.X - focusX) > Reach || Math.Abs(line.Y - focusY) > Reach || counts[5] == Most) continue;
            // across the lane
            var at = At(line.X, line.Y, (float)ground(line.X, line.Y) + 0.05f, -line.Ux, -line.Uy, originX, originY);
            _paint.SetInstanceTransform(counts[5]++, new Transform3D(at.Basis * Basis.FromScale(new Vector3(line.Bike ? 1.5f : 3.0f, 1, 1)), at.Origin));
        }
        (_cars.VisibleInstanceCount, _bikes.VisibleInstanceCount, _walkers.VisibleInstanceCount) = (counts[0], counts[1], counts[2]);
        (_arms.VisibleInstanceCount, _leftHeads.VisibleInstanceCount, _paint.VisibleInstanceCount) = (counts[3], counts[4], counts[5]);
        _sideArrows.VisibleInstanceCount = counts[6];
    }

    // the face (+Z) looks along (fx, fy) of the world
    private static Transform3D At(double x, double y, float height, double fx, double fy, double originX, double originY) =>
        new(new Basis(Vector3.Up, (float)Math.Atan2(fx, fy)), new Vector3((float)(x - originX), height, (float)(y - originY)));

    private static int Step(SignalColour lit) => lit switch { SignalColour.Red => 0, SignalColour.Yellow => 1, _ => 2 };

    private static Color Colour(SignalColour lit) => lit switch
    {
        SignalColour.Red => new Color(1, 0.12f, 0.08f),
        SignalColour.Yellow => new Color(1, 0.72f, 0.05f),
        _ => new Color(0.1f, 1, 0.45f),
    };

    private void Lens(ref int count, Transform3D at, Vector3 place, float size, SignalColour lit)
    {
        if (count == Most * 8) return;
        _lamps.SetInstanceTransform(count, new Transform3D(at.Basis * Basis.FromScale(new Vector3(size, size, size * 0.3f)), at * place));
        _lamps.SetInstanceColor(count++, Colour(lit));
    }
}

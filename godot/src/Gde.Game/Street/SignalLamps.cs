using Gde.Core;
using Gde.Traffic;
using Gde.World;
using Godot;

namespace Gde.Game.Street;

/// <summary>
/// The lit lamp of every traffic light near the camera, in the colour the traffic sees. The tiles bring the
/// mapped poles; a stop line without one near gets a pole of its own (game/js/trafficlights.js), or the traffic
/// would wait for nothing.
/// </summary>
public sealed partial class SignalLamps(Func<double, double, double> ground) : MultiMeshInstance3D
{
    private const double Reach = 160, PoleToLine = 30, Mapped = 12, Kerb = 4.2;
    private const int Most = 256;

    private sealed class Pole
    {
        public double X, Y;
        public float Height, Scale, Yaw;
        public int Edge = -1;
        public TrafficNetwork? Matched;
    }

    private readonly Dictionary<object, List<Pole>> _cells = [];
    private readonly List<Pole> _own = [];
    private MultiMesh _posts = null!;
    private TrafficNetwork? _built;
    private bool _stale;
    private int _lit, _standing;

    public override void _Ready()
    {
        Multimesh = new MultiMesh
        {
            TransformFormat = MultiMesh.TransformFormatEnum.Transform3D,
            UseColors = true,
            // a round lens, its flat side along +Z
            Mesh = new SphereMesh
            {
                Radius = 0.085f, Height = 0.17f, RadialSegments = 12, Rings = 6,
                Material = new StandardMaterial3D { ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded, VertexColorUseAsAlbedo = true },
            },
            InstanceCount = Most * 2,
            VisibleInstanceCount = 0,
        };
        CustomAabb = new Aabb(new Vector3(-5000, -50, -5000), new Vector3(10000, 500, 10000));
        CastShadow = ShadowCastingSetting.Off;
        _posts = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, Mesh = Props.Create(InstanceKind.TrafficLight), InstanceCount = Most, VisibleInstanceCount = 0 };
        AddChild(new MultiMeshInstance3D { Multimesh = _posts, CustomAabb = CustomAabb });
    }

    /// <summary>The traffic light instances of one cell of a tile, placed at (x, y).</summary>
    public void Add(object cell, double x, double y, InstanceKind kind, Instance[] items)
    {
        if (kind != InstanceKind.TrafficLight) return;
        _cells[cell] = [.. items.Select(i => new Pole { X = x + i.X, Y = y + i.Z, Height = i.Y, Scale = Math.Clamp(i.Scale, 0.25f, 3), Yaw = i.Yaw })];
        _stale = true;
    }

    public void Remove(object cell) => _stale |= _cells.Remove(cell);

    /// <param name="time">The clock of the traffic, seconds.</param>
    public void UpdateFrame(TrafficNetwork network, double time, double originX, double originY, double focusX, double focusY)
    {
        if (_built != network || _stale) Build(network);
        (_lit, _standing) = (0, 0);
        foreach (var poles in _cells.Values)
            foreach (var pole in poles)
            {
                if (Math.Abs(pole.X - focusX) > Reach || Math.Abs(pole.Y - focusY) > Reach) continue;
                if (pole.Matched != network) (pole.Matched, pole.Edge) = (network, Match(network, pole));
                Light(pole, network, time, originX, originY);
            }
        foreach (var pole in _own)
        {
            if (_standing == Most || Math.Abs(pole.X - focusX) > Reach || Math.Abs(pole.Y - focusY) > Reach) continue;
            _posts.SetInstanceTransform(_standing++, At(pole, originX, originY));
            Light(pole, network, time, originX, originY);
        }
        Multimesh.VisibleInstanceCount = _lit;
        _posts.VisibleInstanceCount = _standing;
    }

    private static Transform3D At(Pole pole, double originX, double originY) =>
        new(new Basis(Vector3.Up, pole.Yaw) * Basis.FromScale(Vector3.One * pole.Scale),
            new Vector3((float)(pole.X - originX), pole.Height, (float)(pole.Y - originY)));

    private void Light(Pole pole, TrafficNetwork network, double time, double originX, double originY)
    {
        if (_lit > Most * 2 - 2) return;
        // a pole without a stop line on this map blinks amber, as a switched off light does
        var blink = time % 1 < 0.5 ? SignalColour.Yellow : (SignalColour?)null;
        var at = At(pole, originX, originY);
        // the head for the cars, and the small one under it for the cyclists, who get their own phase
        if ((pole.Edge >= 0 ? network.Signals.Colour(pole.Edge, time) : blink) is { } cars) Lens(at, cars, 3.62f, 0.26f, 0.135f, 1);
        if ((pole.Edge >= 0 ? network.Signals.Colour(pole.Edge, time, VehicleKind.Bike) : blink) is { } bikes) Lens(at, bikes, 1.62f, 0.14f, 0.12f, 0.55f);
    }

    private void Lens(Transform3D at, SignalColour lit, float top, float apart, float front, float size)
    {
        var (step, paint) = lit switch
        {
            SignalColour.Red => (0, new Color(1, 0.12f, 0.08f)),
            SignalColour.Yellow => (1, new Color(1, 0.72f, 0.05f)),
            _ => (2, new Color(0.1f, 1, 0.45f)),
        };
        Multimesh.SetInstanceTransform(_lit, new Transform3D(at.Basis * Basis.FromScale(new Vector3(size, size, size * 0.3f)), at * new Vector3(0, top - step * apart, front)));
        Multimesh.SetInstanceColor(_lit, paint);
        _lit++;
    }

    // a pole right of every stop line that has no mapped one
    private void Build(TrafficNetwork network)
    {
        (_built, _stale) = (network, false);
        _own.Clear();
        var signals = network.Signals;
        for (var c = 0; c < signals.Controllers.Count; c++)
            foreach (var e in signals.Approaches(c))
            {
                if (!network.Drivable(e, VehicleKind.Car)) continue;
                var edge = network.Edge(e);
                var (from, to) = (network.Node(edge.From), network.Node(edge.To));
                double dx = to.X - from.X, dy = to.Y - from.Y, length = Math.Max(1e-6, Math.Sqrt(dx * dx + dy * dy));
                (dx, dy) = (dx / length, dy / length);
                double back = network.StopDistance(e), x = to.X - dx * back - dy * Kerb, y = to.Y - dy * back + dx * Kerb;
                if (Near(x, y)) continue;
                _own.Add(new Pole { X = x, Y = y, Height = (float)ground(x, y), Scale = 1, Yaw = (float)Math.Atan2(-dx, -dy), Edge = e, Matched = network });
            }

        bool Near(double x, double y)
        {
            foreach (var poles in _cells.Values)
                foreach (var p in poles)
                    if ((p.X - x) * (p.X - x) + (p.Y - y) * (p.Y - y) < Mapped * Mapped) return true;
            foreach (var p in _own)
                if ((p.X - x) * (p.X - x) + (p.Y - y) * (p.Y - y) < 4) return true;
            return false;
        }
    }

    // the nearest stop line whose traffic drives towards the front of the light, else the nearest one at all
    private static int Match(TrafficNetwork network, Pole pole)
    {
        double frontX = Math.Sin(pole.Yaw), frontY = Math.Cos(pole.Yaw), best = double.PositiveInfinity, any = double.PositiveInfinity;
        int facing = -1, nearest = -1;
        var signals = network.Signals;
        for (var c = 0; c < signals.Controllers.Count; c++)
        {
            var controller = signals.Controllers[c];
            if (Math.Abs(controller.X - pole.X) > 80 || Math.Abs(controller.Y - pole.Y) > 80) continue;
            foreach (var e in signals.Approaches(c))
            {
                var edge = network.Edge(e);
                var (from, to) = (network.Node(edge.From), network.Node(edge.To));
                double dx = to.X - pole.X, dy = to.Y - pole.Y, distance = Math.Sqrt(dx * dx + dy * dy);
                if (distance > PoleToLine) continue;
                double ex = to.X - from.X, ey = to.Y - from.Y, length = Math.Max(1e-6, Math.Sqrt(ex * ex + ey * ey));
                if (distance < any) (any, nearest) = (distance, e);
                if ((ex * frontX + ey * frontY) / length < -0.6 && distance < best) (best, facing) = (distance, e);
            }
        }
        return facing >= 0 ? facing : nearest;
    }
}

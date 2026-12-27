using Gde.Core;
using Gde.Traffic;
using Gde.World;
using Godot;

namespace Gde.Game.Street;

/// <summary>
/// The lit lamp of every traffic light near the camera, in the colour the traffic sees. The poles come with the
/// tiles; each is matched to the stop line it faces.
/// </summary>
public sealed partial class SignalLamps : MultiMeshInstance3D
{
    private const double Reach = 160, PoleToLine = 30;
    private const int Most = 256;

    private sealed class Pole
    {
        public double X, Y;
        public float Height, Scale, Yaw;
        public int Edge = -1;
        public TrafficNetwork? Matched;
    }

    private readonly Dictionary<object, List<Pole>> _cells = [];

    public override void _Ready()
    {
        Multimesh = new MultiMesh
        {
            TransformFormat = MultiMesh.TransformFormatEnum.Transform3D,
            UseColors = true,
            Mesh = new BoxMesh
            {
                Size = new Vector3(0.17f, 0.17f, 0.04f),
                Material = new StandardMaterial3D { ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded, VertexColorUseAsAlbedo = true },
            },
            InstanceCount = Most,
            VisibleInstanceCount = 0,
        };
        CustomAabb = new Aabb(new Vector3(-5000, -50, -5000), new Vector3(10000, 500, 10000));
        CastShadow = ShadowCastingSetting.Off;
    }

    /// <summary>The traffic light instances of one cell of a tile, placed at (x, y).</summary>
    public void Add(object cell, double x, double y, InstanceKind kind, Instance[] items)
    {
        if (kind != InstanceKind.TrafficLight) return;
        _cells[cell] = [.. items.Select(i => new Pole { X = x + i.X, Y = y + i.Z, Height = i.Y, Scale = Math.Clamp(i.Scale, 0.25f, 3), Yaw = i.Yaw })];
    }

    public void Remove(object cell) => _cells.Remove(cell);

    /// <param name="time">The clock of the traffic, seconds.</param>
    public void UpdateFrame(TrafficNetwork network, double time, double originX, double originY, double focusX, double focusY)
    {
        var count = 0;
        foreach (var poles in _cells.Values)
            foreach (var pole in poles)
            {
                if (count == Most || Math.Abs(pole.X - focusX) > Reach || Math.Abs(pole.Y - focusY) > Reach) continue;
                if (pole.Matched != network) (pole.Matched, pole.Edge) = (network, Match(network, pole));
                // a pole without a stop line on this map blinks amber, as a switched off light does
                var colour = pole.Edge >= 0 ? network.Signals.Colour(pole.Edge, time)
                    : time % 1 < 0.5 ? SignalColour.Yellow : (SignalColour?)null;
                if (colour is not { } lit) continue;
                var (height, paint) = lit switch
                {
                    SignalColour.Red => (3.62f, new Color(1, 0.12f, 0.08f)),
                    SignalColour.Yellow => (3.36f, new Color(1, 0.72f, 0.05f)),
                    _ => (3.1f, new Color(0.1f, 1, 0.45f)),
                };
                var basis = new Basis(Vector3.Up, pole.Yaw) * Basis.FromScale(Vector3.One * pole.Scale);
                var foot = new Vector3((float)(pole.X - originX), pole.Height, (float)(pole.Y - originY));
                Multimesh.SetInstanceTransform(count, new Transform3D(basis, foot + basis * new Vector3(0, height, 0.15f)));
                Multimesh.SetInstanceColor(count, paint);
                count++;
            }
        Multimesh.VisibleInstanceCount = count;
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

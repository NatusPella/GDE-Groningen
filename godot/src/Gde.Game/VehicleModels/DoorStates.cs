using Gde.Vehicles;
using Godot;

namespace Gde.Game.VehicleModels;

/// <summary>
/// Which doors stand open this frame, said by whoever shows somebody getting in or out and read by the fleet that draws
/// the vehicle. Matched by model and place, as not every screen knows the vehicle by the same number.
/// </summary>
public static class DoorStates
{
    private static readonly Dictionary<(ulong View, long Person), (BoardPose Pose, ulong Frame)> Open = [];

    public static void Set((ulong View, long Person) key, in BoardPose? posed)
    {
        if (posed is { Swing: > 0, Door.HasLeaf: true } pose) Open[key] = (pose, Engine.GetProcessFrames());
        else Open.Remove(key);
    }

    /// <summary>A bit per door of the model that stands open, and how far each of those is.</summary>
    /// <param name="sliding">The doors of a bus, which the shader of the model slides itself.</param>
    public static int For(VehicleSpec spec, double x, double y, Span<float> swing, out bool sliding)
    {
        sliding = false;
        swing.Clear();
        if (Open.Count == 0) return 0;
        var mask = 0;
        var frame = Engine.GetProcessFrames();
        foreach (var (pose, said) in Open.Values)
        {
            // said this frame or the one before: the own door is told after the fleet has drawn
            if (said + 1 < frame || pose.Vehicle.Spec.Id != spec.Id || Math.Abs(pose.Vehicle.Position.X - x) > 1.5 || Math.Abs(pose.Vehicle.Position.Y - y) > 1.5) continue;
            if (pose.Door.Kind == BoardKind.Slide) { sliding = true; continue; }
            var plans = Models.Doors(spec);
            // the door of their own seat, or the one across when that side was up against something
            var door = -1;
            var near = float.MaxValue;
            for (var i = 0; i < plans.Length && i < swing.Length; i++)
            {
                var far = MathF.Abs((plans[i].Back + plans[i].Front) / 2 - (float)pose.Door.Along);
                if (plans[i].Side == -pose.Door.Side && far < near) (door, near) = (i, far);
            }
            if (door < 0) continue;
            mask |= 1 << door;
            swing[door] = Math.Max(swing[door], (float)pose.Swing);
        }
        return mask;
    }

    /// <summary>Tells the keyframes where the doors and saddles of the drawn models are.</summary>
    public static void Hook()
    {
        BoardRig.Edges = static (spec, seat) =>
        {
            var plans = Models.Doors(spec);
            var index = DoorShapes.Of(plans, spec, seat);
            return index < 0 ? null : (plans[index].Back, plans[index].Front, plans[index].Skin);
        };
        BoardRig.Saddle = static spec =>
        {
            var ride = Characters.RideSeats.Of(Characters.RideSeats.For(spec.Id));
            var foot = ride.Pedals ? ride.Foot.Y + Characters.RideSeats.Crank * 0.3f : ride.Foot.Y - Characters.RideSeats.Ankle;
            return new SaddlePoints(ride.Hip.X, ride.Hip.Y, ride.Grip.X, ride.Grip.Y, ride.Grip.Z, ride.Foot.X, foot, ride.Foot.Z);
        };
    }
}

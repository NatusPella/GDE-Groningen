using Gde.Core;
using Gde.Vehicles;
using Godot;

namespace Gde.Game.VehicleModels;

/// <summary>
/// Draws a car of the traffic with the trailer behind it. The trailer follows on screen only, from where the car
/// has been, so host and guest need nothing but the car's variant.
/// </summary>
public sealed class TrafficRigDraw
{
    private const long Behind = 1L << 45;
    private Dictionary<long, (double X, double Y)> _axles = [], _next = [];

    /// <summary>The traffic streek this screen draws (presentation only), null without one.</summary>
    public static TrafficLook? Look { get; set; }

    /// <summary>Once before all cars of a frame or tick.</summary>
    public void Begin()
    {
        (_axles, _next) = (_next, _axles);
        _next.Clear();
    }

    public void Set(VehicleFleet fleet, long id, bool bicycle, int variant, WorldPos position, double heading, double speed, bool driverOut = false)
    {
        var (model, paint) = Models.Traffic(bicycle, variant);
        var look = bicycle ? null : Look;
        var swap = look?.Model(variant);
        var size = look?.Size ?? 1;
        var rider = bicycle || swap is not null && look!.Rider;
        model = swap ?? model;
        rider |= fleet.Spec(model).Family is Gde.Vehicles.VehicleFamily.Motorcycle or Gde.Vehicles.VehicleFamily.Scooter;
        if (look?.Paint(variant) is { } colour) paint = Color.FromString(colour, paint);
        var tuned = bicycle || look is not null ? null : Gde.Racing.CarMeet.Traffic(variant);
        if (tuned is { } own) paint = new Color((uint)TrafficLooks.Colour(own.Paint) << 8 | 0xff);
        fleet.Set(id, model, position, heading, paint, speed, rider: rider, kit: tuned?.Parts ?? TuningParts.None,
            wear: bicycle || look is not null || tuned is not null ? 0 : VehicleWear.Code(variant, fleet.Spec(model)), size: size, who: new RiderWho(variant), crewed: true, driverOut: driverOut);
        if (bicycle || swap is not null) return;
        var rig = TrafficRigs.Of(variant);
        if (rig.Trailer is null) return;
        double hx = position.X - Math.Cos(heading) * rig.Hitch, hy = position.Y - Math.Sin(heading) * rig.Hitch;
        var trailing = heading;
        if (_axles.TryGetValue(id, out var axle))
        {
            double dx = hx - axle.X, dy = hy - axle.Y;
            // a jump through the world starts it in line again
            if (dx * dx + dy * dy is > 0.01 and < 400)
            {
                var fold = Math.IEEERemainder(Math.Atan2(dy, dx) - heading, Math.Tau);
                trailing = heading + Math.Clamp(fold, -1.4, 1.4);
            }
        }
        double c = Math.Cos(trailing), s = Math.Sin(trailing);
        _next[id] = (hx - c * rig.Wheelbase, hy - s * rig.Wheelbase);
        fleet.Set(Behind + id, rig.Trailer, new WorldPos(hx - c * rig.Ahead, hy - s * rig.Ahead, position.Height), trailing, paint, speed,
            lights: VehicleLights.Coupled, size: size);
    }
}

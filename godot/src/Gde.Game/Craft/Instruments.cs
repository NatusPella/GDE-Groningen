using Gde.Core;
using Gde.Vehicles;

namespace Gde.Game.Craft;

/// <summary>What the instrument panel shows. Heights in metres above the ground, speed in km/h.</summary>
public record struct Instruments(VehicleFamily Family, int Speed, int Altitude, double Climb, int Heading, int Throttle, int Rotor,
    int Flaps, bool GearDown, double Pitch, double Roll, int Health, TextKey? Warning)
{
    private const double Stall = 22, FlapStep = 2;

    public static Instruments Of(Vehicle v, double groundHeight, int flaps = 0, bool gear = true)
    {
        var family = v.Spec.Family;
        var heli = family == VehicleFamily.Helicopter;
        var speed = heli ? Math.Sqrt(v.DriftX * v.DriftX + v.DriftY * v.DriftY) : Math.Abs(v.Speed);
        var above = family == VehicleFamily.Boat ? 0 : Math.Max(0, v.Z - groundHeight);
        TextKey? warning = null;
        var airborne = v.Spec.Flies && !v.OnGround;
        if (v.Wrecked || v.Disabled) warning = new TextKey("craft.warn.wreck");
        else if (family == VehicleFamily.Plane && airborne)
        {
            var stall = Stall - FlapStep * flaps;
            if (speed < stall && !v.Input.Assist) warning = new TextKey("craft.warn.stall");
            else if (above < 40 && v.VerticalSpeed < -4.5) warning = new TextKey("craft.warn.sink");
            else if (!gear && !v.Input.Assist && above < 60 && speed < Stall * 1.8) warning = new TextKey("craft.warn.gear");
        }
        else if (heli && airborne && above < 30 && v.VerticalSpeed < -4.5) warning = new TextKey("craft.warn.sink");
        else if (heli && v.Occupants[0] is not null && v.Rotor < 0.85) warning = new TextKey("craft.warn.spool");
        return new Instruments(family, (int)Math.Round(speed * 3.6), (int)Math.Round(above), v.VerticalSpeed, Compass.Degrees(v.Heading),
            (int)Math.Round(v.Lever * 100), (int)Math.Round(v.Rotor * 100), flaps, gear, v.Pitch, v.Roll, (int)Math.Round(v.Health), warning);
    }
}

namespace Gde.Vehicles;

/// <summary>
/// A ditch is a trap for a car, not a line it can skip (game/js/vehicle/ditchsweep.js). The movement already runs in steps
/// shorter than the narrowest ditch, so probing the centre and both flanks in every step is the swept test. Driving in
/// costs a hard brake, and in it the car crawls.
/// </summary>
public sealed partial class VehicleSystem
{
    public const double DitchTop = 3, DitchKeep = 0.2, DitchDrag = 16, DitchSide = 0.8;

    /// <summary>The speed a car keeps when it drives into a ditch; a slow one is left alone.</summary>
    public static double DitchEntrySpeed(double speed)
    {
        var a = Math.Abs(speed);
        return a <= DitchTop ? speed : Math.Sign(speed) * Math.Max(DitchTop, a * DitchKeep);
    }

    /// <summary>One step of braking in a ditch: towards the crawl, never past it.</summary>
    public static double DitchDragSpeed(double speed, double dt)
    {
        var a = Math.Abs(speed);
        return a <= DitchTop ? speed : Math.Sign(speed) * Math.Max(DitchTop, a - DitchDrag * dt);
    }

    private void Ditch(Vehicle v, double dt)
    {
        var half = v.Spec.Radius * DitchSide;
        double sx = -Math.Sin(v.Heading) * half, sy = Math.Cos(v.Heading) * half;
        var inside = world.Wades(v.X, v.Y) || world.Wades(v.X + sx, v.Y + sy) || world.Wades(v.X - sx, v.Y - sy);
        if (inside) v.Speed = v.InDitch ? DitchDragSpeed(v.Speed, dt) : DitchEntrySpeed(v.Speed);
        v.InDitch = inside;
    }
}

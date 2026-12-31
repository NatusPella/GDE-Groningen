using Gde.Core;

namespace Gde.Vehicles;

public sealed partial class VehicleSystem
{
    // only what somebody drives goes flat: a parked car that is run into keeps its tyres
    private bool CanGoFlat(Vehicle v) =>
        v.Driver is { } driver && v.FlatWheel == FlatWheel.None && !v.Wrecked && Tyres.Has(v.Spec) && PlayerCrash * (DriverDamage?.Invoke(driver) ?? 1) > 0;

    private static void Puncture(Vehicle v, FlatWheel wheel, SimContext context)
    {
        v.FlatWheel = wheel;
        context.Publish(new TyrePunctured(v.Id));
    }

    /// <summary>A crash at <paramref name="closing"/> m/s into something at (dx, dy) from the middle of the vehicle.</summary>
    private void CrashTyre(Vehicle v, double dx, double dy, double closing, SimContext context)
    {
        if (closing < (v.Spec.TwoWheeled ? Tyres.TwoWheelCrashSpeed : Tyres.CrashSpeed) || !CanGoFlat(v)) return;
        Puncture(v, Tyres.Corner(v.Heading, dx, dy, v.Id.Value % 2 != 0), context);
    }

    // a wheel that leaves the road over the kerb, fast or sideways
    private void KerbTyre(Vehicle v, double fromX, double fromY, double fromHeading, SimContext context)
    {
        if (v.Hop != 0 || !CanGoFlat(v)) return;
        var sideways = Math.Abs(v.DriftY * Math.Cos(v.Heading) - v.DriftX * Math.Sin(v.Heading));
        if (Math.Abs(v.Speed) < Tyres.KerbSpeed && sideways < Tyres.KerbSlide) return;
        double c0 = Math.Cos(fromHeading), s0 = Math.Sin(fromHeading), c = Math.Cos(v.Heading), s = Math.Sin(v.Heading);
        var two = v.Spec.TwoWheeled;
        for (var i = 0; i < (two ? 2 : 4); i++)
        {
            var wheel = two ? Tyres.At(i == 0, false) : (FlatWheel)(1 + i);
            var along = (wheel.Front() ? 0.34 : -0.34) * v.Spec.Length;
            var side = two ? 0 : (wheel.Right() ? 0.42 : -0.42) * v.Spec.Width;
            if (!world.Kerb(fromX + c0 * along - s0 * side, fromY + s0 * along + c0 * side, v.X + c * along - s * side, v.Y + s * along + c * side)) continue;
            Puncture(v, wheel, context);
            return;
        }
    }
}

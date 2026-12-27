using Gde.Core;
using Gde.Moves;

namespace Gde.Tests;

public static class OnFootTests
{
    // a car of 4 by 2 m at the origin, its nose to the east
    private static readonly Solid[] Car = [new(0, 0, 0, 2, 1, 0, 1.6)];

    [Test]
    public static void AWalkerStaysOutOfAVehicle()
    {
        double x = 0.5, y = 1.1;
        Check.That(OnFoot.PushOut(ref x, ref y, 0, Car), "inside the side of the car");
        Check.That(Math.Abs(x - 0.5) < 1e-9 && Math.Abs(y - 1.3) < 1e-9, $"out by the side: {x} {y}");
        (x, y) = (2.2, 0.1);
        OnFoot.PushOut(ref x, ref y, 0, Car);
        Check.That(Math.Abs(x - 2.3) < 1e-9, $"out by the front: {x}");
        (x, y) = (0, 3);
        Check.That(!OnFoot.PushOut(ref x, ref y, 0, Car), "beside the car nothing happens");
        (x, y) = (0, 0.5);
        Check.That(!OnFoot.PushOut(ref x, ref y, 5, Car), "on a viaduct above the car");
    }

    [Test]
    public static void SomebodyWithARouteWalksRoundAVehicle()
    {
        double x = -6, y = 0.05;
        for (var tick = 0; tick < 400; tick++)
        {
            x += 0.05;
            y += Math.Sign(0.05 - y) * Math.Min(0.02, Math.Abs(0.05 - y));
            OnFoot.PushOut(ref x, ref y, 0, Car, around: 0.08);
        }
        Check.That(x > 3, $"got past the car: {x} {y}");
    }

    [Test]
    public static void WallsAlsoStopWhoStandsInAFootprint()
    {
        // at a front door inside a neighbouring footprint: the wall of the house ahead
        Check.That(!OnFoot.StepAllowed(false, true, false, false), "through the wall into the house");
        Check.That(OnFoot.StepAllowed(true, true, false, false), "walking about in a footprint");
        Check.That(OnFoot.StepAllowed(false, true, false, true), "out of a building a mission opened");
        Check.That(!OnFoot.StepAllowed(false, false, false, false), "a wall from the street");
        Check.That(!OnFoot.StepAllowed(true, false, true, false), "into a footprint from the street");
    }

    [Test]
    public static void TheCameraLooksOverAVehicleInsteadOfFromInside()
    {
        Check.That(OnFoot.AboveVehicles(1, 0, 1.2, Car) > 1.9, "lifted out of the car");
        Check.Equal(2.5, OnFoot.AboveVehicles(1, 0, 2.5, Car), "above the roof already");
        Check.Equal(1.2, OnFoot.AboveVehicles(0, 3, 1.2, Car), "beside it");
    }
}

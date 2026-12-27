using Gde.Core;
using Gde.Moves;
using Gde.Vehicles;

namespace Gde.Tests;

public static class OnFootTests
{
    private static readonly PlayerId One = new(1), Two = new(2);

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
        Check.That(!OnFoot.StepAllowed(false, false, false, true, false), "through the wall into the house");
        Check.That(OnFoot.StepAllowed(false, true, false, true, false), "walking about in a footprint");
        Check.That(OnFoot.StepAllowed(false, false, false, true, true), "out of a building a mission opened");
        Check.That(!OnFoot.StepAllowed(false, false, false, false, true), "a wall from the street");
        Check.That(OnFoot.StepAllowed(true, false, false, false, false), "a building the story opened");
    }

    [Test]
    public static void TheCameraStaysBeforeAWallAndLooksDownInstead()
    {
        // a wall 2 m behind the player
        static bool Clear(double d, double pitch) => d * Math.Cos(pitch) < 2;
        var (distance, pitch) = OnFoot.CameraArm(6, 0.35, Clear);
        Check.That(distance * Math.Cos(pitch) < 2 && distance >= 1, $"before the wall: {distance} {pitch}");
        // half a metre: there is no room at this pitch, so it rises
        var near = OnFoot.CameraArm(6, 0.35, static (d, p) => d * Math.Cos(p) < 0.5);
        Check.That(near.Pitch > 1 && near.Distance * Math.Cos(near.Pitch) < 0.5, $"from above: {near}");
        Check.Equal((6.0, 0.35), OnFoot.CameraArm(6, 0.35, static (_, _) => true), "open ground");
    }

    [Test]
    public static void TheCameraSeesItsOwnCarAsSolid()
    {
        Check.That(OnFoot.Inside(1, 0, 1.2, Car), "in the car");
        Check.That(!OnFoot.Inside(1, 0, 2.5, Car), "above the roof");
        // a car right behind the player: the camera looks over it instead of from inside
        var (distance, pitch) = OnFoot.CameraArm(6, 0.35, static (_, _) => true, static (d, _) => d is > 0.5 and < 2.5);
        Check.Equal((6.0, 0.35), (distance, pitch), "over the car");
        var short_ = OnFoot.CameraArm(2, 0.35, static (_, _) => true, static (d, _) => d > 0.5);
        Check.That(short_.Distance <= 0.6, $"never inside: {short_}");
    }
}

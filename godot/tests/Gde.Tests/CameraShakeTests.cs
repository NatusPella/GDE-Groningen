using System.Numerics;
using Gde.Linked.Driving;

namespace Gde.Tests;

/// <summary>A vehicle at a steady speed stands still in the picture, however uneven the frames are.</summary>
internal static class CameraShakeTests
{
    private const double Tick = 1.0 / 60;

    // ticks of the simulation and frames of the screen as the game runs them; returns how much the vehicle
    // and the camera move against each other, along the road and up, once the camera trails evenly
    private static (float Along, float Up) Drive(double speed, double slope, Func<int, double> frame)
    {
        var pose = new TickPose();
        var ticks = 0;
        double accumulator = 0, elapsed = 0;
        pose.Tick(1, new(0, 0, 0, 0));
        Vector3 camera = default, before = default;
        float low = float.MaxValue, high = float.MinValue, bottom = float.MaxValue, top = float.MinValue;
        for (var f = 0; elapsed < 8; f++)
        {
            var delta = frame(f);
            (elapsed, accumulator) = (elapsed + delta, accumulator + delta);
            while (accumulator >= Tick)
            {
                accumulator -= Tick;
                var x = speed * ++ticks * Tick;
                pose.Tick(1, new(x, 0, x * slope, 0));
            }
            var at = pose.At(accumulator / Tick);
            var car = new Vector3((float)at.X, (float)at.Height, (float)at.Y);
            var wanted = car + new Vector3(-6, 2, 0);
            camera = f == 0 ? wanted : FollowEase.Step(camera, before, wanted, delta);
            before = wanted;
            if (elapsed < 4) continue;
            var apart = car - camera;
            (low, high) = (Math.Min(low, apart.X), Math.Max(high, apart.X));
            (bottom, top) = (Math.Min(bottom, apart.Y), Math.Max(top, apart.Y));
        }
        return (high - low, top - bottom);
    }

    [Test]
    public static void TheVehicleStandsStillInThePictureAtEverySpeed()
    {
        var random = new Random(3);
        var uneven = Enumerable.Range(0, 4000).Select(i => i % 97 == 0 ? 0.05 : 1.0 / 45 - random.NextDouble() * (1.0 / 45 - 1.0 / 200)).ToArray();
        (string Name, Func<int, double> Frame)[] screens = [("30", _ => 1.0 / 30), ("60", _ => 1.0 / 60), ("75", _ => 1.0 / 75), ("144", _ => 1.0 / 144), ("uneven", i => uneven[i % uneven.Length])];
        foreach (var speed in new double[] { 5, 15, 30, 60 })
            foreach (var (name, frame) in screens)
            {
                var (along, up) = Drive(speed, 0.05, frame);
                Check.That(along < 0.02f && up < 0.02f, $"{speed} m/s at {name} Hz: {along:0.000} m along, {up:0.000} m up");
            }
    }

    [Test]
    public static void AnotherVehicleOrAJumpIsNotSmeared()
    {
        var pose = new TickPose();
        pose.Tick(1, new(0, 0, 0, 3.1));
        pose.Tick(1, new(1, 0, 0, -3.1));
        var half = pose.At(0.5);
        Check.That(Math.Abs(half.X - 0.5) < 1e-9 && Math.Abs(Math.IEEERemainder(half.Heading - Math.PI, Math.Tau)) < 0.01, "half way, the short way round");
        pose.Tick(1, new(500, 0, 0, 0));
        Check.Equal(500.0, pose.At(0).X, "put elsewhere");
        pose.Tick(2, new(503, 0, 0, 0));
        Check.Equal(503.0, pose.At(0).X, "another vehicle");
        Check.That(FollowEase.Step(default, default, new(100, 0, 0), 0.016).X < 100 && FollowEase.Step(default, new(1, 0, 0), new(1, 0, 0), 0).X == 0, "a jump is eased to, no time is no step");
    }

    [Test]
    public static void TheCameraIsNotFedThePositionOfTheLastFrame()
    {
        var player = File.ReadAllText(Path.Combine(RulesSource.Godot, "src/Gde.Game/Main.Player.cs"));
        Check.That(player.Contains("_ownPose.At(") && player.Contains("FollowEase.Step(") && !player.Contains("Position.Lerp("),
            "the own vehicle is drawn between two ticks and trailed independently of the frame time");
    }
}

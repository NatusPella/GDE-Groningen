using System.Numerics;
using Gde.Core;
using Gde.Linked.Driving;
using Gde.Vehicles;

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

    /// <summary>A deck at 6 m that crosses a street from x = 20 on.</summary>
    private sealed class Viaduct : IVehicleWorld
    {
        public int Obstacles(double x, double y, double radius, Span<Obstacle> found) => 0;
        public double GroundHeight(double x, double y) => x < 20 ? 6 : 0;
        public double GroundHeight(double x, double y, double from) => from > 4.9 ? 6 : 0;
    }

    [Test]
    public static void ACarDoesNotDropToTheStreetUnderAViaduct()
    {
        var vehicles = new VehicleSystem(VehicleTests.Catalog(), new Viaduct());
        var sim = new Simulation(seed: 1);
        sim.Add(vehicles);
        var me = new PlayerId(1);
        sim.Join(me, "een");
        var v = vehicles.Spawn("mug", 0, 0);
        sim.Find(me)!.Position = new WorldPos(0, 0, 6);
        sim.Enqueue(new EnterVehicle(me, v.Id));
        sim.Step();
        for (var i = 0; i < 600; i++)
        {
            sim.Enqueue(new DriveCommand(me, Throttle: 1));
            sim.Step();
            Check.Equal(6.0, v.Z, $"at x = {v.X:0}");
        }
        Check.That(v.X > 40, $"drove to {v.X:0}");
    }

    [Test]
    public static void AWordOfTheHostDoesNotJumpWhatAGuestSees()
    {
        var prediction = new DrivePrediction(new VehicleSystem(VehicleTests.Catalog(), new EmptyVehicleWorld()));
        var id = new EntityId(5);
        prediction.Correct(id, "mug", 0, 0, 0, 20);
        for (var i = 0; i < 30; i++) prediction.Step(new DriveInput { Throttle = 1 }, Simulation.TickSeconds);
        var (before, way) = (prediction.Drawn, prediction.DrawnHeading);
        // the host says it is half a metre aside and turned a little
        prediction.Correct(id, "mug", prediction.Position.X - 2, prediction.Position.Y + 0.5, 0.05, prediction.Speed);
        Check.That(prediction.Position.DistanceTo(before) > 0.05, "no correction at all");
        Check.That(prediction.Drawn.DistanceTo(before) < 1e-6 && Math.Abs(prediction.DrawnHeading - way) < 1e-9, "the picture jumped");
        for (var i = 0; i < 120; i++) prediction.Step(default, Simulation.TickSeconds);
        Check.That(prediction.Drawn.DistanceTo(prediction.Position) < 0.01, "the picture did not catch up");
    }

    [Test]
    public static void KerbsAndSlopesDoNotJoltThePicture()
    {
        foreach (var hz in new[] { 30, 60, 144 })
        {
            var dt = 1.0 / hz;
            var ease = new HeightEase();
            double speed = 25, before = 0, last = 0, worst = 0, furthest = 0;
            // a road with a kerb of 12 cm every ten metres, then a 7 percent ramp onto a bridge
            double Road(double x) => x < 100 ? (int)(x / 10) % 2 * 0.12 : (x - 100) * 0.07;
            for (var f = 0; f < 12 * hz; f++)
            {
                var y = Road(speed * f * dt);
                var seen = ease.Step(y, dt);
                if (f > 1 && speed * f * dt < 98) worst = Math.Max(worst, Math.Abs(seen - 2 * last + before));
                furthest = Math.Max(furthest, Math.Abs(seen - y));
                (before, last) = (last, seen);
            }
            // a jolt of the raw road would be 12 cm in one frame
            Check.That(worst < 0.12 * 9 * 9 * dt * dt * 1.2 + 0.001 && furthest <= HeightEase.Most + 1e-6, $"{hz} Hz: jolt {worst:0.0000} m, off {furthest:0.00} m");
        }
    }

    [Test]
    public static void TheArmShortensAndLengthensWithoutAJump()
    {
        foreach (var hz in new[] { 30, 60, 144 })
        {
            var arm = new ArmEase();
            double was = 1, most = 0;
            for (var f = 0; f < 4 * hz; f++)
            {
                var t = f / (double)hz;
                // a wall that takes half the arm, seen a third of a second before it is between
                var clear = t is > 1 and < 2 ? 0.4 : 1;
                var ahead = t is > 0.65 and < 1.65 ? 0.4 : 1;
                var share = arm.Step(clear, ahead, 1.0 / hz);
                most = Math.Max(most, Math.Abs(share - was));
                was = share;
                if (f == (int)(1.05 * hz)) Check.That(share < 0.45, $"{hz} Hz: still behind the wall with {share:0.00}");
            }
            Check.That(most <= 0.6 * ArmEase.In / hz + 1e-9 && was > 0.95, $"{hz} Hz: step {most:0.000}, back at {was:0.00}");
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

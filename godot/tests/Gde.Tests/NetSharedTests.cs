using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Net;
using Gde.Vehicles;

namespace Gde.Tests;

public static class NetSharedTests
{
    [Test]
    public static void GuestGetsTheSharedStateAndOnlyChangesAfterThat()
    {
        var rig = new NetRig(new HostOptions(NetRig.Info) { Shares = static key => key == "test.tally" });
        var guest = rig.Add("Een");
        rig.Run(2);
        guest.Submit(new NetCountCommand(guest.Player, 5));
        rig.Run(2);

        var copy = new Simulation();
        var tally = new NetTally();
        var votes = new VoteSystem();
        copy.Add(tally);
        copy.Add(votes);
        Check.That(guest.TryTakeState(out var save), "no state");
        copy.Load(save);
        Check.Equal(5, tally.Counts[guest.Player.Value]);
        Check.That(copy.Find(guest.Player) is not null, "no players in the state");
        Check.That(!save["systems"]!.AsObject().ContainsKey(((ISystem)votes).Key), "a section that is not shared was sent");

        // unchanged sections are not sent again, but stay in what is handed out
        rig.Run(2);
        Check.That(guest.TryTakeState(out var later), "players and clock move on");
        Check.Equal(5, later["systems"]!["test.tally"]![guest.Player.Value.ToString()]!.GetValue<int>());
    }

    [Test]
    public static void ANewcomerIsNeverShownBetweenNowhereAndItsPlace()
    {
        var rig = new NetRig();
        var guest = rig.Add("Een");
        rig.Run(2);
        var placed = new WorldPos(14.5, 12);
        rig.Side.Sim.Find(guest.Player)!.Position = placed;
        for (var i = 0; i < 30; i++)
        {
            rig.Run(Simulation.TickSeconds);
            Check.That(guest.View.TryGetPlayer(guest.Player, out var shown), "no player");
            Check.That(shown.Position == default || shown.Position.DistanceTo(placed) < 0.1, $"shown at {shown.Position}");
            // what a guest sends back must never move it
            if (guest.View.TryGetLatestPlayer(guest.Player, out var latest) && latest.Position != default)
                guest.Submit(new MoveCommand(guest.Player, latest.Position, 0));
        }
        Check.That(rig.Side.Sim.Find(guest.Player)!.Position.DistanceTo(placed) < 0.1, $"drifted to {rig.Side.Sim.Find(guest.Player)!.Position}");
    }

    private sealed class Flat : IVehicleWorld
    {
        public int Obstacles(double x, double y, double radius, Span<Obstacle> found) => 0;
        public Surface SurfaceAt(double x, double y) => Surface.Road;
        public double FuelPrice(double x, double y) => 0;
    }

    [Test]
    public static void TheOwnCarRespondsAtOnceAndKeepsToTheHost()
    {
        var one = new PlayerId(1);
        var vehicles = new VehicleSystem(VehicleTests.Catalog(), new Flat());
        var host = new Simulation(seed: 3);
        host.Add(vehicles);
        host.Join(one, "een");
        var car = vehicles.Spawn("mug", 0, 0);
        host.Enqueue(new EnterVehicle(one, car.Id));
        host.Step();

        var prediction = new DrivePrediction(new VehicleSystem(VehicleTests.Catalog(), new Flat()));
        var input = new DriveInput { Throttle = 1, Assist = true, GearDown = true };
        var sent = new Queue<(double X, double Y, double Heading, double Speed)>();
        const int Delay = 5;
        var worst = 0.0;
        for (var i = 0; i < 150; i++)
        {
            // the host is a few ticks behind with what it knows and what it tells
            sent.Enqueue((car.X, car.Y, car.Heading, car.Speed));
            if (sent.Count > Delay)
            {
                var seen = sent.Dequeue();
                prediction.Correct(car.Id, "mug", seen.X, seen.Y, seen.Heading, seen.Speed);
            }
            if (prediction.Active) prediction.Step(input, Simulation.TickSeconds);
            host.Enqueue(new DriveCommand(one, 1, 0, 0));
            host.Step();
            if (prediction.Active) worst = Math.Max(worst, Math.Abs(prediction.Position.X - car.X) + Math.Abs(prediction.Position.Y - car.Y));
        }
        Check.That(car.X * car.X + car.Y * car.Y > 100, "the car did not drive");
        Check.That(worst < 5, $"prediction strayed {worst} m");

        // a guest on a bike sees its own jump: a short tap of the brake while riding
        var rider = new DrivePrediction(new VehicleSystem(VehicleTests.Catalog(), new Flat()));
        var bike = VehicleTests.Catalog().All.First(s => s.Family == VehicleFamily.Bicycle).Id;
        rider.Correct(new EntityId(99), bike, 0, 0, 0, 5);
        rider.Step(new DriveInput { Brake = 1, Trick = true }, Simulation.TickSeconds);
        rider.Step(new DriveInput { Throttle = 1, Trick = true }, Simulation.TickSeconds);
        rider.Step(new DriveInput { Throttle = 1, Trick = true }, Simulation.TickSeconds);
        Check.That(rider.Position.Height > 0.05, $"no jump: {rider.Position.Height:0.00}");

        // somewhere else altogether: follow the host at once
        prediction.Correct(car.Id, "mug", 500, 500, 0, 0);
        Check.Equal(500.0, prediction.Position.X);
    }
}

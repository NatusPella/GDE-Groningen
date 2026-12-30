using Gde.Core;
using Gde.Interiors;
using Gde.Linked.Multiplayer;
using Gde.Net;
using Gde.Vehicles;

namespace Gde.Tests;

/// <summary>A guest on a bad line: 150 ms each way, 40 ms of jitter and one packet in twenty lost.</summary>
public static class PredictionTests
{
    private const double Latency = 0.15, Jitter = 0.04, Loss = 0.05, Dt = Simulation.TickSeconds;

    private sealed class Flat : IVehicleWorld
    {
        public readonly List<Obstacle> Cars = [];
        public Surface SurfaceAt(double x, double y) => Surface.Road;
        public int Obstacles(double x, double y, double radius, Span<Obstacle> found)
        {
            var n = 0;
            foreach (var car in Cars)
                if (n < found.Length) found[n++] = car;
            return n;
        }
    }

    // the vehicles as the game sends them
    private sealed class Fleet(VehicleSystem vehicles) : ISnapshotSection
    {
        public string Key => "test.vehicles";

        public void Capture(RecordWriter records)
        {
            foreach (var v in vehicles.Vehicles)
            {
                var w = records.Begin(v.Id.Value);
                w.String(v.Spec.Id);
                w.Position(v.Position);
                w.F32((float)v.Heading);
                w.F32((float)v.Speed);
                w.Byte(1);
                w.I32(v.Driver?.Value ?? 0);
                w.U16(0);
                w.Byte(0);
                w.Byte(0);
                w.Byte(0);
                w.I32(0);
                w.U16(0);
                VehicleRecord.WritePredicted(w, v);
            }
        }
    }

    private sealed class Rig
    {
        public readonly Flat World = new();
        public readonly Simulation Sim = new(seed: 3);
        public readonly VehicleSystem Vehicles, Guests;
        public readonly HostSession Host;
        public readonly ClientSession Client;
        public readonly MemoryLink Link;
        public int Stamp;

        public Rig(double latency = Latency)
        {
            Link = new(latency, Jitter, Loss, 11);
            Vehicles = new VehicleSystem(VehicleTests.Catalog(), World);
            Guests = new VehicleSystem(VehicleTests.Catalog(), World);
            Sim.Add(Vehicles);
            Host = new HostSession(Sim, Registry(new Fleet(Vehicles)), new HostOptions(NetRig.Info));
            Host.Accept(Link.B);
            Client = new ClientSession(Link.A, Registry(new Fleet(Guests)), new ClientOptions(NetRig.Info) { Name = "Gast" });
            Run(2);
        }

        private static NetRegistry Registry(ISnapshotSection section)
        {
            var registry = NetRegistry.CreateDefault();
            registry.Command<DriveCommand>("test.drive",
                static (w, c) =>
                {
                    w.F32((float)c.Throttle);
                    w.F32((float)c.Steer);
                    w.F32((float)c.Brake);
                    w.F32((float)c.Pitch);
                    w.I32(c.Stamp);
                },
                static (ref PacketReader r, PlayerId p) => new DriveCommand(p, r.F32(), r.F32(), r.F32(), r.F32(), Stamp: r.I32()), Delivery.Latest);
            registry.Section(section);
            return registry;
        }

        public void Run(double seconds)
        {
            for (var t = 0.0; t < seconds; t += Dt) Step();
        }

        public void Step()
        {
            Link.Advance(Dt);
            Host.Step();
            Client.Update(Dt);
        }

        public bool Latest(EntityId id, out VehicleRecord record, out long tick)
        {
            record = default;
            if (!Client.View.TryLatest("test.vehicles", id.Value, out var data, out tick)) return false;
            record = VehicleRecord.Read(data);
            return true;
        }

        public Vehicle Seat(string spec)
        {
            var car = Vehicles.Spawn(spec, 0, 0);
            Sim.Enqueue(new EnterVehicle(Client.Player, car.Id));
            Run(1);
            Check.Equal<PlayerId?>(Client.Player, car.Driver, "the guest is not at the wheel");
            return car;
        }
    }

    private readonly record struct Drive(double Delay, double PlainDelay, double Stray, double Correction, double Final);

    // the guest presses at once; how soon it sees something, how far it jumps and where it ends up
    private static Drive Steer(Rig rig, Vehicle car, DriveInput input, Func<WorldPos, double> moved, double seconds)
    {
        var prediction = new DrivePrediction(rig.Guests);
        var start = car.Position;
        double delay = -1, plain = -1, correction = 0, stray = 0, time = 0;
        var last = start;
        var steps = (int)(seconds / Dt);
        var released = new DriveInput { Assist = true, GearDown = true };
        for (var i = 0; i < steps + 90; i++)
        {
            var now = i < steps ? input : released with { Brake = 1 };
            now.Stamp = ++rig.Stamp;
            rig.Client.Submit(new DriveCommand(rig.Client.Player, now.Throttle, now.Steer, now.Brake, now.Pitch, Stamp: now.Stamp));
            rig.Step();
            time += Dt;
            if (!rig.Latest(car.Id, out var told, out _)) continue;
            prediction.Correct(car.Id, told.Spec, told.Position, told.Heading, told.Speed, told.Flight, told.Stamp);
            var corrected = prediction.Position;
            // what the correction of this step moved it, apart from its own driving
            if (i > 0) correction = Math.Max(correction, corrected.DistanceTo(last));
            prediction.Step(now, Dt);
            last = prediction.Position;
            if (delay < 0 && moved(prediction.Position) > 0.02) delay = time;
            if (plain < 0 && rig.Client.View.TrySample("test.vehicles", car.Id.Value, out _, out var to, out _) && moved(VehicleRecord.Read(to).Position) > 0.02) plain = time;
            // the host is a way there behind; compare with where it gets to
            stray = Math.Max(stray, prediction.Position.DistanceTo(car.Position));
        }
        return new Drive(delay, plain, stray, correction, prediction.Position.DistanceTo(car.Position));
    }

    [Test]
    public static void TheOwnCarAnswersAtOnceOnABadLine()
    {
        var rig = new Rig();
        var car = rig.Seat("mug");
        var start = car.Position;
        var d = Steer(rig, car, new DriveInput { Throttle = 1, Assist = true, GearDown = true }, p => p.DistanceTo(start), 4);
        Console.WriteLine($"    car: answer {d.Delay * 1000:0} ms (unpredicted {d.PlainDelay * 1000:0} ms), jump {d.Correction:0.00} m, stray {d.Stray:0.0} m, end {d.Final:0.00} m");
        Check.That(d.Delay is > 0 and < 0.2 && d.PlainDelay > d.Delay + 0.3, "not at once");
        Check.That(d.Correction < 0.3, $"jumped {d.Correction}");
        Check.That(d.Final < 1.5, $"ended {d.Final} m off");
    }

    [Test]
    public static void TheOwnHelicopterAnswersAtOnceAndKeepsToTheHost()
    {
        var spec = VehicleTests.Catalog().All.First(s => s.Family == VehicleFamily.Helicopter).Id;
        var rig = new Rig();
        var craft = rig.Seat(spec);
        // the rotor spins up first
        for (var i = 0; i < 120; i++)
        {
            rig.Client.Submit(new DriveCommand(rig.Client.Player));
            rig.Step();
        }
        var height = craft.Z;
        var d = Steer(rig, craft, new DriveInput { Pitch = 1, Throttle = 0.6, Assist = true, GearDown = true }, p => Math.Abs(p.Height - height), 6);
        Console.WriteLine($"    helicopter: answer {d.Delay * 1000:0} ms (unpredicted {d.PlainDelay * 1000:0} ms), jump {d.Correction:0.00} m, stray {d.Stray:0.0} m, end {d.Final:0.00} m");
        Check.That(craft.Z > height + 3, "did not fly");
        Check.That(d.Delay > 0 && d.PlainDelay > d.Delay + 0.3, "not at once");
        Check.That(d.Correction < 0.5, $"jumped {d.Correction}");
        Check.That(d.Final < 4, $"ended {d.Final} m off");
    }

    [Test]
    public static void TheOwnCarIsStillCorrectedOnAVerySlowLine()
    {
        var rig = new Rig(latency: 1.2);
        // on this line getting in takes longer than Seat waits
        rig.Run(3);
        var car = rig.Vehicles.Spawn("mug", 0, 0);
        rig.Sim.Enqueue(new EnterVehicle(rig.Client.Player, car.Id));
        rig.Run(4);
        Check.Equal<PlayerId?>(rig.Client.Player, car.Driver, "the guest is not at the wheel");
        var prediction = new DrivePrediction(rig.Guests);
        var input = new DriveInput { Assist = true, GearDown = true };
        for (var i = 0; i < 360; i++)
        {
            input.Stamp = ++rig.Stamp;
            rig.Client.Submit(new DriveCommand(rig.Client.Player, Stamp: input.Stamp));
            rig.Step();
            // the host pushes it aside; the guest only hears of it through the corrections
            if (i == 120) car.X += 4;
            if (!rig.Latest(car.Id, out var told, out _)) continue;
            prediction.Correct(car.Id, told.Spec, told.Position, told.Heading, told.Speed, told.Flight, told.Stamp);
            prediction.Step(input, Dt);
        }
        var off = prediction.Position.DistanceTo(car.Position);
        Check.That(off < 0.5, $"still {off:0.0} m off the host");
    }

    [Test]
    public static void ThePlaneIsFlownByTheGuestItself()
    {
        var spec = VehicleTests.Catalog().All.First(s => s.Family == VehicleFamily.Plane).Id;
        var rig = new Rig();
        var craft = rig.Seat(spec);
        var start = craft.Position;
        var d = Steer(rig, craft, new DriveInput { Throttle = 1, Assist = true, GearDown = true }, p => p.DistanceTo(start), 12);
        Console.WriteLine($"    plane: answer {d.Delay * 1000:0} ms (unpredicted {d.PlainDelay * 1000:0} ms), jump {d.Correction:0.00} m, stray {d.Stray:0.0} m, end {d.Final:0.00} m, up {craft.Z:0} m");
        Check.That(d.Delay > 0 && d.PlainDelay > d.Delay + 0.3, "not at once");
        Check.That(!craft.OnGround, "did not take off");
        // still in the air at the end: the host is then a way there behind, so only the jumps say something
        Check.That(d.Correction < 1, $"jumped {d.Correction}");
    }

    [Test]
    public static void APassengerRidesAlongNowAndNotInThePast()
    {
        var rig = new Rig();
        var car = rig.Vehicles.Spawn("mug", 0, 0);
        var ride = new RideFollower();
        var past = new List<(double X, double Y)>();
        double behind = 0, shown = 0, jerk = 0, last = 0;
        var n = 0;
        for (var i = 0; i < 180; i++)
        {
            // 20 m/s straight on, driven by somebody on the host
            car.Speed = 20;
            rig.Step();
            past.Add((car.X, car.Y));
            if (rig.Latest(car.Id, out var told, out var tick)) ride.Correct(car.Id.Value, tick, told.Position, told.Heading, told.Speed);
            ride.Step(Dt);
            if (i < 60) { last = ride.Position.X; continue; }
            var sampled = rig.Client.View.TrySample("test.vehicles", car.Id.Value, out var from, out var to, out var k);
            Check.That(sampled, "no car");
            var (a, b) = (VehicleRecord.Read(from).Position, VehicleRecord.Read(to).Position);
            behind += car.X - ride.Position.X;
            shown += car.X - (a.X + (b.X - a.X) * k);
            jerk = Math.Max(jerk, Math.Abs(ride.Position.X - last - car.Speed * Dt));
            last = ride.Position.X;
            n++;
        }
        Console.WriteLine($"    passenger: {behind / n:0.0} m behind the host (before {shown / n:0.0} m), largest hitch {jerk:0.00} m");
        Check.That(behind / n < shown / n - 1.5, "not nearer to now");
        Check.That(jerk < 0.8, $"hitched {jerk}");
    }

    [Test]
    public static void ABumpIsFeltAtOnceAndToldOnce()
    {
        var rig = new Rig();
        // a car of the traffic stands across the road
        rig.World.Cars.Add(Obstacle.Circle(30, 0, 1.3, 2));
        var car = rig.Seat("mug");
        var prediction = new DrivePrediction(new VehicleSystem(VehicleTests.Catalog(), new Flat()));
        var bodies = new[] { new PredictedBody(30, 0, 0, 0, 0, null) };
        var echo = new EventEcho();
        double predictedAt = -1, hostAt = -1, deepest = 0, time = 0;
        int told = 0, shown = 0;
        var events = new List<IEvent>();
        for (var i = 0; i < 240; i++)
        {
            rig.Client.Submit(new DriveCommand(rig.Client.Player, Throttle: 1));
            rig.Step();
            time += Dt;
            if (rig.Latest(car.Id, out var record, out _)) prediction.Correct(car.Id, "mug", record.Position, record.Heading, record.Speed, null);
            prediction.Step(new DriveInput { Throttle = 1, Assist = true, GearDown = true }, Dt, bodies);
            if (prediction.Active) deepest = Math.Max(deepest, prediction.Position.X);
            if (prediction.TakeImpact() is > 0 and var strength)
            {
                if (predictedAt < 0) predictedAt = time;
                echo.Predicted(new VehicleImpact(car.Id, prediction.Position, strength), time);
                shown++;
            }
            events.Clear();
            rig.Client.DrainEvents(events);
            foreach (var bump in rig.Sim.LastEvents.OfType<VehicleImpact>())
            {
                if (hostAt < 0) hostAt = time;
                told++;
                if (!echo.Swallow(bump, time + Latency)) shown++;
            }
        }
        Console.WriteLine($"    bump: felt {(hostAt - predictedAt) * 1000:0} ms before the host hit it, {shown} shown for {told} of the host, reached x {deepest:0.0}");
        Check.That(predictedAt > 0 && predictedAt < hostAt + Latency, "not felt at once");
        Check.That(deepest < 30 - 1.3, $"drove into it: {deepest}");
        Check.That(shown <= Math.Max(told, 1) + 1, $"told {shown} times, the host {told}");
    }

    [Test]
    public static void AnotherVehicleOfTheWorldPushesBackAtOnce()
    {
        var vehicles = new VehicleSystem(VehicleTests.Catalog(), new Flat());
        var prediction = new DrivePrediction(vehicles);
        prediction.Correct(new EntityId(5), "mug", 0, 0, 0, 12);
        var parked = new[] { new PredictedBody(6, 0, 0, 0, 0, "mug") };
        for (var i = 0; i < 30; i++) prediction.Step(new DriveInput { Assist = true }, Dt, parked);
        Check.That(prediction.TakeImpact() > 0, "no bump");
        Check.That(prediction.Position.X < 6 - 2, $"drove through: {prediction.Position.X}");
    }

    [Test]
    public static void AShotIsJudgedWhereTheShooterSawTheOtherStand()
    {
        var rig = new Rig();
        Check.Equal(0, rig.Host.ViewLag(new PlayerId(99)));
        rig.Client.Submit(new DriveCommand(rig.Client.Player));
        for (var i = 0; i < 30; i++)
        {
            rig.Client.Submit(new DriveCommand(rig.Client.Player));
            rig.Step();
        }
        var lag = rig.Host.ViewLag(rig.Client.Player);
        Console.WriteLine($"    host looks back {lag} steps ({lag * Dt * 1000:0} ms) for this guest");
        // a way there and back plus the delay of the picture, and no more than 0.4 s
        Check.That(lag is >= 9 and <= 12, $"lag {lag}");
    }

    [Test]
    public static void ADoorOpensAtOnceAndShutsAgainWhenTheHostSaysNo()
    {
        var me = new PlayerId(2);
        var doors = new DoorPrediction();
        var none = new List<IndoorState>();
        Check.That(doors.Note(new EnterBuilding(me, 77), none, 10), "not a door");

        // the host has not heard yet
        var shown = new List<IndoorState>();
        doors.Apply(shown, me, 10);
        Check.Equal(77L, shown.Single().Building);
        // it agrees after the way there and back, and then its word counts again
        shown = [new IndoorState(me, 77, 0, false)];
        doors.Apply(shown, me, 10.8);
        Check.That(!doors.Pending, "still waiting");

        // left again, but the old picture still says inside
        doors.Note(new LeaveBuilding(me), shown, 12);
        doors.Apply(shown, me, 12.1);
        Check.Equal(0, shown.Count);

        // a locked door: no answer, or a no
        doors.Note(new EnterBuilding(me, 78), none, 20);
        shown = [];
        doors.Apply(shown, me, 22.5);
        Check.Equal(0, shown.Count);
        doors.Note(new EnterBuilding(me, 78), none, 30);
        doors.Refuse();
        doors.Apply(shown, me, 30.1);
        Check.Equal(0, shown.Count);

        var seat = new SeatPrediction();
        seat.Enter(new EntityId(9), 1);
        Check.Equal<EntityId?>(new EntityId(9), seat.Waiting(false, 1.2));
        Check.Equal<EntityId?>(null, seat.Waiting(false, 3));
    }
}

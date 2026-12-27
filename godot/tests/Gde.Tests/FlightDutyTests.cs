using Gde.Activities;
using Gde.Challenge;
using Gde.Core;
using Gde.Linked.Craft;
using Gde.Vehicles;

namespace Gde.Tests;

public static class FlightDutyTests
{
    private static readonly PlayerId One = new(1);

    private sealed class Purse : IWallet
    {
        public long Money;
        public long Balance(PlayerId player) => Money;
        public void Earn(PlayerId player, long amount, TextKey reason, SimContext context) => Money += amount;
        public bool TrySpend(PlayerId player, long amount, TextKey reason, SimContext context) => false;
    }

    private sealed class Rig
    {
        public readonly Simulation Sim = new(seed: 3);
        public readonly Purse Wallet = new();
        public readonly FlightDutySystem Duty;
        public readonly Vehicle Plane;
        public readonly List<IEvent> Seen = [];
        private readonly SimContext _context;

        public Rig()
        {
            var vehicles = new VehicleSystem(VehicleTests.Catalog(), new VehicleTests.TestWorld { AllRunway = true }, null);
            Sim.Add(vehicles);
            Sim.Join(One, "een");
            var strips = Strips();
            var home = strips[0].Point(20);
            Plane = vehicles.Spawn("kist", home.X, home.Y);
            Sim.Find(One)!.Position = new WorldPos(home.X, home.Y);
            Sim.Enqueue(new EnterVehicle(One, Plane.Id));
            Sim.Step();
            Duty = new FlightDutySystem(strips, vehicles, Wallet);
            _context = new SimContext(Sim);
        }

        public static Strip[] Strips() =>
        [
            new("eelde", 0, 0, 0, 500, 34),
            new("veld-1", 3000, 0, 0, 420, 80),
        ];

        private void Deliver()
        {
            Sim.Step();
            Seen.AddRange(Sim.LastEvents);
        }

        public void Start()
        {
            Duty.Handle(new StartFlightDuty(One), _context);
            Deliver();
        }

        public void Stop()
        {
            Duty.Handle(new StopFlightDuty(One), _context);
            Deliver();
        }

        // the plane is where the test says it is, then the duty looks at it
        public void At(double x, double y, double z, double speed, bool ground, double sink = 0)
        {
            (Plane.X, Plane.Y, Plane.Z, Plane.Speed, Plane.OnGround, Plane.VerticalSpeed) = (x, y, z, speed, ground, -sink);
            Plane.Input.GearDown = true;
            Plane.Roll = 0;
            Duty.Tick(_context);
            Deliver();
        }

        public void Wait(double seconds, double x)
        {
            for (var i = 0; i < seconds / Simulation.TickSeconds; i++) At(x, 0, 60, 40, false);
        }

        public FlightDutyEnded? Ended => Seen.OfType<FlightDutyEnded>().LastOrDefault();
    }

    [Test]
    public static void AFlightThroughBothGatesToASoftLandingPaysTheMedal()
    {
        var r = new Rig();
        r.Start();
        var leg = r.Seen.OfType<FlightDutyLeg>().Single();
        Check.Equal(3, leg.Count);
        Check.Equal(FlightDutySystem.GateHeight, leg.Height);
        r.At(100, 0, 1, 30, true);
        r.Wait(14, 500);
        r.At(leg.X, leg.Y, 120, 55, false);
        leg = r.Seen.OfType<FlightDutyLeg>().Last();
        Check.Equal(1, leg.Index);
        r.Wait(32, 1500);
        r.At(leg.X, leg.Y, 120, 55, false);
        var field = r.Seen.OfType<FlightDutyLeg>().Last();
        Check.Equal(0, field.Height);
        r.Wait(30, 2500);
        r.At(field.X, field.Y, 2, 25, false, sink: 2);
        r.At(field.X, field.Y, 0, 1, true);
        Check.That(r.Ended is { Flown: true, Medal: 3, Earned: 190 }, "ended " + r.Ended);
        Check.Equal(190L, r.Wallet.Money);
        Check.Equal(26, r.Seen.OfType<ActivityXp>().Single(x => x.Trade == "lucht").Xp);
        Check.That(!r.Duty.Flying(One), "still flying");
    }

    [Test]
    public static void AGateAtTheWrongHeightDoesNotCount()
    {
        var r = new Rig();
        r.Start();
        var leg = r.Seen.OfType<FlightDutyLeg>().Single();
        r.At(leg.X, leg.Y, 300, 55, false);
        Check.Equal(1, r.Seen.OfType<FlightDutyLeg>().Count());
        r.At(leg.X + 1000, leg.Y, 300, 55, false);
        Check.Equal(1, r.Seen.OfType<FlightDutyLeg>().Last().Index);
        Check.That(r.Seen.OfType<FlightDutySaid>().Any(s => s.Text.Id == "craft.duty.missed"), "not told");
    }

    [Test]
    public static void StoppingOrGettingOutPaysNothing()
    {
        var r = new Rig();
        r.Start();
        r.Stop();
        Check.That(r.Ended is { Flown: false, Earned: 0 }, "stop");

        r.Start();
        r.Sim.Enqueue(new ExitVehicle(One));
        r.Sim.Step();
        r.At(100, 0, 0, 0, true);
        Check.Equal(2, r.Seen.OfType<FlightDutyEnded>().Count(e => !e.Flown));
        Check.Equal(0L, r.Wallet.Money);
    }

    [Test]
    public static void OnlyFromAFieldAndHomeIsTheOtherWay()
    {
        var r = new Rig();
        Check.Equal("veld-1", r.Duty.Destination(r.Duty.FieldAt(10, 0)!)!.Id);
        Check.Equal("eelde", r.Duty.Destination(r.Duty.FieldAt(3100, 0)!)!.Id);
        Check.That(r.Duty.FieldAt(1500, 900) is null, "a field in the middle of nowhere");
        r.Duty.Busy = _ => true;
        r.Start();
        Check.That(!r.Duty.Flying(One), "started while busy");
    }
}

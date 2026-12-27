using Gde.Aviation;
using Gde.Core;
using Gde.Linked.Craft;
using Gde.Vehicles;

namespace Gde.Tests;

public static class AviationTests
{
    private static readonly PlayerId One = new(1), Two = new(2);
    private static readonly AirStrip Field = new("eelde", 0, 0, 0, 500, 34);

    private sealed class Rig
    {
        public readonly Simulation Sim = new(seed: 4);
        public readonly VehicleSystem Vehicles;
        public readonly AviationSystem Air;
        public readonly List<IEvent> Seen = [];

        public Rig()
        {
            var world = new VehicleTests.TestWorld { AllRunway = true };
            Vehicles = new VehicleSystem(VehicleTests.Catalog(), world, null);
            Air = new AviationSystem([Field], Vehicles, world);
            Sim.Add(Vehicles);
            Sim.Add(Air);
            Sim.Join(One, "een");
            Sim.Join(Two, "twee");
        }

        public Vehicle Plane(PlayerId pilot, double y = 0)
        {
            var v = Vehicles.Spawn("kist", 80, y);
            Sim.Find(pilot)!.Position = new WorldPos(80, y);
            Sim.Enqueue(new EnterVehicle(pilot, v.Id));
            Step();
            return v;
        }

        public void Step(int ticks = 1)
        {
            for (var i = 0; i < ticks; i++)
            {
                Sim.Step();
                Seen.AddRange(Sim.LastEvents);
            }
        }

        // the plane comes down on the strip with this sink speed
        public void Land(Vehicle v, double sink)
        {
            (v.X, v.Y, v.Z, v.Speed, v.VerticalSpeed, v.OnGround, v.Heading) = (80, 0, 0.01, 26, -sink, false, 0);
            v.Lever = 0;
            Step(3);
        }
    }

    [Test]
    public static void APerfectLandingIsATenAndMeetsEveryChallenge()
    {
        var g = LandingGrading.Of(0.8, 25, Field, 80, 0, false)!.Value;
        Check.Equal(10.0, g.Mark);
        Check.Equal(3, g.Medal);
        Check.Equal("butter", g.Word);
        Check.Equal(63, LandingGrading.Challenges(g));
        var hard = LandingGrading.Of(0.8, 25, Field, 80, 0, true)!.Value;
        Check.Equal(LandingGrading.HardCap, hard.Mark);
        Check.Equal(0, LandingGrading.Challenges(hard));
        var wide = LandingGrading.Of(7, 44, Field, 400, 20, false)!.Value;
        Check.Equal(1.0, wide.Mark);
        Check.That(LandingGrading.Of(double.NaN, 25, Field, 0, 0, false) is null, "graded without figures");
    }

    [Test]
    public static void EachPilotHasHisOwnGradeAndRecord()
    {
        var r = new Rig();
        var plane = r.Plane(One);
        r.Land(plane, 1);
        var card = r.Seen.OfType<LandingGraded>().Single();
        Check.Equal(One, card.Player);
        Check.That(card.NewBest && card.Previous == 0, "first record");
        Check.Equal(card.Grade.Mark, r.Air.Record(One, "eelde"));
        Check.Equal(0.0, r.Air.Record(Two, "eelde"));
        Check.Equal(0, r.Air.ChallengesOf(Two));

        var again = new Rig();
        again.Air.Load(r.Air.Save()!);
        Check.Equal(card.Grade.Mark, again.Air.Record(One, "eelde"));
    }

    [Test]
    public static void AGuestBringsHisRecordsHomeWithoutLosingHisOwn()
    {
        static System.Text.Json.Nodes.JsonObject State(string pilots) =>
            System.Text.Json.Nodes.JsonNode.Parse($"{{\"systems\":{{\"aviation\":{{\"pilots\":{pilots}}}}}}}")!.AsObject();
        var own = State("""[{"player":1,"records":{"eelde":9,"veld-1":4},"challenges":1,"duties":2,"exam":true}]""");
        var left = State("""[{"player":2,"records":{"eelde":6,"veld-1":7},"challenges":4,"duties":1,"exam":false}]""");
        var pilot = Gde.Linked.Multiplayer.GuestEarnings.Merge(own, State("[]"), left, Two, One, 0)["systems"]!["aviation"]!["pilots"]![0]!;
        Check.Equal("""{"eelde":9,"veld-1":7}""", pilot["records"]!.ToJsonString());
        Check.Equal(5, (int)pilot["challenges"]!);
        Check.Equal(3, (int)pilot["duties"]!);
        Check.That((bool)pilot["exam"]!, "the exam was lost");
    }

    [Test]
    public static void AHardLandingCostsTheGearAndASchoolPlaneGetsNoCard()
    {
        var r = new Rig();
        var plane = r.Plane(One);
        r.Air.Excluded = _ => true;
        r.Land(plane, 6);
        Check.That(!r.Seen.OfType<LandingGraded>().Any(), "school plane graded");
        Check.That(plane.Health < 100 && plane.Health > 60, "health " + plane.Health);
        var zones = r.Air.ZonesOf(plane.Id)!;
        Check.That(zones[AirZone.Gear] < 100 && zones[AirZone.WingLeft] == 100, "gear " + zones[AirZone.Gear]);
        Check.Equal(AirZone.Gear, zones.Worst);
    }

    [Test]
    public static void DamageFollowsHealthAndARepairMakesItWhole()
    {
        var r = new Rig();
        var plane = r.Plane(One);
        plane.Health = 40;
        r.Step();
        var zones = r.Air.ZonesOf(plane.Id)!;
        Check.That(zones.Any && zones[AirZone.Motor] < 100 && plane.Air.PowerLoss > 0, "no damage");
        r.Vehicles.Repair(plane.Id);
        r.Step();
        Check.That(!zones.Any && plane.Air.PowerLoss == 0, "not repaired");
    }

    [Test]
    public static void TheZonesDecideHowADamagedPlaneFlies()
    {
        var z = new AirZones(false);
        z[AirZone.WingLeft] = 0;
        z[AirZone.Motor] = 0;
        var f = z.Fault();
        Check.That(f.RollBias < 0 && f.LiftLoss > 0 && f.PowerLoss <= 0.55, "fault");
        Check.That(z.TipLost(true) && !z.TipLost(false), "tip");
        Check.Equal(default, new AirZones(true) { [AirZone.Rotor] = 0 }.Fault());
        Check.Equal(AirZone.WingLeft, z.ZoneAt(0, -5, 8, 10));
        Check.Equal(AirZone.Tail, z.ZoneAt(-3.5, 0, 8, 10));
        Check.Equal(ZoneState.Gone, AirZones.StateOf(0));
    }

    [Test]
    public static void ABurningPlaneGetsTimeOnce()
    {
        var r = new Rig();
        var plane = r.Plane(One);
        (plane.Health, plane.Disabled, plane.BurnLeft) = (0, true, 8);
        r.Step(3);
        Check.That(plane.BurnLeft > 20 && plane.BurnLeft < 23, "burn " + plane.BurnLeft);
    }

    [Test]
    public static void AFullThrottleTakesADamagedEngineLessFar()
    {
        double Speed(double health)
        {
            var r = new Rig();
            var plane = r.Plane(One);
            plane.Health = health;
            r.Step();
            for (var i = 0; i < 90; i++)
            {
                r.Sim.Enqueue(new DriveCommand(One, Throttle: 1, Assist: false));
                r.Step();
            }
            return plane.Speed;
        }
        Check.That(Speed(35) < Speed(100) - 1, "damage has no effect");
    }

    [Test]
    public static void TheTickOfAWholeAircraftAllocatesNothing()
    {
        var r = new Rig();
        var plane = r.Plane(One);
        plane.Health = 50;
        r.Step();
        var context = new SimContext(r.Sim);
        Check.Equal(0L, Check.Allocated(() => r.Air.Tick(context)));
    }

    [Test]
    public static void EveryThirdDutyFromHomeIsTheExam()
    {
        Check.That(!ExamFlight.IsTurn(0) && !ExamFlight.IsTurn(1) && ExamFlight.IsTurn(2) && ExamFlight.IsTurn(5), "turns");
        var route = ExamFlight.Route([new("eelde", 0, 0), new("b", 9000, 0), new("a", 3000, 0)])!;
        Check.Equal(6, route.Length);
        Check.Equal("a,b,eelde", string.Join(",", route.Where(h => h.Field).Select(h => h.Id)));
        Check.That(ExamFlight.Route([new("eelde", 0, 0), new("a", 1, 1)]) is null, "one field is no tour");
        Check.Equal(ExamFault.None, ExamFlight.Judge(true, 3, true, true, 1));
        Check.Equal(ExamFault.HardLanding | ExamFault.Checklist, ExamFlight.Judge(true, 3, false, false, 1));
        Check.Equal(ExamFault.Unfinished | ExamFault.NoMedal, ExamFlight.Judge(false, 1, true, true, 0));
    }

    [Test]
    public static void TheExamBonusComesOncePerPilot()
    {
        var r = new Rig();
        Check.That(!r.Air.CountDuty(One, true) && !r.Air.CountDuty(One, true) && r.Air.CountDuty(One, true), "third");
        Check.That(!r.Air.CountDuty(Two, true), "own counter");
        var context = new SimContext(r.Sim);
        r.Air.EndExam(One, ExamFault.None, context);
        r.Step();
        r.Air.EndExam(One, ExamFault.None, context);
        r.Step();
        Check.Equal("250,0", string.Join(",", r.Seen.OfType<ExamJudged>().Select(e => e.Earned)));
        Check.That(r.Air.PassedExam(One) && !r.Air.PassedExam(Two), "per pilot");
    }

    [Test]
    public static void TheExamFliesItsThreeLandings()
    {
        var world = new VehicleTests.TestWorld { AllRunway = true };
        var sim = new Simulation(seed: 3);
        var vehicles = new VehicleSystem(VehicleTests.Catalog(), world, null);
        var air = new AviationSystem([Field], vehicles, world);
        sim.Add(vehicles);
        sim.Join(One, "een");
        Strip[] strips = [new("eelde", 0, 0, 0, 500, 34), new("veld-1", 3000, 0, 0, 420, 80), new("veld-2", 6000, 0, 0, 420, 80)];
        var duty = new FlightDutySystem(strips, vehicles) { Aviation = air };
        var plane = vehicles.Spawn("kist", 20, 0);
        sim.Find(One)!.Position = new WorldPos(20, 0);
        sim.Enqueue(new EnterVehicle(One, plane.Id));
        sim.Step();
        var context = new SimContext(sim);
        var seen = new List<IEvent>();
        void Deliver()
        {
            sim.Step();
            seen.AddRange(sim.LastEvents);
        }
        void At(double x, double z, double speed, bool ground, double sink = 0)
        {
            (plane.X, plane.Y, plane.Z, plane.Speed, plane.OnGround, plane.VerticalSpeed) = (x, 0, z, speed, ground, -sink);
            plane.Input.GearDown = true;
            duty.Tick(context);
            Deliver();
        }
        air.CountDuty(One, true);
        air.CountDuty(One, true);
        duty.Handle(new StartFlightDuty(One), context);
        Deliver();
        At(100, 0, 30, true);
        for (var i = 0; i < 6; i++)
        {
            var leg = seen.OfType<FlightDutyLeg>().Last();
            Check.Equal(i, leg.Index);
            if (leg.Height > 0) At(leg.X, leg.Height, 55, false);
            else
            {
                At(leg.X - 900, 20, 40, false, sink: 2);
                At(leg.X, 0, i == 5 ? 1 : 30, true);
            }
        }
        var verdict = seen.OfType<ExamJudged>().Single();
        Check.That((verdict.Faults & ~(int)ExamFault.NoMedal) == 0, "faults " + verdict.Faults);
    }

    [Test]
    public static void TheLightsFollowTheStateOfTheAircraft()
    {
        var parked = new LightInput(false, false, false, false, 0, 0, true, 0, 0, 0, 0);
        Check.That(!AircraftLights.State(parked).Master, "parked and empty is dark");
        var run = parked with { Manned = true, Speed = 20 };
        Check.That(AircraftLights.State(run) is { Landing: true, Strobe: true, Nav: false, Taxi: false }, "take-off run");
        Check.That(AircraftLights.State(run with { Speed = 3 }).Taxi, "taxi");
        Check.That(AircraftLights.State(run with { OnGround = false, Height = 500 }) is { Landing: false, Nav: true }, "cruise");
        Check.Equal((sbyte)-1, AircraftLights.Toggle(run));
        Check.Equal((sbyte)0, AircraftLights.Toggle(run with { Override = -1 }));
        Check.That(!AircraftLights.State(run with { Wrecked = true }).Master, "wreck");
        Check.That(AircraftLights.Strobe(0.03) > 0.9 && AircraftLights.Strobe(0.6) < 0.01, "strobe");
        Check.That(AircraftLights.Beacon(0.1) > 0.9 && AircraftLights.Beacon(0.5) < 0.01, "beacon");
    }

    [Test]
    public static void TheGuidePointsAndTheRingsStandStill()
    {
        var g = AirGuide.To(0, 0, 50, 0, 30, 1000, 0, 120);
        Check.That(g is { Bearing: 90, Side: Heading.Ahead, Climb: 70 }, g.ToString());
        Check.Equal(Heading.Behind, AirGuide.To(0, 0, 0, Math.PI, 30, 1000, 0).Side);
        Check.Equal(Heading.Right, AirGuide.To(0, 0, 0, 0, 30, 0, 1000).Side);
        Span<RingSample> a = stackalloc RingSample[5];
        Span<RingSample> b = stackalloc RingSample[5];
        Check.Equal(5, AirGuide.Rings(0, 0, 1000, 0, a));
        Check.That(AirGuide.Rings(50, 0, 1000, 0, b) > 0 && Math.Abs(a[1].X - b[0].X) < 1e-6, "the ring moved with the flyer");
        Check.Equal(0, AirGuide.Rings(990, 0, 1000, 0, b));
        Check.That(AirGuide.Arrived(10, 10, 100, 0, 0, 110) && !AirGuide.Arrived(10, 10, 100, 0, 0, 200), "arrival");
    }
}

using Gde.Activities;
using Gde.Aviation;
using Gde.Core;
using Gde.Linked.Characters;
using Gde.Police;
using Gde.Progress;
using Gde.Wardrobe;

namespace Gde.Tests;

public static class FindsFieldsTests
{
    private static readonly PlayerId One = new(1);
    private static readonly AirStrip Strip = new("eelde", 100, 200, 0, 520, 34);

    [Test]
    public static void AFieldHasLightsAndFourPapiLampsThatFollowTheGlidePath()
    {
        var lamps = Airfield.Lamps(Strip);
        Check.Equal(2 * 18 + 7, lamps.Count, "lamps");
        Check.That(lamps.Count(l => l.Colour == LampColour.Red) == 2 && lamps.Count(l => l.Colour == LampColour.Green) == 9, "green in, red out");
        var papi = 520 * 0.12;
        int At(double distance, double degrees) => Airfield.Papi(Strip, 100 + papi - distance, 200, distance * Math.Tan(degrees * Math.PI / 180));
        Check.Equal(2, At(600, 3), "on the glide path");
        Check.Equal(4, At(600, 5), "too high");
        Check.Equal(0, At(600, 1), "too low");
        Check.Equal(-1, At(2500, 3), "too far");
        Check.Equal(-1, At(-50, 3), "past the boxes");
        Check.That(Airfield.SockDroop(1) == 0 && Airfield.SockDroop(0) > 1, "windsock");
    }

    [Test]
    public static void AnEggCallsFasterAndHigherCloserBy()
    {
        var lure = new Lure();
        Check.That(lure.Tick(0.1, 80) is null && lure.Tick(0.1, 1) is null, "out of reach and on top of it");
        var far = lure.Tick(0.1, 38)!.Value;
        Check.That(lure.Tick(1, 38) is null, "a pause between calls");
        lure.Tick(0.1, 80);
        var near = lure.Tick(0.1, 4)!.Value;
        Check.That(near.Strength > far.Strength && near.Tone > far.Tone, "stronger and higher");
    }

    [Test]
    public static void EveryFourRewardsAreAStepOfMoving()
    {
        var rewards = Enumerable.Range(1, 30).Select(i => new CollectionReward("r" + i, "vis", null, i, "souvenir", "x")).ToArray();
        var sim = new Simulation();
        var system = new CollectionRewardSystem(rewards);
        sim.Add(system);
        sim.Join(One, "p1");
        var steps = new List<int>();
        for (var i = 0; i < 25; i++)
        {
            sim.Publish(new UniqueFound(One, "vis", "v" + i));
            sim.Step();
            steps.AddRange(sim.LastEvents.OfType<MovementImproved>().Select(e => e.Step));
        }
        sim.Step();
        steps.AddRange(sim.LastEvents.OfType<MovementImproved>().Select(e => e.Step));
        Check.Equal("1,2,3,4,5", string.Join(",", steps), "steps told once");
        Check.That(Math.Abs(system.Pace(One) - 1.05) < 1e-9 && Math.Abs(system.BreathUse(One) - 0.75) < 1e-9, "the most");
        Check.Equal(1.0, system.Pace(new PlayerId(2)), "per player");
    }

    private sealed class Mound : IActivityWorld
    {
        public double Land(double x, double y) => Math.Sqrt((x - 700) * (x - 700) + (y - 700) * (y - 700)) < 40 ? 8 : 0;
    }

    [Test]
    public static void AHighPlaceIsToldOnceAndKept()
    {
        var sim = new Simulation();
        var system = new ActivitySystem(ActivityBed.Data(), new ActivityBed.Wallet(), new Mound());
        sim.Add(system);
        sim.Join(One, "p1");
        var told = new List<HighPlaceReached>();
        void Run()
        {
            for (var i = 0; i < 40; i++)
            {
                sim.Step();
                told.AddRange(sim.LastEvents.OfType<HighPlaceReached>());
            }
        }
        sim.Find(One)!.Position = new WorldPos(700, 700);
        Run();
        sim.Find(One)!.Position = new WorldPos(0, 0);
        Run();
        system.Load(system.Save());
        sim.Find(One)!.Position = new WorldPos(700, 700);
        Run();
        Check.Equal(1, told.Count, "once");
        Check.Equal("duin", told[0].Kind);
    }

    [Test]
    public static void RolesDressTheSamePersonTheSameWay()
    {
        var catalog = WardrobeCatalog.Load(Path.Combine(ActivityBed.Root(), "data-src", "wardrobe"));
        foreach (var role in (string[])["agent", RoleOutfits.Supporter, RoleOutfits.Fire, RoleOutfits.Ambulance, RoleOutfits.Catering])
            for (var seed = 0; seed < 40; seed++)
            {
                var a = RoleOutfits.For(catalog, role, seed);
                Check.That(a.Key == RoleOutfits.For(catalog, role, seed).Key && a.Pieces.Count >= 3, role);
            }
        Check.That(RoleOutfits.For(catalog, RoleOutfits.Ambulance, 7).Pieces.Contains("ambulancejas.geel"), "the yellow coat");
        // day 2 is a Saturday with a home match, the Saturday after it is away
        Check.That(RoleOutfits.SupporterShare(2, 18.5, 1804, 1458) > 0, "home match");
        Check.Equal(0.0, RoleOutfits.SupporterShare(9, 18.5, 1804, 1458), "away");
        Check.Equal(0.0, RoleOutfits.SupporterShare(2, 10, 1804, 1458), "morning");
        Check.Equal(0.0, RoleOutfits.SupporterShare(2, 18.5, 5000, 1458), "far away");
    }

    [Test]
    public static void ConesAreNearestFirstAndSkipWhatCannotLook()
    {
        PoliceUnitView Unit(int id, PoliceUnitKind kind, double x, bool down = false) => new(id, kind, One, new WorldPos(x, 0), 0, 0, false, down);
        PoliceUnitView[] units = [Unit(1, PoliceUnitKind.Patrol, 300), Unit(2, PoliceUnitKind.Foot, 20), Unit(3, PoliceUnitKind.Helicopter, 5),
            Unit(4, PoliceUnitKind.Patrol, 100, down: true), Unit(5, PoliceUnitKind.Patrol, 900), Unit(6, PoliceUnitKind.Patrol, 50)];
        var cones = new VisionCone[2];
        Check.Equal(2, VisionCones.Of(units, 0, 0, cones));
        Check.That(cones[0].X == 20 && cones[1].X == 50, "nearest first");
        Check.That(cones[0].Range == PoliceRules.SeeRangeFoot && cones[1].Range == PoliceRules.SeeRangeCar, "ranges");
        Check.Equal(0L, Check.Allocated(() => VisionCones.Of(units, 0, 0, cones)), "no allocations");
    }
}

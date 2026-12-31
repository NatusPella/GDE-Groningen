using Gde.CityLife;
using Gde.Core;
using Gde.Pedestrians;
using Gde.Police;
using Gde.Traffic;
using Gde.Vehicles;
using Gde.World;
using Obstacle = Gde.Vehicles.Obstacle;

namespace Gde.Tests;

/// <summary>The street answering to shots, the open data about the streets and the rules of driving and parking.</summary>
public static class StreetLifeTests
{
    private static readonly PlayerId One = new(1), Guest = new(2);

    private sealed class Flat : IVehicleWorld
    {
        public int Obstacles(double x, double y, double radius, Span<Obstacle> found) => 0;
    }

    private static string Data(string file)
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (!File.Exists(Path.Combine(dir.FullName, "Directory.Build.props"))) dir = dir.Parent!;
        return Gde.World.SharedData.File(Path.Combine(dir.FullName, ".."), "data", file);
    }

    private static NavGraph Street(double speed = 8.3)
    {
        var graph = new NavGraph();
        NavNode a = new(0, 0), b = new(2000, 0);
        graph.AddEdge(a, b, 2000, speed, Access.Car | Access.Bike | Access.Foot);
        graph.AddEdge(b, a, 2000, speed, Access.Car | Access.Bike | Access.Foot);
        return graph;
    }

    private static void Run(Simulation sim, double seconds)
    {
        for (var i = 0; i < (int)Math.Round(seconds / Simulation.TickSeconds); i++) sim.Step();
    }

    private sealed class Shot(WorldPos where) : ISystem
    {
        public bool Fire;
        public string Key => "test.shot";
        public void Tick(SimContext context)
        {
            if (!Fire) return;
            Fire = false;
            context.Publish(new PedestrianDisturbance(DisturbanceKind.Gunshot, where, 35));
        }
    }

    [Test]
    public static void TrafficStopsOrSpeedsOffAfterAShot()
    {
        var sim = new Simulation(3);
        var traffic = new TrafficSystem(new TrafficNetwork(Street()), new TrafficSettings { CarsPerPlayer = 0, BikesPerPlayer = 0 });
        var shot = new Shot(new WorldPos(520, 0));
        sim.Add(shot);
        sim.Add(traffic);
        sim.Join(One, "one");
        sim.Enqueue(new MoveCommand(One, new WorldPos(400, 30), 0));
        sim.Step();
        var random = new DeterministicRandom(9);
        var edge = traffic.Network.Edge(0).From == 0 ? 0 : 1;
        // one car at a time, so that no car is held up by the one before it
        int stopped = 0, fast = 0;
        for (var i = 0; i < 10; i++)
        {
            var car = traffic.Place(edge, 480, VehicleKind.Car, random);
            Check.That(car != 0, "placed");
            Run(sim, 3);
            var usual = traffic.Vehicles[0].Speed;
            shot.Fire = true;
            Run(sim, 2.5);
            var now = traffic.Vehicles[0].Speed;
            if (now < 0.5) stopped++;
            else if (now > usual + 1) fast++;
            Run(sim, 8);
            Check.That(Math.Abs(traffic.Vehicles[0].Speed - usual) < 1.5, "and it passes");
            Check.That(traffic.Remove(car), "removed");
        }
        Check.That(stopped > 0 && fast > 0 && stopped + fast == 10, $"stopped {stopped}, sped off {fast}");
    }

    [Test]
    public static void ACrowdLooksUpAtAShotAndStays()
    {
        var sim = new Simulation(5);
        var peds = new PedestrianSystem(new WalkNetwork(Street()), new PedestrianEnvironment(), new PedestrianConfig { BaseCrowd = 0, Vignettes = false });
        var ask = new Ask();
        var shot = new Shot(new WorldPos(360, 0));
        sim.Add(ask);
        sim.Add(shot);
        sim.Add(peds);
        sim.Join(Guest, "guest");
        sim.Enqueue(new MoveCommand(Guest, new WorldPos(300, 0), 0));
        Run(sim, 1);
        ask.Request = new CrowdRequested("game", new WorldPos(300, 0), 8, 12);
        Run(sim, 1);
        var views = new PedestrianView[300];
        var before = views.AsSpan(0, peds.CopyTo(views, sim.TickCount)).ToArray();
        Check.That(before.Length >= 8, $"onlookers: {before.Length}");
        shot.Fire = true;
        Run(sim, 0.5);
        var during = views.AsSpan(0, peds.CopyTo(views, sim.TickCount)).ToArray();
        Check.That(during.All(v => v.Role == Role.Vignette && v.Mood == Mood.Stand), "nobody runs");
        Check.That(during.All(v => Math.Abs(Math.Atan2(-v.Y, 360 - v.X) - v.Heading) < 0.01), "all look at the bang");
        Run(sim, 5);
        var after = views.AsSpan(0, peds.CopyTo(views, sim.TickCount)).ToArray();
        Check.That(after.All(v => Math.Abs(Math.Atan2(-v.Y, 300 - v.X) - v.Heading) < 0.01), "and turn back");
    }

    private sealed class Ask : ISystem
    {
        public CrowdRequested? Request;
        public string Key => "test.ask";
        public void Tick(SimContext context)
        {
            if (Request is null) return;
            context.Publish(Request);
            Request = null;
        }
    }

    [Test]
    public static void CountedRhythmFollowsTheHourAndTheDay()
    {
        var p = TrafficProfiles.Load(Data("drukte_profielen.json")) ?? throw new InvalidOperationException("no file");
        // weekday 1 is a Monday, day 10 is past the holiday
        var rush = p.Cars(RoadKind.Street, 7.5, 1, 10, 0);
        Check.That(rush > 0.6 && rush <= 1, $"rush {rush}");
        Check.That(p.Cars(RoadKind.Street, 3, 1, 10, 0) is >= 0.15 and < 0.4, "a quiet night that keeps a floor");
        Check.That(p.Cars(RoadKind.Street, 7.5, 1, 2, 0) < rush, "holiday");
        Check.That(p.Cars(RoadKind.Street, 7.5, 0, 10, 0) < rush, "sunday morning");
        Check.That(p.Cars(RoadKind.Street, 7.5, 1, 10, 1) < rush, "rain");
        Check.That(p.Bikes(3, 1, 10, 0) == 0.35 && p.Walkers(3, 1, 10, 0) >= 0.2 && p.Walkers(16, 1, 10, 0) <= 1, "floors and ceilings");
    }

    [Test]
    public static void NeighbourhoodsSetWhoWalksThere()
    {
        var n = Neighbourhoods.Load(Data("buurtprofielen.json")) ?? throw new InvalidOperationException("no file");
        Check.That(n.Count > 1000, $"{n.Count}");
        var centre = n.At(191.86, 138.11) ?? throw new InvalidOperationException("no centre");
        Check.That(centre.Student > centre.Elderly && centre.Crowd > 0.9 && centre.Crowd <= 1, $"{centre}");
        Check.That(Math.Abs(centre.Student + centre.Adult + centre.Elderly - 1) < 1e-9, "shares");
        Check.That(n.At(-900000, 0) is null, "nothing outside the province");
    }

    [Test]
    public static void RealOpeningHoursAreRead()
    {
        var week = OsmHours.Parse("Mo-Fr 08:00-20:00; Sa 08:00-18:00; Su off; PH off") ?? throw new InvalidOperationException("unreadable");
        Check.That(week.Open(1, 19) && !week.Open(6, 19) && !week.Open(0, 12), "days");
        var night = OsmHours.Parse("Th,Su 15:00-01:00; Fr,Sa 15:00-03:00")!;
        Check.That(night.Open(6, 2) && night.Open(4, 16) && !night.Open(1, 16), "past midnight");
        Check.That(OsmHours.Parse("24/7")!.Open(3, 4), "always");
        Check.That(OsmHours.Parse("Oct-Mar 10:00-12:00; Apr-Sep 09:00-18:00")!.Open(2, 16), "summer");
        Check.That(OsmHours.Parse("op afspraak") is null, "unreadable");
        var real = RealHours.Load(Data("openingstijden.json")) ?? throw new InvalidOperationException("no file");
        Check.That(real.Count > 1300, $"{real.Count}");
        Check.That(real.At("winkel", null, -25630.8, 5572) is not null && real.At("kerk", null, -25630.8, 5572) is null, "by place and kind");
    }

    private static (Simulation, VehicleSystem) Cars(ulong seed = 1)
    {
        var sim = new Simulation(seed);
        var vehicles = new VehicleSystem(VehicleTests.Catalog(), new Flat());
        sim.Add(vehicles);
        sim.Join(One, "one");
        sim.Join(Guest, "guest");
        return (sim, vehicles);
    }

    [Test]
    public static void AParkedCarIsLockedForEverybody()
    {
        var alarms = 0;
        for (ulong seed = 1; seed <= 40; seed++)
        {
            var (sim, vehicles) = Cars(seed);
            var v = vehicles.Spawn("mug", 0, 0, foreign: true);
            v.Locked = true;
            sim.Enqueue(new MoveCommand(Guest, new WorldPos(0, -1.5), 0));
            sim.Enqueue(new EnterVehicle(Guest, v.Id));
            sim.Step();
            Check.That(vehicles.VehicleOf(Guest) is null && sim.LastEvents.Any(e => e is VehicleRefused), "locked");
            sim.Enqueue(new EnterVehicle(Guest, v.Id));
            sim.Step();
            Check.That(vehicles.VehicleOf(Guest) is null, "too soon");
            Run(sim, 1.3);
            sim.Enqueue(new EnterVehicle(Guest, v.Id));
            sim.Step();
            Check.That(vehicles.VehicleOf(Guest) == v && !v.Locked, "open");
            if (!sim.LastEvents.Any(e => e is VehicleAlarm)) continue;
            alarms++;
            Check.That(v.AlarmLeft > 0, "sounding");
            Run(sim, 1);
            Check.That(v.Hazards, "flashing");
            Run(sim, 9);
            Check.That(!v.Hazards && v.AlarmLeft == 0, "quiet again");
        }
        Check.That(alarms is > 0 and < 30, $"alarms: {alarms}");
    }

    [Test]
    public static void ACleanKilometreAndASmokingEngineAreNoticed()
    {
        var (sim, vehicles) = Cars();
        var v = vehicles.Spawn("mug", 0, 0);
        sim.Enqueue(new MoveCommand(One, new WorldPos(0, -1.5), 0));
        sim.Enqueue(new EnterVehicle(One, v.Id));
        sim.Step();
        v.CleanMetres = 999.9;
        sim.Enqueue(new DriveCommand(One, Throttle: 1));
        var said = 0;
        for (var i = 0; i < 90; i++)
        {
            sim.Step();
            said += sim.LastEvents.Count(e => e is VehicleNotice { Number: 1, Player.Value: 1 });
        }
        Check.Equal(1, said, "one word for the kilometre");
        v.Health = 40;
        sim.Step();
        Check.That(v.CleanMetres < 1, "a dent starts over");
        vehicles.PoliceNear = (_, _) => true;
        var sermons = 0;
        for (var i = 0; i < 300; i++)
        {
            sim.Step();
            sermons += sim.LastEvents.Count(e => e is PoliceNotice);
        }
        Check.Equal(1, sermons, "one sermon per smoking engine");
    }

    [Test]
    public static void WrecksOffTheStreetAreClearedAway()
    {
        var (sim, vehicles) = Cars();
        sim.Enqueue(new MoveCommand(One, new WorldPos(0, 0), 0));
        var own = vehicles.Spawn("mug", 9000, 0);
        own.Wrecked = true;
        for (var i = 0; i < VehicleSystem.MostWrecks + 3; i++)
        {
            var v = vehicles.Spawn("mug", 20 * (i + 1), 10, foreign: true);
            v.Wrecked = true;
        }
        Run(sim, 2.1);
        Check.Equal(VehicleSystem.MostWrecks + 1, vehicles.Vehicles.Count, "the own wreck stays");
        Check.That(vehicles.Vehicles.Contains(own) && vehicles.Vehicles.All(v => v == own || v.X <= 20 * VehicleSystem.MostWrecks), "the farthest went");
    }
}

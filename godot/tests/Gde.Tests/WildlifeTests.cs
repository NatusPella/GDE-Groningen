using Gde.Activities;
using Gde.Combat;
using Gde.Core;
using Gde.Environment;
using Gde.Pedestrians;
using Gde.Terrain;
using Gde.Vehicles;
using Gde.Wildlife;
using Gde.World;

namespace Gde.Tests;

public static class WildlifeTests
{
    private static Point[] Rect(double x0, double y0, double x1, double y1) => [new(x0, y0), new(x1, y0), new(x1, y1), new(x0, y1)];

    // tile (0, 0) starts at (330, 75): a wide canal and a street of houses beside it
    private static TerrainWorld World()
    {
        var water = new Table(1);
        water.Columns["pts"] = [Rect(500, 100, 620, 900)];
        water.Columns["kind"] = ["kanaal"];
        water.Columns["lv"] = [-2.3];
        var houses = new Table(40);
        var rings = new object?[40];
        for (var i = 0; i < rings.Length; i++) rings[i] = Rect(380, 120 + i * 18, 420, 132 + i * 18);
        houses.Columns["pts"] = rings;
        var world = new TerrainWorld();
        world.Add(TerrainTile.Build(0, 0, new Dictionary<int, Table> { [TerrainTile.Water] = water, [TerrainTile.Buildings] = houses }));
        return world;
    }

    private static List<Critter> Around(Fauna fauna)
    {
        var all = new List<Critter>();
        for (var x = 9; x <= 16; x++)
        for (var y = 3; y <= 21; y++)
            all.AddRange(fauna.At(x, y));
        return all;
    }

    [Test]
    public static void WildlifeIsTheSameForEveryScreen()
    {
        var terrain = World();
        List<Critter> one = Around(new Fauna(terrain, (_, _) => "overig")), two = Around(new Fauna(terrain, (_, _) => "overig"));
        Check.That(one.Count > 10, "the canal has animals");
        Check.Equal(one.Count, two.Count, "count");
        for (var i = 0; i < one.Count; i++)
        {
            var (a, b) = (Fauna.Pose(one[i], 12345.6), Fauna.Pose(two[i], 12345.6));
            Check.That(one[i].Kind == two[i].Kind && a.X == b.X && a.Y == b.Y && a.Heading == b.Heading, "same animal, same pose");
        }
        Check.That(one.Any(c => c.Kind == FaunaKind.Fish), "fish");
        Check.That(one.Any(c => c.Kind is FaunaKind.Drake or FaunaKind.Goose or FaunaKind.Swan), "ducks and geese");
        Check.That(one.Any(c => c.Kind == FaunaKind.Cat), "cats");
        Check.That(!one.Any(c => c.Kind == FaunaKind.Seal), "no seals in the city");
    }

    [Test]
    public static void WildlifeStaysWhereItBelongs()
    {
        var terrain = World();
        var animals = Around(new Fauna(terrain, (_, _) => "lauwerskust"));
        Check.That(animals.Any(c => c.Kind == FaunaKind.Seal), "seals on that coast");
        foreach (var c in animals)
            for (var time = 0.0; time < 200; time += 1.7)
            {
                var p = Fauna.Pose(c, time);
                if (c.Kind == FaunaKind.Cat) Check.That(!terrain.InBuilding(p.X, p.Y) && !terrain.IsWater(p.X, p.Y), "a cat walks outside and dry");
                else if (c.Kind != FaunaKind.Heron && !c.Ashore) Check.That(terrain.IsWater(p.X, p.Y), $"{c.Kind} in the water");
            }
        Check.Equal(0L, Check.Allocated(() =>
        {
            for (var i = 0; i < animals.Count; i++) Fauna.Pose(animals[i], 77);
        }), "no garbage per frame");
    }

    [Test]
    public static void WildlifeTakesFrightAndSettles()
    {
        var fauna = new Fauna(World(), (_, _) => "overig");
        var animals = Around(fauna);
        var duck = animals.First(c => c.Kind is FaunaKind.Drake or FaunaKind.Goose or FaunaKind.Swan);
        var at = Fauna.Pose(duck, 100);
        fauna.Watch(duck, 100, [new Mover(at.X + 2, at.Y, 3)]);
        Check.Equal(100.0, duck.ScaredAt, "scared");
        var later = Fauna.Pose(duck, 101);
        Check.That(duck.Reach > 0 && later.X < at.X, "swims away from the walker");
        Fauna.Pose(duck, 130);
        Check.That(double.IsNaN(duck.ScaredAt), "calm again");

        var cat = animals.First(c => c.Kind == FaunaKind.Cat);
        cat.Tame = true;
        var sat = Fauna.Pose(cat, 100);
        fauna.Watch(cat, 100, [new Mover(sat.X + 1, sat.Y, 1.2)]);
        Check.That(double.IsNaN(cat.ScaredAt), "a tame cat stays for a quiet walker");
        fauna.Watch(cat, 100, [new Mover(sat.X + 4, sat.Y, 6)]);
        Check.Equal(100.0, cat.ScaredAt, "but not for a runner");
    }

    [Test]
    public static void WildlifeCallsAreShared()
    {
        var duck = new Critter { Kind = FaunaKind.Drake, Id = 42 };
        var calls = 0;
        for (var time = 0.0; time < 1600; time += 0.1)
            if (Fauna.Call(duck, time, time + 0.1) is not null) calls++;
        Check.That(calls is > 80 and < 120, $"about one call in 16 s, got {calls}");
        Check.That(Fauna.Call(new Critter { Kind = FaunaKind.Swan }, 0, 100) is null, "swans are silent");
    }

    private static (Simulation Sim, WildlifeSystem Animals, VehicleSystem Vehicles, List<IEvent> Events) Session(TerrainWorld terrain, Func<double> time)
    {
        var vehicles = new VehicleSystem(VehicleTests.Catalog(), new VehicleTests.TestWorld());
        var animals = new WildlifeSystem(new Fauna(terrain, (_, _) => "overig"), terrain, time, null, vehicles.Vehicles, []);
        var sim = new Simulation(3);
        var heard = new Listener();
        sim.Add(animals);
        sim.Add(heard);
        sim.Join(new PlayerId(1), "a");
        return (sim, animals, vehicles, heard.Events);
    }

    private sealed class Listener : ISystem
    {
        public readonly List<IEvent> Events = [];
        public string Key => "test.listener";
        public void Tick(SimContext context) { }
        public void On(IEvent happened, SimContext context) => Events.Add(happened);
    }

    [Test]
    public static void WildlifeGoesIntoTheAnimalBookOncePerPlayer()
    {
        var terrain = World();
        var (sim, animals, _, events) = Session(terrain, () => 100);
        var duck = Around(animals.Fauna).First(c => c.Kind is FaunaKind.Drake or FaunaKind.Hen);
        var at = Fauna.Pose(duck, 100);
        sim.Enqueue(new MoveCommand(new PlayerId(1), new WorldPos(at.X, at.Y), 0));
        for (var i = 0; i < 300; i++) sim.Step();
        Check.Equal(1, events.OfType<WildlifeSeen>().Count(e => e.Species == "Duck"), "ducks are written down once");
        var saved = animals.Save();
        animals.Reset();
        Check.That(!animals.HasSeen(new PlayerId(1), "Duck"), "a new game starts with an empty book");
        animals.Load(saved);
        Check.That(animals.HasSeen(new PlayerId(1), "Duck"), "the book is saved");
    }

    [Test]
    public static void WildlifeIsRunOverByACarAndNotByABike()
    {
        var terrain = World();
        foreach (var (spec, killed) in new[] { ("wervelwind", true), ("stadsfiets", false) })
        {
            var (sim, animals, vehicles, events) = Session(terrain, () => 100);
            var cat = Around(animals.Fauna).First(c => c.Kind == FaunaKind.Cat);
            var at = Fauna.Pose(cat, 100);
            var car = vehicles.Spawn(spec, at.X, at.Y);
            car.Speed = 12;
            sim.Step();
            Check.Equal(killed, events.OfType<AnimalRunOver>().Any(e => e.Animal == cat.Id), spec);
            Check.Equal(killed, animals.Fauna.Dead(cat.Id, 101), "the body lies there");
            Check.That(!animals.Fauna.Dead(cat.Id, 100 + Fauna.CarcassSeconds + 1), "and is gone later");
        }
    }

    [Test]
    public static void WildlifeFliesFromAShot()
    {
        var terrain = World();
        var (sim, animals, _, _) = Session(terrain, () => 100);
        var duck = Around(animals.Fauna).First(c => c.Kind is FaunaKind.Drake or FaunaKind.Goose or FaunaKind.Swan);
        var at = Fauna.Pose(duck, 100);
        animals.Fauna.Bang(at.X + 15, at.Y, 100);
        animals.Fauna.Watch(duck, 100, []);
        Check.Equal(100.0, duck.ScaredAt, "within three times the flight distance");
    }

    [Test]
    public static void WildlifeSealsLieOutAtLowWaterOnly()
    {
        var fauna = new Fauna(World(), (_, _) => "lauwerskust");
        var seal = Around(fauna).FirstOrDefault(c => c.Ashore) ?? new Critter
        {
            Kind = FaunaKind.Seal, Id = 7, Ashore = true, Water = -2.3f, Level = -1, Spots = [new Point(560, 500)],
        };
        double low = 0, high = 6.21 / 24 * DayClock.DaySeconds;
        while (!Fauna.LowWater(low)) low += 10;
        while (Fauna.LowWater(high)) high += 10;
        Check.That(Fauna.Pose(seal, low).Z > Fauna.Pose(seal, high).Z, "up on the bank when it is dry, in the water when it is not");
    }

    [Test]
    public static void WildlifeDogsWalkBesideTheirOwner()
    {
        var fauna = new Fauna(World(), (_, _) => "overig");
        var ids = Enumerable.Range(1, 600).Select(i => new PedestrianView(new EntityId(i), 10, 10, 0, 1.3, Mood.Walk, default, Role.Walker, AgeGroup.Adult, i, null));
        var dogs = ids.Count(w => Fauna.HasDog(w));
        Check.That(dogs is > 20 and < 90, $"some walkers have a dog, got {dogs}");
        var owner = ids.First(w => Fauna.HasDog(w));
        var pose = fauna.DogPose(owner, 50);
        Check.That(Math.Abs(pose.X - 10) < 1.5 && Math.Abs(pose.Y - 10) < 1.5, "on the lead");
    }
}

using Gde.Terrain;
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
}

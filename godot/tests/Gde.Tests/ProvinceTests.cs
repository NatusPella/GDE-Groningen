using Gde.Province;
using Gde.Terrain;
using Gde.Vehicles;
using Gde.World;

namespace Gde.Tests;

public static class ProvinceTests
{
    private static string Game(string file) => File.ReadAllText(Path.Combine(RulesSource.Repo, "game", "data", file));
    private static string Own(string file) => File.ReadAllText(Path.Combine(RulesSource.Godot, "data-src", "province", file));

    [Test]
    public static void ProvinceMatrixSignsShowRegimeRainAndLimit()
    {
        var signs = MsiNetwork.Parse(Game("msi_groningen.json"));
        Check.That(signs.Portals.Count > 10, "portals");
        var ring = signs.Portals.First(p => MsiNetwork.RegimeOf(p) == 80);
        Check.Equal(80, MsiNetwork.Show(ring, 0).Kmh);
        var plain = signs.Portals.First(p => MsiNetwork.RegimeOf(p) == 0);
        Check.Equal(0, MsiNetwork.Show(plain, 0).Kmh);
        Check.Equal(80, MsiNetwork.Show(plain, 1).Kmh);
        Check.Equal(50, MsiNetwork.Show(plain, 0, jam: 500).Kmh);
        var heading = Math.Atan2(ring.Uy, ring.Ux);
        double x = ring.X + ring.Ux * 40, y = ring.Y + ring.Uy * 40;
        Check.That(signs.LimitAt(x, y, heading, 0) > 0, "limit just past the gantry");
        Check.Equal(0, signs.LimitAt(x + 5000, y + 5000, heading, 0));
        Check.Equal(0L, Check.Allocated(() => signs.LimitAt(x, y, heading, 0)));
    }

    [Test]
    public static void ProvinceBusynessFollowsTheDay()
    {
        var busy = BusynessProfiles.Parse(Game("drukte_profielen.json"));
        Check.That(busy.Cars(17, 2, 10) > busy.Cars(3, 2, 10), "rush hour beats the night");
        Check.That(busy.Walkers(12, 2, 10) is > 0 and <= 1, "walkers");
        Check.That(busy.Bikes(8, 1, 10) > busy.Bikes(8, 0, 10), "Monday morning against Sunday");
    }

    [Test]
    public static void ProvinceNeighbourhoodsThinVillages()
    {
        var areas = NeighbourhoodProfiles.Parse(Game("buurtprofielen.json"));
        Check.That(areas.Count > 500, "neighbourhoods");
        Check.That(areas.At(0, 0).CrowdFactor > areas.At(-23212, -28052).CrowdFactor - 0.001, "the centre is busy");
        Check.That(areas.At(1e7, 1e7) == NeighbourhoodProfiles.Default, "outside");
    }

    [Test]
    public static void ProvinceFaunaGridPlansTheSameEverywhere()
    {
        var grid = FaunaGrid.Parse(Game("fauna_grid.json"));
        List<GridSighting> one = [], two = [];
        for (var x = -20000; x < 20000; x += 480)
        for (var y = -20000; y < 20000; y += 2000)
        {
            grid.Plan(x, y, Habitat.Meadow, 3, 12, (_, _) => Habitat.Meadow, one);
            grid.Plan(x, y, Habitat.Meadow, 3, 12, (_, _) => Habitat.Meadow, two);
        }
        Check.That(one.Count > 0, "somewhere there are meadow birds");
        Check.That(one.SequenceEqual(two), "same plan twice");
    }

    [Test]
    public static void ProvinceTownsHaveACharacter()
    {
        var towns = TownProfiles.Parse(Own("towns.json"));
        foreach (var id in (string[])["delfzijl", "veendam", "winschoten"])
        {
            var town = towns.All.Single(t => t.Id == id);
            Check.That(towns.At(town.X, town.Y)?.Id == id, id);
            var plan = TownProfiles.Plan(town);
            Check.That(plan.Any(i => i.Shop is not null) && plan.Count(i => i.Shop is null) > 3, id + " plan");
            Check.That(plan.Select(i => i.Tries[0]).SequenceEqual(TownProfiles.Plan(town).Select(i => i.Tries[0])), "same every run");
            Check.That(TownProfiles.Mood(town, 9, 0, "").Contains("ochtend", StringComparison.Ordinal), "morning line");
        }
        Check.That(TownProfiles.Kerb(0, 10, (_, y) => Math.Abs(y) < 3, (_, _) => true, out _, out var ky, out var facing), "kerb");
        Check.That(ky is > 3 and < 7 && Math.Abs(facing + Math.PI / 2) < 0.4, $"beside the road, facing it: {ky} {facing}");
    }

    [Test]
    public static void ProvinceShowsNearestWagonsOnly()
    {
        var sites = Enumerable.Range(0, 8).Select(i => new VanSite($"s{i}", VanOwner.Own, i * 30, 0)).Append(new VanSite("far", VanOwner.Rival, 1000, 0)).ToList();
        var picked = new List<VanSite>();
        SnackVanPlan.Pick(sites, 0, 0, [], picked);
        Check.Equal(SnackVanPlan.Most, picked.Count);
        Check.Equal("s0", picked[0].Spot);
        SnackVanPlan.Pick([sites[^1]], 700, 0, [], picked);
        Check.Equal(0, picked.Count);
        SnackVanPlan.Pick([sites[^1]], 700, 0, [sites[^1]], picked);
        Check.Equal(1, picked.Count);
    }

    [Test]
    public static void ProvinceVillageParksHaveClubsAndPitches()
    {
        var parks = VillageParks.Parse(Own("parks.json"));
        Check.That(parks.All.Count > 100, "clubs");
        var names = RulesSource.Texts().Select(t => t.Key).ToHashSet();
        Check.That(parks.All.All(p => names.Contains(p.NameKey)), "a name for every club");
        var near = new List<VillagePark>();
        parks.Near(parks.All[0].Ground.X, parks.All[0].Ground.Y, 100, near);
        Check.That(near.Count >= 1, "near");
    }

    private static RailRow Row(params (double X, double Z)[] points) =>
        new([.. points.Select(p => new Point(p.X, 0))], [.. points.Select(p => p.Z)]);

    [Test]
    public static void ProvinceViaductFillsADip()
    {
        var row = Row((0, 5), (50, 5), (100, 0.5), (200, 0.7), (300, 5), (350, 5));
        Check.Equal(1, RailValleys.Fill([row], (_, _) => false));
        Check.That(row.Heights.All(z => z >= RailValleys.DeckZ), "one deck");
        var kept = Row((0, 5), (50, 5), (100, 0.5), (200, 0.7), (300, 5), (350, 5));
        Check.Equal(0, RailValleys.Fill([kept], (x, _) => x is > 120 and < 130));
        Check.Equal(0.5, kept.Heights[2]);
        var wide = Row((0, 5), (50, 5), (100, 0), (900, 0), (950, 5));
        Check.Equal(0, RailValleys.Fill([wide], (_, _) => false));
    }

    [Test]
    public static void ProvinceHedgesStopCarsButNotOnTheRoad()
    {
        static Table One(params (string Key, object? Value)[] row)
        {
            var table = new Table(1);
            foreach (var (key, value) in row) table.Columns[key] = [value];
            return table;
        }
        var fence = new Table(2);
        fence.Columns["k"] = ["fence", "hedge"];
        fence.Columns["pts"] = [new Point[] { new(400, 300), new(500, 300) }, new Point[] { new(450, 390), new(450, 410) }];
        var world = new TerrainWorld();
        world.Add(TerrainTile.Build(0, 0, new Dictionary<int, Table>
        {
            [TerrainTile.Furniture] = fence,
            [TerrainTile.Roads] = One(("pts", new Point[] { new(400, 400), new(500, 400) }), ("width", 6.0), ("gid", 1.0)),
        }));
        var found = new Obstacle[8];
        Check.Equal(1, world.Gates(450, 302, 5, found));
        Check.Equal(0, world.Obstacles(450, 302, 5, found));
        Check.Equal(0, world.Gates(450, 400, 3, found));
    }
}

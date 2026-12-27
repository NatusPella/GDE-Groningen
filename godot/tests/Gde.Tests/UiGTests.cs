using System.Text.Json;
using Gde.Ui;
using Gde.World;

namespace Gde.Tests;

/// <summary>The map of the design: the layer column, its words and the route outside the city.</summary>
public static class UiGTests
{
    private sealed class Planner(Func<Point, NavRoute?> find) : IRoutePlanner
    {
        public int Calls;

        public NavRoute? Find(Point from, Point to, TravelMode mode)
        {
            Calls++;
            return find(to);
        }
    }

    [Test]
    public static void TheEightButtonsReachEveryLayerOnce()
    {
        Check.Equal(8, MapGroups.All.Length);
        var layers = MapGroups.All.SelectMany(g => g.Layers).ToList();
        Check.Equal(layers.Count, layers.Distinct().Count());
        foreach (var layer in MapLegend.All) Check.That(layers.Contains(layer.Id), layer.Id);
        Check.Equal(MapLegend.All.Length, layers.Count);
    }

    [Test]
    public static void EveryButtonHasOneShortWord()
    {
        var texts = JsonSerializer.Deserialize<Dictionary<string, string>>(File.ReadAllText(Path.Combine(RulesSource.Godot, "text", "ui_g.nl.json")))!;
        var keys = MapGroups.All.Select(g => $"map.g.{g.Id}").Concat(MapGroups.All.SelectMany(g => g.Switches).Select(s => $"map.s.{s.Key}"));
        foreach (var key in keys) Check.That(texts.TryGetValue(key, out var word) && word.Split(' ').Length <= 2, key);
    }

    [Test]
    public static void OutsideTheCityTheProvinceFindsTheRoute()
    {
        var city = new NavRoute([new Point(0, 0), new Point(1, 0)], 1, 1);
        var far = new NavRoute([new Point(0, 0), new Point(9000, 0)], 9000, 600);
        var local = new Planner(to => to.X < 100 ? city : null);
        var country = new Planner(_ => far);
        var routes = new MapRoutes(local, () => country);
        Check.That(ReferenceEquals(city, routes.Find(default, new Point(1, 0), TravelMode.Car)), "the city answers at once");
        Check.Equal(0, country.Calls);
        var goal = new Point(9000, 0);
        Check.That(routes.Find(default, goal, TravelMode.Car) is null && routes.Searching, "searched on a worker");
        routes.Pending!.Wait();
        Check.That(ReferenceEquals(far, routes.Find(default, goal, TravelMode.Car)), "the answer is picked up");
        Check.That(ReferenceEquals(far, routes.Find(default, goal, TravelMode.Car)) && !routes.Searching, "and stays while it is looked again");
    }

    [Test]
    public static void WithoutAnyRoadThereIsAnHonestNo()
    {
        var routes = new MapRoutes(new Planner(_ => null), () => new Planner(_ => null));
        var goal = new Point(9000, 0);
        routes.Find(default, goal, TravelMode.Foot);
        routes.Pending!.Wait();
        Check.That(routes.Find(default, goal, TravelMode.Foot) is null && !routes.Searching, "no route, not still searching");
    }

    [Test]
    public static void EzingeHasARoute()
    {
        var world = Check.World();
        using var json = JsonDocument.Parse(File.ReadAllBytes(Path.Combine(world, "index-provincie.json")));
        var routes = new MapRoutes(new Router(NavGraph.Load(world)), () => ProvinceRouter.Load(WorldIndex.Open(world)));
        // from the village of Ezinge (RD 223500, 590700 in world metres) to the Grote Markt
        var (from, to) = (Gde.Terrain.FuelStations.ToWorld(53.3108, 6.4433), Gde.Terrain.FuelStations.ToWorld(53.2190, 6.5680));
        var clock = System.Diagnostics.Stopwatch.StartNew();
        NavRoute? route = null;
        for (var i = 0; i < 3 && route is null; i++)
        {
            route = routes.Find(new Point(from.X, from.Y), new Point(to.X, to.Y), TravelMode.Car);
            routes.Pending?.Wait();
        }
        Console.WriteLine($"Ezinge: {route?.LengthM / 1000:0.0} km in {clock.ElapsedMilliseconds} ms");
        Check.That(route is { LengthM: > 8000 and < 40000 }, "a road from Ezinge to the city");
    }
}

using Gde.Core;
using Gde.Environment;
using Gde.Pedestrians;
using Gde.World;

namespace Gde.Tests;

public static class WeatherTests
{
    private static (Simulation Sim, WeatherSystem Weather) Game(ulong seed = 3)
    {
        var sim = new Simulation(seed);
        var clock = new ClockSystem();
        var weather = new WeatherSystem(clock, seed);
        sim.Add(clock);
        sim.Add(weather);
        return (sim, weather);
    }

    private static void Run(Simulation sim, double seconds)
    {
        for (var i = 0; i < seconds / Simulation.TickSeconds; i++) sim.Step();
    }

    [Test]
    public static void PuddlesStayAfterTheRoadHasDried()
    {
        var (sim, weather) = Game();
        weather.Forced = WeatherKind.Onweer;
        Run(sim, 90);
        var soaked = weather.In(Region.Stad);
        Check.That(soaked.Wet > 0.9 && soaked.Pool > 0.7, $"wet {soaked.Wet} pool {soaked.Pool}");
        weather.Forced = WeatherKind.Helder;
        Run(sim, 120);
        var drying = weather.In(Region.Stad);
        Check.That(drying.Wet < 0.5 && drying.Pool > drying.Wet, $"wet {drying.Wet} pool {drying.Pool}");
    }

    [Test]
    public static void ALateJoinerGetsTheSameWeather()
    {
        var (sim, weather) = Game();
        weather.Forced = WeatherKind.Regenbui;
        Run(sim, 40);
        weather.Forced = null;
        var (other, late) = Game(seed: 99);
        Run(other, 1);
        late.Load(System.Text.Json.Nodes.JsonNode.Parse(weather.Save().ToJsonString())!);
        // the guest's clock comes with the same save
        foreach (var region in Enum.GetValues<Region>())
        {
            var a = weather.In(region);
            var b = late.In(region);
            Check.That(Math.Abs(a.Rain - b.Rain) < 0.01 && Math.Abs(a.Wet - b.Wet) < 0.01 && Math.Abs(a.Pool - b.Pool) < 0.01, $"{region}");
        }
    }

    [Test]
    public static void ASummerHasHeatwavesDownpoursAndParchedGrass()
    {
        double heat = 0, parched = 0;
        for (var day = 1; day < 60; day++)
        {
            heat = Math.Max(heat, Summer.Layer(day, 15, Calendar.SunDeclinationDegrees(day)).Heat);
            parched = Math.Max(parched, Summer.Drought(day, 12));
            Check.That(Math.Abs(Summer.Drought(day, 23.999) - Summer.Drought(day + 1, 0)) < 0.01, $"grass jumps at midnight of day {day}");
        }
        Check.That(heat > 0.6 && parched > 0.5, $"heat {heat} parched {parched}");
    }

    [Test]
    public static void PeopleDressForTheWeather()
    {
        var wet = Enumerable.Range(0, 500).Select(i => WeatherDress.At(i, 0.7, 0.9, 0)).ToList();
        Check.That(wet.Any(g => (g & Gear.Raincoat) != 0) && wet.Any(g => (g & Gear.Umbrella) != 0) && wet.Any(g => (g & Gear.Shelters) != 0), "rain");
        Check.That(wet.All(g => (g & Gear.Light) == 0), "beach clothes in the rain");
        var hot = Enumerable.Range(0, 500).Select(i => WeatherDress.At(i, 0, 0, 0.9)).ToList();
        Check.That(hot.Count(g => (g & Gear.Light) != 0) > 300 && hot.All(g => (g & Gear.Raincoat) == 0), "heat");
    }

    [Test]
    public static void RunnersTakeShelterAndTheStreetThinsInAStorm()
    {
        var graph = new NavGraph();
        for (var x = 0; x < 12; x++)
        {
            var a = new NavNode(5000 + x * 40, 5300);
            var b = new NavNode(a.X + 40, a.Y);
            graph.AddEdge(a, b, 40, 8, Access.Foot);
            graph.AddEdge(b, a, 40, 8, Access.Foot);
        }
        var sim = new Simulation(5);
        var env = new PedestrianEnvironment { Rain = 0.8, Wetness = 0.8, Sky = SkyKind.Rain, Shelter = (5240, 5304) };
        var peds = new PedestrianSystem(new WalkNetwork(graph), env, new PedestrianConfig { Density = 8 });
        sim.Add(peds);
        sim.Join(new PlayerId(1), "p");
        sim.Enqueue(new MoveCommand(new PlayerId(1), new WorldPos(5240, 5300), 0));
        Run(sim, 60);
        var views = new PedestrianView[300];
        var count = peds.CopyTo(views, sim.TickCount);
        var runners = views.Take(count).Where(v => (v.Gear & Gear.Shelters) != 0 && Math.Abs(v.X - 5240) < 16).ToList();
        Check.That(runners.Count > 0, $"nobody runs for cover among {count}");
        Check.That(runners.All(v => (v.X - 5240) * (v.X - 5240) + (v.Y - 5304) * (v.Y - 5304) < 4), "not under the shelter");

        var dry = peds.CrowdTarget(5240, 5300, 1);
        env.CrowdFactor = 0.5;
        Check.That(peds.CrowdTarget(5240, 5300, 1) < dry, "the hook does nothing");
    }
}

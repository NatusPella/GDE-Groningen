using Gde.Core;
using Gde.Environment;
using Gde.Linked.Audio;
using Gde.Parking;
using Gde.Moves;
using Gde.Net.Online;
using Gde.Terrain;

namespace Gde.Tests;

public static class RestParityTests
{
    private const double Tick = 1.0 / 30;

    private static (WalkerBody Body, double Impact, double Seconds, double Walked) Fall(double height, bool glide)
    {
        var body = new WalkerBody(new TerrainWorld(), new Stance());
        body.Place(0, 0, 0);
        body.Stance.Drop(height);
        var (impact, seconds) = (0.0, 0.0);
        while (body.Stance.Airborne && seconds < 30)
        {
            impact = Math.Max(impact, body.Step(Tick, new WalkInput(0, 0, false, false, false, true, 0, glide), []));
            seconds += Tick;
        }
        return (body, impact, seconds, body.Y);
    }

    [Test]
    public static void GlidingLandsSoftlyAndGoesForward()
    {
        var fall = Fall(12, false);
        var glide = Fall(12, true);
        Check.That(fall.Impact > 10 && glide.Impact == 0, $"{fall.Impact} {glide.Impact}");
        Check.That(glide.Seconds > 5 && glide.Walked > 30, $"{glide.Seconds} {glide.Walked}");
        // too low to open the cloth
        Check.That(Fall(3, true).Impact > 5, "low fall");
    }

    private static string Data(string name)
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (!File.Exists(Path.Combine(dir.FullName, "Directory.Build.props"))) dir = dir.Parent!;
        return Gde.World.SharedData.File(Path.Combine(dir.FullName, ".."), "data", name);
    }

    [Test]
    public static void SittingHurriesTheClockOnlyAlone()
    {
        static double Hours(int players)
        {
            var sim = new Simulation();
            var clock = new ClockSystem();
            sim.Add(clock);
            for (var i = 1; i <= players; i++) sim.Join(new PlayerId(i), "p" + i);
            var before = clock.Hour;
            for (var i = 0; i < 90; i++)
            {
                sim.Enqueue(new HurryTimeCommand(new PlayerId(1)));
                sim.Step();
            }
            return clock.Hour - before;
        }
        var (alone, together) = (Hours(1), Hours(2));
        Check.That(alone > together * 15 && together > 0, $"{alone} {together}");
    }

    [Test]
    public static void TheNoiseMapKnowsRoadFromSilence()
    {
        var map = NoiseMap.Load(Data("geluid_lden.bin"))!;
        // the middle of the city and far outside the grid
        var city = map.At(0, 0, 12);
        var away = map.At(1_000_000, 0, 12);
        Check.That(city.Road > 0 && city.Quiet < 0.9, $"{city}");
        Check.That(away.Road == 0 && away.Quiet == 1, $"{away}");
    }

    [Test]
    public static void ParkingAlsoHasTheBaysOfOsmAndBgt()
    {
        var own = ParkingMap.Load(Data("parkeren_groningen.json.gz"));
        var all = ParkingMap.Load(Data("parkeren_groningen.json.gz"), Data("parkeren_osm.json.gz"), Data("parkeren_bgt.json.gz"));
        Check.That(all.Count > own.Count && all.Meters.Count == own.Meters.Count, $"{own.Count} {all.Count}");
    }

    [Test]
    public static void ListedWordIsFromTheFixedList()
    {
        Check.Equal((string?)null, ListedBusy.Of(0, 0, 0, 0));
        Check.Equal("verhaal", ListedBusy.Of(2, 0, 1, 0));
        Check.Equal("gemengd", ListedBusy.Of(1, 0, 1, 0));
        Check.Equal("vrij", ListedBusy.Of(0, 0, 0, 3));
        Check.Equal((string?)null, ListedBusy.Known("Grote Markt"));
    }
}

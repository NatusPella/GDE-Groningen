using Gde.Core;
using Gde.Leisure;
using Gde.Terrain;

namespace Gde.Tests;

/// <summary>Outdoor life and how busy a place is (Gde.Simulation/Leisure).</summary>
public static class LeisureTests
{
    private static string Spots() => Path.Combine(AppContext.BaseDirectory, "..", "..", "..", "..", "..", "data-src", "leisure");

    private static Outing Sunny(double hour, double temp = 22, int day = 4) => new(day, hour, 0, 0.1, temp);
    private static Outing Rainy(double hour, int day = 4) => new(day, hour, 0.8, 0.95, 17);

    // a square of spots and ways, far from the real ones: the rules need no world
    private static OutdoorData Made() => OutdoorData.Parse("""
        {"spots":[{"place":"a","type":"beach","x":0,"y":0,"heading":0},{"place":"a","type":"beach","x":0,"y":60,"heading":0},
                  {"place":"b","type":"park","x":2000,"y":0},{"place":"b","type":"park","x":2040,"y":0},{"place":"b","type":"park","x":2000,"y":40}],
         "routes":[{"id":"r","kind":"road","points":[5000,0,6500,0,6500,900]},{"id":"h","kind":"horse","points":[0,5000,700,5000]},
                   {"id":"w","kind":"run","points":[2000,-60,2300,-60]}]}
        """);

    private static OutdoorFrame At(OutdoorLife life, Outing o, double x, double y, double seconds = 1000)
    {
        var frame = new OutdoorFrame();
        life.Sample((_, _) => o, seconds, x, y, frame);
        return frame;
    }

    private static int Total(Func<int, Outing> sky, double x, double y)
    {
        var life = new OutdoorLife(Made());
        var n = 0;
        for (var day = 1; day <= 20; day++)
        {
            var f = At(life, sky(day), x, y, day * 977);
            n += f.People.Count + f.Riders.Count + f.Dogs.Count;
        }
        return n;
    }

    [Test]
    public static void EveryScreenSeesTheSameAlsoALateJoiner()
    {
        OutdoorLife host = new(Made()), late = new(Made());
        foreach (var (x, y) in new[] { (0.0, 0.0), (2000.0, 0.0), (5200.0, 0.0), (200.0, 5000.0) })
        {
            // the host has been looking for a while, the late joiner looks for the first time
            for (var s = 0; s < 50; s++) At(host, Sunny(14, 29), x, y, 500 + s);
            var (a, b) = (At(host, Sunny(14, 29), x, y, 777.5), At(late, Sunny(14, 29), x, y, 777.5));
            Check.That(a.People.SequenceEqual(b.People) && a.Riders.SequenceEqual(b.Riders) && a.Dogs.SequenceEqual(b.Dogs) && a.Props.SequenceEqual(b.Props), $"differ at {x},{y}");
        }
    }

    [Test]
    public static void PlayersFarApartEachGetTheirOwnSurroundings()
    {
        var life = new OutdoorLife(Made());
        var beach = At(life, Sunny(14, 30), 0, 0);
        var park = At(life, Sunny(14, 30), 2000, 0);
        Check.That(beach.People.Count > 6, $"beach {beach.People.Count}");
        Check.That(park.People.Count + park.Dogs.Count > 2, $"park {park.People.Count}");
        Check.That(!beach.People.Select(p => p.Id).Intersect(park.People.Select(p => p.Id)).Any(), "the same person at both");
    }

    [Test]
    public static void AHeatwaveFillsTheBeachAndRainOrNightEmptiesIt()
    {
        int hot = Total(d => Sunny(14, 30, d), 0, 0), cool = Total(d => new Outing(d, 14, 0, 0.7, 18), 0, 0);
        Check.That(hot > cool * 4, $"hot {hot}, cool {cool}");
        Check.That(Total(d => Rainy(14, d), 0, 0) == 0, "on the beach in the rain");
        Check.That(Total(d => Sunny(2, 24, d), 0, 0) == 0, "on the beach at night");
        var f = At(new OutdoorLife(Made()), Sunny(14, 30), 0, 0);
        Check.That(f.People.Any(p => p.Doing == Doing.Swim && p.Wear == Wear.Swim), "nobody swims");
        Check.That(f.Props.Any(p => p.Kind == PropKind.IceCart) && f.People.Any(p => p.Doing == Doing.Vend), "no ice creams");
    }

    [Test]
    public static void RainyNightOnACountryRoadIsAlmostEmpty()
    {
        int day = Total(d => Sunny(15, 23, d), 5300, 0), night = Total(d => Rainy(1, d), 5300, 0);
        Check.That(day > 40 && night == 0, $"day {day}, night {night}");
        var sky = Rainy(1);
        Check.That(Busyness.People(PlaceKind.Countryside, sky) < 0.05, "walkers");
        Check.That(Busyness.Bikes(PlaceKind.Countryside, sky) < 0.05, "bicycles");
        Check.That(Busyness.Cars(PlaceKind.Countryside, sky) < 0.1, "cars");
    }

    [Test]
    public static void PlaceAndTimeMakeADifference()
    {
        Check.That(Busyness.People(PlaceKind.Centre, Sunny(15)) > 1.25, "a sunny day in the centre is busy");
        Check.That(Busyness.People(PlaceKind.Centre, Rainy(15)) < 0.8, "rain thins the centre");
        // game day 4 is a Monday, 1 a Friday (market)
        Check.That(Busyness.People(PlaceKind.Station, Sunny(8)) > Busyness.People(PlaceKind.Station, Sunny(11)) * 1.3, "station rush");
        Check.That(Busyness.People(PlaceKind.Centre, new(1, 11, 0, 0.6, 20)) > Busyness.People(PlaceKind.Centre, new(4, 11, 0, 0.6, 20)), "market day");
        Check.Equal(PlaceKind.Centre, Busyness.PlaceAt(191, 138, null, 2000));
        Check.Equal(PlaceKind.Countryside, Busyness.PlaceAt(20000, 9000, null, 200));
    }

    [Test]
    public static void SamplingDoesNotAllocateOnceWarm()
    {
        var life = new OutdoorLife(Made());
        var frame = new OutdoorFrame();
        var sky = Sunny(14, 30);
        Func<double, double, Outing> at = (_, _) => sky;
        for (var i = 0; i < 2000; i++) life.Sample(at, i * 0.7, i % 2 == 0 ? 0 : 5200, 0, frame);
        var bytes = Check.Allocated(() =>
        {
            for (var i = 0; i < 2000; i++) life.Sample(at, i * 0.7, i % 2 == 0 ? 0 : 5200, 0, frame);
        });
        Check.That(bytes < 1000, $"{bytes} bytes");
    }

    // what a full beach on a hot day costs a screen
    private static void Cost(OutdoorData data)
    {
        var life = new OutdoorLife(data);
        var frame = new OutdoorFrame();
        var sky = Sunny(14, 30);
        Func<double, double, Outing> at = (_, _) => sky;
        for (var i = 0; i < 2000; i++) life.Sample(at, i * 0.7, 150, 3500, frame);
        var watch = System.Diagnostics.Stopwatch.StartNew();
        for (var i = 0; i < 2000; i++) life.Sample(at, i * 0.7, 150, 3500, frame);
        Console.WriteLine($"  outdoor life: {watch.Elapsed.TotalMilliseconds / 2000:0.000} ms per sample, {frame.People.Count} on foot, {frame.Riders.Count} riding, {frame.Props.Count} things");
    }

    [Test]
    public static void TheRealSpotsStillLieOnTheShoreAndOnOpenGround()
    {
        var directory = Check.World();
        var data = OutdoorData.Load(Spots());
        Cost(data);
        foreach (var spot in data.Spots)
        {
            var terrain = TerrainWorld.Open(directory);
            var (i, j) = TerrainWorld.TileOf(spot.X, spot.Y);
            for (var di = -1; di <= 1; di++)
                for (var dj = -1; dj <= 1; dj++)
                    if (terrain.Read(i + di, j + dj) is { } tile) terrain.Add(tile);
            var (ux, uy) = (Math.Cos(spot.Heading), Math.Sin(spot.Heading));
            if (spot.Type == SpotType.Park) Check.That(!terrain.IsWater(spot.X, spot.Y) && !terrain.InBuilding(spot.X, spot.Y), $"park {spot.Place} {spot.X}");
            else
            {
                Check.That(!terrain.IsWater(spot.X - ux * 4, spot.Y - uy * 4), $"towels in the water at {spot.Place} {spot.X}");
                Check.That(terrain.IsWater(spot.X + ux * 8, spot.Y + uy * 8), $"no water at {spot.Place} {spot.X}");
            }
        }
    }

    [Test]
    public static void HostAndGuestSeeTheSameOutdoorLife()
    {
        var table = new GuestActionTests.Table();
        // the Noorderplantsoen
        table.Walk(new WorldPos(-640, -430));
        table.Run(4);
        var host = table.Game;
        var mine = table.Mine;
        Check.Equal(host.Clock.Day, mine.Clock.Day);
        Check.That(Math.Abs(host.Clock.DaySeconds - mine.Clock.DaySeconds) < 2, $"clocks apart: {host.Clock.DaySeconds} {mine.Clock.DaySeconds}");
        var (a, b) = (new OutdoorFrame(), new OutdoorFrame());
        // a whole day of looking, each with its own sky
        var seen = 0;
        for (var hour = 7; hour < 23; hour++)
        {
            host.Clock.StageHour(hour);
            mine.Clock.StageHour(hour);
            var seconds = OutdoorLife.Seconds(host.Clock.Day, host.Clock.DaySeconds);
            host.Outdoor!.Sample(host.SkyAt, seconds, -640, -430, a);
            mine.Outdoor!.Sample(mine.SkyAt, seconds, -640, -430, b);
            Check.That(a.People.Select(p => p.Id).SequenceEqual(b.People.Select(p => p.Id)), $"different people at {hour}: {a.People.Count} {b.People.Count}");
            Check.That(a.Riders.Select(p => p.Id).SequenceEqual(b.Riders.Select(p => p.Id)), "different riders");
            seen += a.People.Count;
        }
        Check.That(seen > 0, "nobody all day");
    }
}

using Gde.Environment;
using Gde.Traffic;
using Gde.Transit;
using Gde.World;

namespace Gde.Tests;

public static class MovementTests
{
    [Test]
    public static void AmbientTrainsRunSmoothlyAndComeRoundWithTheDay()
    {
        var trains = new AmbientLine("Stoptrein Test", [0, 3000, 7000, 12000]);
        Check.That(trains.Count >= 2, "trains");
        for (var i = 0; i < trains.Count; i++)
        {
            var before = trains.At(i, 0);
            for (var t = 1.0; t <= DayClock.DaySeconds; t++)
            {
                var now = trains.At(i, t);
                Check.That(now.Along is >= 0 and <= 12000, "on the line");
                Check.That(Math.Abs(now.Along - before.Along) <= AmbientLine.Cruise + 0.01, $"jump at {t}");
                before = now;
            }
            Check.That(Math.Abs(before.Along - trains.At(i, 0).Along) < 1e-6, "round with the day");
        }
        Check.Equal(0, new AmbientLine("een halte", [100]).Count);
    }

    [Test]
    public static void TideFollowsTheBrowserGame()
    {
        var delfzijl = Tide.Nearest(24000, -12000);
        var lauwersoog = Tide.Nearest(-25000, -20000);
        Check.Equal("delfzijl", delfzijl.Name);
        // values of game/js/getij.js
        Check.That(Math.Abs(Tide.Level(delfzijl, 1, 12) - 0.7633445312040141) < 1e-9, "delfzijl");
        Check.That(Math.Abs(Tide.Level(lauwersoog, 10, 6.5) - 0.020623670476620344) < 1e-9, "lauwersoog");
        double low = 9, high = 0;
        for (var hour = 0.0; hour < 30 * 24; hour += 0.5)
        {
            var lift = Tide.Lift(Tide.Level(delfzijl, 1 + (int)(hour / 24), hour % 24));
            (low, high) = (Math.Min(low, lift), Math.Max(high, lift));
        }
        // never below the baked water, never over the banks
        Check.That(low is >= 0 and < 0.2 && high is > 1.4 and < 2.2, $"{low} {high}");
    }

    [Test]
    public static void PolderTrafficIsSlowAndTheSameEveryTime()
    {
        var rows = new List<NavRow>();
        for (var road = 0; road < 40; road++)
            for (var k = 0; k < 10; k++)
                rows.Add(new NavRow(new(400 + k * 90, 100 + road * 20), new(490 + k * 90, 100 + road * 20), 90, 16, Access.Car, false, false, road, 1, false));
        var roads = PolderRoad.From(rows, 0, 0);
        Check.Equal(40, roads.Count);
        var used = roads.Count(r => r.At(100) is not null);
        Check.That(used is > 5 and < 35, $"{used} roads in use");
        foreach (var road in roads)
        {
            if (road.At(100) is not { } a) continue;
            Check.Equal(a, road.At(100)!.Value);
            var b = road.At(100.1)!.Value;
            Check.That(Math.Abs(a.Speed) <= 15 && Math.Abs(b.X - a.X) < 4, "slow");
        }
    }
}

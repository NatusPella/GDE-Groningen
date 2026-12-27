using Gde.Core;
using Gde.Economy;
using Gde.SideJobs;

namespace Gde.Tests;

public static class SideRulesTests
{
    [Test]
    public static void TheNewFurnitureAndShopGoodsExist()
    {
        Check.Equal(19, HomeSystem.Furniture.Single(f => f.Id == "prikbord").Price);
        Check.Equal(129, HomeSystem.Furniture.Single(f => f.Id == "frituur").Price);
        var catalog = EconomyCatalog.Load(Path.Combine(RulesSource.Godot, "data-src", "economy"));
        Check.Equal(20, catalog.Items["tweedehandsvest"].Price);
        Check.That(catalog.Farm.Machines.Any(m => m.Tasks.Contains("cultivate")) && catalog.Farm.Machines.Any(m => m.Tasks.Contains("spray")), "farm tools");
    }

    [Test]
    public static void TheRaveFollowsTheFourPhases()
    {
        Check.Equal((3, 6), WatchRun.Band(10));
        Check.Equal((7, 9), WatchRun.Band(60));
        Check.Equal((3, 6), WatchRun.Band(80));
    }

    [Test]
    public static void TheTaxiClockNeverDropsBelow35Seconds()
    {
        var fare = new Fare("a", "b", ["c"]);
        Check.Equal(35.0, TaxiRun.RideTime(fare, 0, 8, 5));
        Check.Equal(1000 * 1.45 / 11 + 28, TaxiRun.RideTime(fare, 1000, 0, 1));
    }
}

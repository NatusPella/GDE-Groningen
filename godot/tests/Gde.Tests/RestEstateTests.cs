using Gde.Business;
using Gde.Core;
using Gde.Countryside;
using Gde.Economy;
using Gde.Linked.Business;
using Gde.Vehicles;

namespace Gde.Tests;

public static class RestEstateTests
{
    private static readonly PlayerId One = new(1);

    private static Parcel Meadow()
    {
        return new Parcel([new(0, 0), new(100, 0), new(100, 100), new(0, 100)], ParcelUse.Meadow);
    }

    [Test]
    public static void FencesStopAStepButNotAJumpAndGoWhenBought()
    {
        var parcel = Meadow();
        var stamp = 0;
        var walls = new FieldWalls((_, _, _, into) => { into.Clear(); into.Add(parcel); }, () => 1, (_, _) => 0)
        {
            Bought = _ => stamp > 0,
            Stamp = () => stamp,
        };
        Span<Obstacle> found = stackalloc Obstacle[32];
        var count = walls.Walls(50, 0.8, 2, found);
        Check.That(count > 0, "no fence at the edge");
        Check.That(found[0].Top > 0.5 && found[0].Top < 2, "a fence is low");
        Check.Equal(0, walls.Walls(50, 50, 2, found), "nothing in the middle");
        stamp = 1;
        Check.Equal(0, walls.Walls(50, 0.8, 2, found), "a bought parcel is clean");
    }

    [Test]
    public static void ChoresAndValuesArePerPlayer()
    {
        var sim = new Simulation(seed: 3);
        var data = Path.Combine(RulesSource.Godot, "data-src");
        var economy = EconomyModule.AddTo(sim, EconomyCatalog.Load(Path.Combine(data, "economy")));
        var business = BusinessModule.AddTo(sim, BusinessCatalog.Load(Path.Combine(data, "business")), economy.Wallet, new EconomyLand(economy.Property));
        economy.Property.AddParcel(new ParcelDef("land", "a", 4, "weg", "overig"));
        sim.Join(One, "een");
        sim.Step();
        var plain = economy.Property.ParcelPrice(One, "land");
        economy.Property.PriceScale = _ => 1.1;
        Check.That(economy.Property.ParcelPrice(One, "land") > plain, "a harder level is dearer");
        economy.Property.PriceScale = null;

        Check.Equal(0, EstateChores.Of(economy, business, One, sim.TickCount).Count);
        economy.Property.ImportParcel(One, "land", 5000, false, "a", 4);
        var chores = EstateChores.Of(economy, business, One, sim.TickCount);
        Check.Equal("businessui.chore.fallow", chores.Single().Key);
        var values = EstateChores.Values(economy, business, One, chores.Count);
        Check.Equal(5000L, values.Value);
        Check.Equal(1, values.Attention);
        Check.That(EstateChores.Values(economy, business, new PlayerId(2), 0).Empty, "another player owns nothing");
    }

    private sealed class Tower : IVehicleWorld
    {
        public int Obstacles(double x, double y, double radius, Span<Obstacle> found)
        {
            if (Math.Abs(x - 500) > radius) return 0;
            found[0] = Obstacle.Circle(500, 0, 5, 160);
            return 1;
        }
    }

    [Test]
    public static void TheAirRouteClimbsOverATower()
    {
        var world = new Tower();
        Check.Equal(160 + Gde.Aviation.AirProfile.PlaneMargin, Gde.Aviation.AirProfile.Safe(world, 0, 0, 1000, 0, 0, 1000, true));
        Check.That(Gde.Aviation.AirProfile.Safe(world, 0, 0, 300, 0, 0, 300, false) < 100, "nothing high on the way");
    }
}

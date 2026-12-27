using Gde.Business;
using Gde.Core;
using Gde.Economy;

namespace Gde.Tests;

public static class HoldingsTests
{
    private static readonly PlayerId One = new(1);

    private const string Parcels = """
        {"v":1,"kinds":["w","a","b"],"access":["weg","pad","wegNabij","padNabij","geen"],"places":[["Winsum",0,0,3000]],
         "rows":[["p00000a000000",100,100,400,1,0,90,90],["p00000b000000",5000,5000,100,0,4,0,0]]}
        """;
    private const string Buildings = """{"v":1,"types":["retail","hospital"],"rows":[[11,50,50,100,0,3,0],[12,60,60,500,1,9,0]]}""";

    [Test]
    public static void IndexAnswersByPlaceAndId()
    {
        var holdings = Holdings.Parse(Parcels, Buildings);
        Check.Equal(2, holdings.Parcels.Length);
        Check.Equal(4.0, holdings.Parcels[0].Ha);
        Check.Equal("p00000a000000", holdings.ParcelAt(110, 90)?.Id);
        Check.That(holdings.ParcelAt(900, 900) is null, "a parcel where none lies");
        Check.Equal(1, holdings.ParcelsNear(0, 0, 500, 10).Count);
        Check.Equal(2, holdings.BuildingsNear(0, 0, 500, 10).Count);
        Check.Equal("hospital", holdings.Building(12)?.Type);
        Check.Equal(3000, holdings.PlaceNear(50, 50)?.Homes);
        Check.Equal(0, Holdings.Empty.Parcels.Length);
    }

    [Test]
    public static void WhatMayNotBeBoughtHasAReason()
    {
        foreach (var type in new[] { "hospital", "clinic", "police", "fire_station", "church", "chapel", "train_station", "windmill" })
            Check.That(NotForSale.ByType(type, false) is not null, type + " is for sale");
        Check.Equal(NotForSale.Monument, NotForSale.ByType("retail", true));
        Check.That(NotForSale.ByType("retail", false) is null && NotForSale.ByType("school", false) is null, "too much excluded");
    }

    [Test]
    public static void ExcludedBuildingIsRefusedButStaysOwnedWhenImported()
    {
        var data = Path.Combine(RulesSource.Godot, "data-src");
        var sim = new Simulation(seed: 3);
        var economy = EconomyModule.AddTo(sim, EconomyCatalog.Load(Path.Combine(data, "economy")));
        var business = BusinessModule.AddTo(sim, BusinessCatalog.Load(Path.Combine(data, "business")), economy.Wallet, new EconomyLand(economy.Property));
        business.Premises.Source = id => id is 1 or 2 or 3
            ? new BuildingDef(id, id == 1 ? "hospital" : "retail", 100, 3, "Winsum", 3000, X: id, Y: 0)
            : null;
        business.Premises.Forbidden = (_, b) => b.Id == 2 ? NotForSale.Mission : null;
        sim.Join(One, "one");
        sim.Publish(new SharedReward([One], 10_000_000, Gde.Economy.Texts.Sale));
        sim.Step();
        sim.Step();

        Check.Equal(0L, business.Premises.PriceFor(One, 1));
        Check.Equal(0L, business.Premises.PriceFor(One, 2));
        Check.That(business.Premises.PriceFor(One, 3) > 0, "a shop without a price");
        var refused = new List<TextKey>();
        foreach (var id in new long[] { 1, 2, 3 }) sim.Enqueue(new BuyBuildingCommand(One, id));
        for (var i = 0; i < 2; i++)
        {
            sim.Step();
            refused.AddRange(sim.LastEvents.OfType<Gde.Economy.Refused>().Select(r => r.Why));
        }
        Check.That(refused.Contains(NotForSale.Care) && refused.Contains(NotForSale.Mission), "no reason given");
        Check.Equal(1, business.Premises.Owned(One).Count);

        business.Premises.Import(One, 1, 500, 80);
        Check.Equal(2, business.Premises.Owned(One).Count);
    }

    /// <summary>The built world, when there is one: every parcel and business building.</summary>
    [Test]
    public static void BuiltWorldHoldsAllProperty()
    {
        var world = Path.Combine(RulesSource.Godot, "data", "world");
        if (!File.Exists(Path.Combine(world, "bezit-panden.json"))) return;
        var holdings = Holdings.Load(world);
        Check.Equal(13778, holdings.Parcels.Length);
        Check.Equal(19168, holdings.Buildings.Length);
        Check.That(holdings.Places.Length > 100, "no places");
    }
}

using Gde.Core;
using Gde.Places;

namespace Gde.Tests;

public static class PlacesTests
{
    private static readonly PlaceCatalog Catalog = PlaceCatalog.Load(Path.Combine(RulesSource.Godot, "data-src", "places"));
    private static readonly Dictionary<string, string> Text = RulesSource.Texts().Where(t => t.Key.StartsWith("places.")).ToDictionary(t => t.Key, t => t.Value);

    [Test]
    public static void CatalogCoversTheProvince()
    {
        Check.Equal(10, Catalog.AreasOf(AreaLevel.Municipality).Length, "municipalities");
        Check.That(Catalog.AreasOf(AreaLevel.Town).Length > 180, "towns");
        foreach (var kind in Enum.GetValues<SiteKind>())
            Check.That(Catalog.Sites.Nearest(SiteSet.Of(kind), 0, 0) >= 0, $"no {kind}");
        foreach (var key in Catalog.TextKeys()) Check.That(Text.ContainsKey(key.Id), $"missing text {key.Id}");
    }

    [Test]
    public static void ShopsBelongToTheEconomy()
    {
        var shops = Economy.EconomyCatalog.Load(Path.Combine(RulesSource.Godot, "data-src", "economy")).Shops;
        var far = 0;
        for (var i = 0; i < Catalog.Sites.Count; i++)
        {
            var site = Catalog.Sites[i];
            if (site.Kind != SiteKind.Shop) continue;
            Check.That(shops.ContainsKey(site.Sub), $"unknown shop {site.Sub}");
            if (Math.Abs(site.X) > 15000 || Math.Abs(site.Y) > 15000) far++;
        }
        Check.That(far > 100, $"counters out in the province: {far}");
    }

    [Test]
    public static void FindsTheAreaOfASpot()
    {
        // every point inside an area lies in it, and the city centre is in the city
        foreach (var town in Catalog.AreasOf(AreaLevel.Town)) Check.That(town.Contains(town.X, town.Y), $"centre outside {town.Id}");
        Check.Equal("Groningen", Text[Catalog.AreaAt(AreaLevel.Town, 100, 76)!.Name.Id]);
        Check.That(Catalog.AreaAt(AreaLevel.Town, -100000, -100000) is null, "far away");
        Check.That(Catalog.TownNear(-100000, -100000) is null, "far away");
    }

    [Test]
    public static void NearestAndQueryMatchAPlainScan()
    {
        var random = new DeterministicRandom(7);
        Span<int> into = stackalloc int[512];
        var set = SiteSet.Of(SiteKind.Fuel, SiteKind.Marina);
        for (var n = 0; n < 200; n++)
        {
            double x = random.NextDouble() * 80000 - 40000, y = random.NextDouble() * 70000 - 35000;
            var best = double.PositiveInfinity;
            var inBox = 0;
            for (var i = 0; i < Catalog.Sites.Count; i++)
            {
                var s = Catalog.Sites[i];
                if (!set.Has(s.Kind)) continue;
                best = Math.Min(best, Math.Sqrt((s.X - x) * (s.X - x) + (s.Y - y) * (s.Y - y)));
                if (Math.Abs(s.X - x) <= 3000 && Math.Abs(s.Y - y) <= 3000) inBox++;
            }
            var found = Catalog.Sites[Catalog.Sites.Nearest(set, x, y)];
            Check.That(Math.Abs(Math.Sqrt((found.X - x) * (found.X - x) + (found.Y - y) * (found.Y - y)) - best) < 0.01, "nearest");
            Check.Equal(inBox, Catalog.Sites.Query(x - 3000, y - 3000, x + 3000, y + 3000, set, into), "box");
            Check.Equal(best <= 500, Catalog.Sites.Nearest(set, x, y, 500) >= 0, "reach");
        }
    }

    [Test]
    public static void MarkersFollowZoomAndSwitches()
    {
        Span<int> into = stackalloc int[2048];
        var count = Markers.Query(Catalog.Sites, -2000, -2000, 2000, 2000, 1, 0, into);
        for (var i = 0; i < count; i++) Check.That(Markers.MinTier(Catalog.Sites[into[i]]) <= 1, "tier");
        var all = Markers.Query(Catalog.Sites, -500, -500, 500, 500, 4, 0, into);
        var without = Markers.Query(Catalog.Sites, -500, -500, 500, 500, 4, 1u << (int)MarkerCategory.Shops, into);
        Check.That(count > 0 && all > without, $"{count} {all} {without}");
        for (var i = 0; i < without; i++) Check.That(Catalog.Sites[into[i]].Kind != SiteKind.Shop, "switched off");
    }

    [Test]
    public static void ProvinceViewKeepsTheImportantMarkers()
    {
        Span<int> into = stackalloc int[2048];
        var count = Markers.Query(Catalog.Sites, -100000, -100000, 100000, 100000, 1, 0, into);
        var expected = 0;
        for (var i = 0; i < Catalog.Sites.Count; i++)
            if (Markers.Category(Catalog.Sites[i].Kind) is not null && Markers.MinTier(Catalog.Sites[i]) <= 1) expected++;
        Check.Equal(Math.Min(expected, into.Length), count);
    }

    [Test]
    public static void HomesGoToTheProperty()
    {
        var economy = Economy.EconomyModule.AddTo(new Simulation(), Economy.EconomyCatalog.Load(Path.Combine(RulesSource.Godot, "data-src", "economy")));
        foreach (var (area, level) in Catalog.HouseAreas()) economy.Property.AddArea(area, level);
        Check.That(economy.Property.HousePrice(new PlayerId(1), Catalog.Safehouses[0].Area) > 0, "price");
        Check.Equal(Catalog.Safehouses.Count, Catalog.Safehouses.Select(s => s.Id).Distinct().Count(), "unique");
        Check.That(SafehousePlacement.Find(0, 0, (x, _) => x > 100, out var spot, out _) && spot > 100, "placed");
        Check.That(!SafehousePlacement.Find(0, 0, (_, _) => false, out _, out _), "nowhere");
    }

    [Test]
    public static void EachPlayerEntersAreasAlone()
    {
        var sim = new Simulation();
        var places = new PlacesSystem(Catalog);
        sim.Add(places);
        var (first, second) = (new PlayerId(1), new PlayerId(2));
        sim.Join(first, "a").Position = new WorldPos(100, 76);
        sim.Step();
        sim.Step();
        Check.Equal("Groningen", Text[places.Current(first, AreaLevel.Town)!.Name.Id]);

        var far = Catalog.AreasOf(AreaLevel.Town).ToArray().First(a => a.X > 20000);
        sim.Join(second, "b").Position = new WorldPos(far.X, far.Y);
        sim.Step();
        Check.Equal(far, places.Current(second, AreaLevel.Town));
        Check.Equal("Groningen", Text[places.Current(first, AreaLevel.Town)!.Name.Id]);

        for (var i = 0; i < 40; i++) sim.Step();
        Check.Equal(0L, Check.Allocated(() => { for (var i = 0; i < 100; i++) sim.Step(); }), "allocations");
        sim.Leave(second);
        sim.Step();
        sim.Step();
        Check.That(places.Current(second, AreaLevel.Town) is null, "gone");
    }
}

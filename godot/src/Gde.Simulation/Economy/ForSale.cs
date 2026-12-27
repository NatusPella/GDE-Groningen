using Gde.Core;
using Gde.Places;

namespace Gde.Economy;

public enum SaleKind { Land, House, Building }

public enum SaleSort { Payback, Price, Distance }

/// <summary>One thing that is for sale. PerDay is the rent it can bring, 0 when unknown.</summary>
public sealed record SaleItem(SaleKind Kind, string Id, TextKey? Name, TextKey? Place, double X, double Y, long Price, long PerDay, double Ha, double Distance)
{
    /// <summary>Days until the price is earned back.</summary>
    public long Payback => PerDay > 0 ? (long)Math.Ceiling(Price / (double)PerDay) : long.MaxValue;
}

/// <summary>What is for sale for one player (game/js/bezitkoop.js): land, houses and the building at hand.</summary>
public static class ForSale
{
    public static List<SaleItem> Of(PlayerId player, PropertySystem property, PlaceCatalog places, double leaseRate, double x, double y,
        SaleItem? building = null)
    {
        var items = new List<SaleItem>();
        foreach (var p in places.Parcels)
        {
            if (property.OwnsParcel(player, p.Id)) continue;
            var price = property.ParcelPrice(player, p.Id);
            if (price > 0) items.Add(new SaleItem(SaleKind.Land, p.Id, p.Name, p.Place, p.X, p.Y, price,
                EconomyMath.Round5(price * leaseRate), p.Ha, Math.Sqrt((p.X - x) * (p.X - x) + (p.Y - y) * (p.Y - y))));
        }
        foreach (var s in places.Safehouses)
        {
            if (property.OwnsHouse(player, s.Area)) continue;
            var price = property.HousePrice(player, s.Area);
            if (price > 0) items.Add(new SaleItem(SaleKind.House, s.Area, s.Name, places.Area(s.Area)?.Name, s.X, s.Y, price, 0, 0,
                Math.Sqrt((s.X - x) * (s.X - x) + (s.Y - y) * (s.Y - y))));
        }
        if (building is not null) items.Add(building);
        return items;
    }

    public static List<SaleItem> Arrange(IEnumerable<SaleItem> items, SaleKind? kind, SaleSort sort)
    {
        var list = items.Where(i => kind is null || i.Kind == kind).ToList();
        list.Sort((a, b) => sort switch
        {
            SaleSort.Payback when a.Payback != b.Payback => a.Payback.CompareTo(b.Payback),
            SaleSort.Distance => a.Distance.CompareTo(b.Distance),
            _ => a.Price.CompareTo(b.Price),
        });
        return list;
    }
}

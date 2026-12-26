namespace Gde.Wardrobe;

public readonly record struct Sale(string Profile, double Discount);

/// <summary>What a clothing shop sells on a day. The same for everyone: derived from the shop's key and the calendar day.</summary>
public sealed class ClothingShop(WardrobeCatalog catalog)
{
    /// <summary>One or two departments per shop; in a district with a style that one comes first.</summary>
    public string[] Profiles(string shopKey, string? district = null)
    {
        var ids = catalog.Data.Profiles;
        var r = new JsRandom("afdeling|" + shopKey);
        var a = ids[r.Below(ids.Length)];
        var rest = ids.Where(x => x != a).ToArray();
        var b = rest[r.Below(rest.Length)];
        string[] basis = r.Next() < 0.55 ? [a, b] : [a];
        if (district is null || !catalog.Places.DistrictProfiles.TryGetValue(district, out var style)) return basis;
        return basis.Length < 2 ? [style] : [style, basis[0] == style ? basis[1] : basis[0]];
    }

    public Sale? SaleOn(int day)
    {
        if (((day % 7) + 7) % 7 != 5) return null;
        var r = new JsRandom("uitverkoop|" + (int)Math.Floor(day / 7.0));
        return new Sale(catalog.Data.Profiles[r.Below(catalog.Data.Profiles.Length)], catalog.Data.SaleDiscount);
    }

    public List<string> Stock(string shopKey, int day, string? district = null)
    {
        var profiles = Profiles(shopKey, district);
        var r = new JsRandom($"aanbod|{shopKey}|{day}");
        var pool = catalog.Data.Items.Where(i => !i.Npc && i.Profiles.Any(profiles.Contains)).ToList();
        var common = pool.Where(i => i.Rarity == "gewoon").ToList();
        var special = pool.Where(i => i.Rarity != "gewoon").ToList();
        var items = new HashSet<ClothingItem>(ReferenceEqualityComparer.Instance);
        var want = Math.Min(catalog.Data.ShopStock, pool.Count);
        for (var guard = 0; items.Count < want && guard < 400; guard++)
        {
            var list = special.Count > 0 && r.Next() < catalog.Data.ShopRareChance ? special : common;
            if (list.Count == 0) break;
            items.Add(list[r.Below(list.Count)]);
        }
        foreach (var slot in catalog.Data.Slots)
        {
            var list = pool.Where(i => i.Slot == slot).ToList();
            if (list.Count > 0 && !items.Any(i => i.Slot == slot) && r.Next() < 0.8) items.Add(list[r.Below(list.Count)]);
        }
        // every kind lies there in all its colours; reward pieces are never sold
        return items.SelectMany(i => i.Colors.Select(c => (Slot: Array.IndexOf(catalog.Data.Slots, i.Slot), Piece: $"{i.Id}.{c}")))
            .Where(x => !catalog.RewardPieces.Contains(x.Piece))
            .OrderBy(x => x.Slot).ThenBy(x => catalog.Rank(x.Piece))
            .Select(x => x.Piece).ToList();
    }

    public long Price(string piece, string shopKey, int day, string? district = null)
    {
        if (!catalog.TryPiece(piece, out var p)) return 0;
        var inSale = SaleOn(day) is { } sale && p.Item.Profiles.Contains(sale.Profile) && Profiles(shopKey, district).Contains(sale.Profile);
        return Math.Max(1, (long)Math.Floor(p.Item.Price * (inSale ? 1 - catalog.Data.SaleDiscount : 1) + 0.5));
    }

    /// <summary>A set costs its own price, pro rata for what is still missing.</summary>
    public long SetPrice(ClothingSet set, Func<string, bool> owns)
    {
        var missing = set.Pieces.Count(p => !owns(p));
        if (missing == 0) return 0;
        var full = set.Price ?? (long)Math.Floor(set.Pieces.Sum(catalog.Price) * 0.85 + 0.5);
        return Math.Max(1, (long)Math.Floor(full * ((double)missing / set.Pieces.Length) + 0.5));
    }
}

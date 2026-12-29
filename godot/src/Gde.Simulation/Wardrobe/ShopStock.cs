namespace Gde.Wardrobe;

/// <summary>
/// What a clothing shop sells on a day. Same numbers as the JavaScript game (FNV-1a seed, mulberry32), so every client and
/// every host sees the same stock for the same shop key.
/// </summary>
public static class ShopStock
{
    internal static uint Hash(string text)
    {
        var h = 2166136261u;
        foreach (var c in text) h = unchecked((h ^ c) * 16777619u);
        h ^= h >> 15;
        h = unchecked(h * 2246822507u);
        h ^= h >> 13;
        h = unchecked(h * 3266489909u);
        return h ^ (h >> 16);
    }

    internal static Func<double> Mulberry(uint seed)
    {
        var a = seed;
        return () => unchecked(Next(ref a));
    }

    private static double Next(ref uint a)
    {
        unchecked
        {
            a += 0x6d2b79f5;
            var t = a;
            t = (t ^ (t >> 15)) * (t | 1);
            t ^= t + (t ^ (t >> 7)) * (t | 61);
            return (t ^ (t >> 14)) / 4294967296.0;
        }
    }

    private static Func<double> Seeded(string text) => Mulberry(Hash(text));

    private static T Pick<T>(IReadOnlyList<T> list, Func<double> r) => list[(int)(r() * list.Count)];

    /// <summary>One or two departments, fixed per shop; a styled neighbourhood puts its own first.</summary>
    public static IReadOnlyList<string> Profiles(WardrobeCatalog catalog, string shop, string? neighbourhood = null)
    {
        var ids = catalog.Data.Profiles;
        var r = Seeded("afdeling|" + shop);
        var a = Pick(ids, r);
        var b = Pick(ids.Where(x => x != a).ToList(), r);
        List<string> own = r() < 0.55 ? [a, b] : [a];
        if (neighbourhood is null || !catalog.Data.Neighbourhoods.TryGetValue(neighbourhood, out var style)) return own;
        return own.Count < 2 ? [style] : [style, own[0] == style ? own[1] : own[0]];
    }

    /// <summary>Friday one department is cheaper; null on other days.</summary>
    public static string? SaleProfile(WardrobeCatalog catalog, int day) =>
        (day % 7 + 7) % 7 != 5 ? null : Pick(catalog.Data.Profiles, Seeded("uitverkoop|" + (int)Math.Floor(day / 7.0)));

    /// <summary>The pieces on the shelves, by slot. Reward pieces are never sold.</summary>
    public static IReadOnlyList<string> Stock(WardrobeCatalog catalog, string shop, int day, string? neighbourhood = null)
    {
        var profiles = Profiles(catalog, shop, neighbourhood);
        var r = Seeded($"aanbod|{shop}|{day}");
        var pool = catalog.Data.Items.Where(i => !i.Npc && i.Profiles.Any(profiles.Contains)).ToList();
        var common = pool.Where(i => i.Rarity == "gewoon").ToList();
        var special = pool.Where(i => i.Rarity != "gewoon").ToList();
        var chosen = new List<ItemDef>();
        var want = Math.Min(catalog.Rules.ShopStock, pool.Count);
        for (var guard = 0; chosen.Count < want && guard < 400; guard++)
        {
            var list = special.Count > 0 && r() < catalog.Rules.RareChance ? special : common;
            if (list.Count == 0) break;
            var item = Pick(list, r);
            if (!chosen.Contains(item)) chosen.Add(item);
        }
        foreach (var slot in catalog.Data.Slots)
        {
            var inSlot = pool.Where(i => i.Slot == slot).ToList();
            if (inSlot.Count == 0 || chosen.Any(i => i.Slot == slot) || !(r() < 0.8)) continue;
            var item = Pick(inSlot, r);
            if (!chosen.Contains(item)) chosen.Add(item);
        }
        return chosen.SelectMany(i => i.Colors.Select(c => $"{i.Id}.{c}"))
            .Where(p => !catalog.Data.Rewards.Contains(p))
            .OrderBy(p => Array.IndexOf(catalog.Data.Slots, catalog.SlotOf(p))).ThenBy(p => p, StringComparer.Ordinal)
            .ToList();
    }

    /// <summary>How many pieces a shelf shows at least, when the shop has a shelf for that slot at all.</summary>
    public const int PerShelf = 3;

    /// <summary>
    /// What hangs in the shop: the stock of the day, with every shelf it has filled up to <see cref="PerShelf"/> pieces,
    /// so no shelf offers a single hat. The stock itself stays as it was.
    /// </summary>
    public static IReadOnlyList<string> Shelves(WardrobeCatalog catalog, string shop, int day, string? neighbourhood = null)
    {
        var pieces = Stock(catalog, shop, day, neighbourhood).ToList();
        var profiles = Profiles(catalog, shop, neighbourhood);
        var r = Seeded($"rek|{shop}|{day}");
        foreach (var slot in catalog.Data.Slots)
        {
            var here = pieces.Where(p => catalog.SlotOf(p) == slot).Select(p => catalog.Parse(p)!.Value.Item.Id).ToHashSet();
            if (here.Count == 0) continue;
            var rest = catalog.Data.Items.Where(i => !i.Npc && i.Slot == slot && !here.Contains(i.Id) && i.Profiles.Any(profiles.Contains)).ToList();
            while (here.Count < PerShelf && rest.Count > 0)
            {
                var item = Pick(rest, r);
                rest.Remove(item);
                var colours = item.Colors.Select(c => $"{item.Id}.{c}").Where(p => !catalog.Data.Rewards.Contains(p)).ToList();
                if (colours.Count == 0) continue;
                here.Add(item.Id);
                pieces.AddRange(colours);
            }
        }
        return pieces.OrderBy(p => Array.IndexOf(catalog.Data.Slots, catalog.SlotOf(p))).ThenBy(p => p, StringComparer.Ordinal).ToList();
    }

    /// <summary>Price in whole euros, the sale included. 0 for an unknown piece.</summary>
    public static int Price(WardrobeCatalog catalog, string piece, string shop, int day, string? neighbourhood = null)
    {
        if (catalog.Parse(piece) is not { } p) return 0;
        var sale = SaleProfile(catalog, day);
        var discounted = sale is not null && p.Item.Profiles.Contains(sale) && Profiles(catalog, shop, neighbourhood).Contains(sale);
        return Math.Max(1, (int)Math.Floor(p.Item.Price * (discounted ? 1 - catalog.Rules.SaleDiscount : 1) + 0.5));
    }

    /// <summary>A set costs its price in proportion to the pieces still missing.</summary>
    public static int SetPrice(WardrobeCatalog catalog, SetDef set, IReadOnlyCollection<string> owned)
    {
        var missing = set.Pieces.Count(p => !owned.Contains(p));
        if (missing == 0) return 0;
        double price = set.Price ?? Math.Floor(set.Pieces.Sum(p => catalog.Parse(p)?.Item.Price ?? 0) * 0.85 + 0.5);
        return Math.Max(1, (int)Math.Floor(price * missing / set.Pieces.Length + 0.5));
    }
}

using System.Text.Json;
using Gde.Core;

namespace Gde.Province;

public sealed record TownProp(string Kind, double Per);
public sealed record TownShop(string Kind, string Text);
public sealed record TownLines(string[] Ochtend, string[] Middag, string[] Avond);

/// <summary>A town with a character of its own (stadsprofielen.js): where it is, its props, its shop boards, its mood lines.</summary>
public sealed record Town(string Id, double X, double Y, double ShopX, double ShopY, double Reach, TownProp[] Props, TownLines Lines, TownShop[] Shops);

/// <summary>A candidate prop or shop board: a few spots to try; the first on a free kerb wins.</summary>
public sealed record TownItem(string Id, string Kind, TownShop? Shop, bool WantsWater, (double X, double Y)[] Tries);

public sealed class TownProfiles
{
    private const double Thinned = 0.3, ShopShare = 0.35, AnchoredShopShare = 0.1;
    private const int MostPerKind = 14, Tries = 8;
    public const double PropSpacing = 10, ShopSpacing = 25;

    private static readonly string[] NotStreetProps = ["brug", "gracht", "schuit", "kotter", "koets"];

    public IReadOnlyList<Town> All { get; }

    private TownProfiles(IReadOnlyList<Town> towns) => All = towns;

    public static TownProfiles Parse(string json) =>
        new(JsonSerializer.Deserialize<Town[]>(json, new JsonSerializerOptions(JsonSerializerDefaults.Web))!);

    /// <summary>The town a point is in: the nearest centre within its reach.</summary>
    public Town? At(double x, double y)
    {
        Town? best = null;
        var nearest = double.MaxValue;
        foreach (var t in All)
        {
            var d = Math.Sqrt((t.X - x) * (t.X - x) + (t.Y - y) * (t.Y - y));
            if (d <= t.Reach && d < nearest) (best, nearest) = (t, d);
        }
        return best;
    }

    /// <summary>A mood line for the hour, not the same one as before when there is a choice.</summary>
    public static string Mood(Town town, double hour, double roll, string last)
    {
        var h = (hour % 24 + 24) % 24;
        var lines = h < 12 ? town.Lines.Ochtend : h < 18 ? town.Lines.Middag : town.Lines.Avond;
        var pool = lines.Length > 1 ? lines.Where(l => l != last).ToArray() : lines;
        return pool[Math.Min(pool.Length - 1, (int)(roll * pool.Length))];
    }

    public static int CountFor(double per, double reach) =>
        per <= 0 ? 0 : Math.Min(MostPerKind, Math.Max(1, (int)Math.Round(per * Math.PI * (reach / 1000) * (reach / 1000) * Thinned)));

    /// <summary>Where the props and boards of a town could go: the same every run and on every screen.</summary>
    public static List<TownItem> Plan(Town town)
    {
        var random = new DeterministicRandom(Pedestrians.Crowds.Seed(town.Id));
        (double, double) Spot(double cx, double cy, double from, double to, double bias)
        {
            var r = from + (to - from) * Math.Pow(random.NextDouble(), bias);
            var a = random.NextDouble() * Math.PI * 2;
            return (cx + Math.Cos(a) * r, cy + Math.Sin(a) * r);
        }
        var items = new List<TownItem>();
        var n = 0;
        foreach (var prop in town.Props)
        {
            if (NotStreetProps.Contains(prop.Kind)) continue;
            var water = prop.Kind is "bolder" or "container" or "visnet" or "vuurtoren";
            var cattle = prop.Kind == "schaap";   // on the edge of the village, not among the houses
            for (var i = 0; i < CountFor(prop.Per, town.Reach); i++)
            {
                var tries = new (double, double)[water ? Tries * 4 : Tries];
                for (var k = 0; k < tries.Length; k++)
                    tries[k] = cattle ? Spot(town.X, town.Y, town.Reach * 0.65, town.Reach * 0.95, 1) : Spot(town.X, town.Y, 0, town.Reach * 0.9, 0.7);
                items.Add(new TownItem($"{town.Id}-{prop.Kind}-{n++}", prop.Kind, null, water, tries));
            }
        }
        // a measured shopping centre of its own puts the boards in the shopping streets
        var anchored = town.ShopX != town.X || town.ShopY != town.Y;
        var shopReach = town.Reach * (anchored ? AnchoredShopShare : ShopShare);
        for (var i = 0; i < town.Shops.Length; i++)
        {
            var tries = new (double, double)[Tries * 2];
            for (var k = 0; k < tries.Length; k++) tries[k] = Spot(town.ShopX, town.ShopY, 0, shopReach, 1);
            items.Add(new TownItem($"{town.Id}-shop-{i}", "winkel", town.Shops[i], false, tries));
        }
        return items;
    }

    /// <summary>
    /// The kerb nearest a spot, found on the ground itself: the first paving within reach, then a step back to free ground,
    /// facing the road. Heading is atan2(y, x) towards the road.
    /// </summary>
    public static bool Kerb(double x, double y, Func<double, double, bool> road, Func<double, double, bool> free, out double kx, out double ky, out double facing)
    {
        const double reach = 40, step = 1.5, off = 1.6;
        for (var r = 0.0; r <= reach; r += step)
        {
            var around = r == 0 ? 1 : 16;
            for (var i = 0; i < around; i++)
            {
                var a = i * Math.PI * 2 / around;
                double rx = x + Math.Cos(a) * r, ry = y + Math.Sin(a) * r;
                if (!road(rx, ry)) continue;
                // back the way we came, or all round when the spot itself is on the road
                for (var back = 0; back < 8; back++)
                {
                    var b = (r == 0 ? 0 : a + Math.PI) + back * Math.PI / 4;
                    for (var d = off; d <= off + 9; d += step)
                    {
                        double px = rx + Math.Cos(b) * d, py = ry + Math.Sin(b) * d;
                        if (road(px, py) || !free(px, py)) continue;
                        (kx, ky, facing) = (px, py, Math.Atan2(ry - py, rx - px));
                        return true;
                    }
                }
            }
        }
        (kx, ky, facing) = (0, 0, 0);
        return false;
    }
}

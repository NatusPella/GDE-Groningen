using Gde.Countryside;
using Gde.World;

namespace Gde.Gathering;

public enum FireSpotKind : byte { Terrace, Farm }

/// <summary>What one of the people round a fire basket is doing.</summary>
public enum Deed : byte { Stand, Warm, Talk, Drink, Laugh, Crouch, Sit, SitTalk }

/// <summary>One of the people round a fire: where (seen from the basket), on a crate or not, and the seed of their looks.</summary>
public readonly record struct FireGuest(double Angle, double Distance, bool Sits, int Seed);

/// <summary>
/// Where the fire baskets of summer evenings stand and who sits round them. Everything follows from the baked world,
/// the day and the clock, which every player has, so all see the same without a word over the network.
/// </summary>
public static class FirePlan
{
    private const double Together = 7, FarmNear = 70, VillageReach = 200, Apart = 130;

    /// <summary>Lit from the evening into the night, never in real rain.</summary>
    public static bool Lit(double hour, double rain) => (hour >= 19.5 || hour < 1) && rain < 0.3;

    public static long KeyOf(double x, double y) =>
        (long)(Parcel.Hash((ulong)(long)Math.Round(x), (ulong)(long)Math.Round(y)) & long.MaxValue);

    private static double Unit(long key, ulong salt) => (Parcel.Hash((ulong)key, salt) >> 11) * (1.0 / (1UL << 53));

    /// <summary>Not every terrace and farm has one.</summary>
    public static bool Has(long key, FireSpotKind kind) => Unit(key, 1) < (kind == FireSpotKind.Terrace ? 0.55 : 0.4);

    /// <summary>The middles of the terraces: tables and parasols that stand together, two or more.</summary>
    public static List<Point> Terraces(IEnumerable<Point> furniture)
    {
        var left = furniture.OrderBy(p => p.X).ThenBy(p => p.Y).ToList();
        var found = new List<Point>();
        var group = new List<Point>();
        while (left.Count > 0)
        {
            group.Clear();
            group.Add(left[0]);
            left.RemoveAt(0);
            for (var i = 0; i < group.Count; i++)
                for (var k = left.Count - 1; k >= 0; k--)
                {
                    if (Square(group[i], left[k]) > Together * Together) continue;
                    group.Add(left[k]);
                    left.RemoveAt(k);
                }
            if (group.Count < 2) continue;
            var middle = new Point(group.Average(p => p.X), group.Average(p => p.Y));
            if (!found.Any(f => Square(f, middle) < Apart * Apart / 9)) found.Add(middle);
        }
        return found;
    }

    /// <summary>A farm: a few buildings together with open land round them, not a house in a village.</summary>
    public static List<Point> Farms(IReadOnlyList<Point> buildings)
    {
        var found = new List<Point>();
        foreach (var house in buildings.OrderBy(p => p.X).ThenBy(p => p.Y))
        {
            int near = 0, wide = 0;
            foreach (var other in buildings)
            {
                var d = Square(house, other);
                if (d < 1) continue;
                if (d < FarmNear * FarmNear) near++;
                if (d < VillageReach * VillageReach) wide++;
            }
            if (near is < 1 or > 6 || wide > 9) continue;
            if (!found.Any(f => Square(f, house) < Apart * Apart)) found.Add(house);
        }
        return found;
    }

    /// <summary>The places to try round an anchor, nearest first, turned by the key so that they differ.</summary>
    public static IEnumerable<Point> Tries(Point anchor, long key, FireSpotKind kind)
    {
        var turn = Unit(key, 2) * Math.Tau;
        var (from, to) = kind == FireSpotKind.Terrace ? (3.0, 9.0) : (8.0, 20.0);
        for (var r = from; r <= to; r += 2)
            for (var k = 0; k < 12; k++)
            {
                var a = turn + k * Math.Tau / 12;
                yield return new Point(anchor.X + Math.Cos(a) * r, anchor.Y + Math.Sin(a) * r);
            }
    }

    /// <summary>Three to six grown-ups, every evening another lot.</summary>
    public static FireGuest[] Guests(long key, int day)
    {
        var night = (long)(Parcel.Hash((ulong)key, (ulong)day + 100) & long.MaxValue);
        var count = 3 + (int)(Unit(night, 1) * 4);
        var turn = Unit(night, 2) * Math.Tau;
        var guests = new FireGuest[count];
        for (var i = 0; i < count; i++)
        {
            var sits = i % 2 == 0 && Unit(night, (ulong)(20 + i)) < 0.8;
            guests[i] = new FireGuest(turn + (i + (Unit(night, (ulong)(30 + i)) - 0.5) * 0.45) * Math.Tau / count,
                sits ? 1.55 : 1.2 + Unit(night, (ulong)(40 + i)) * 0.45, sits,
                1 + (int)(Parcel.Hash((ulong)night, (ulong)(50 + i)) % 2_000_000_000));
        }
        return guests;
    }

    /// <summary>What guest number <paramref name="index"/> does at this moment; everyone changes at their own pace.</summary>
    public static Deed Doing(in FireGuest guest, long key, int index, double seconds)
    {
        var pace = 6 + Unit(key, (ulong)(60 + index)) * 5;
        var turn = (long)((seconds + index * 2.3) / pace);
        var pick = Unit((long)(Parcel.Hash((ulong)key, (ulong)turn * 8 + (ulong)index) & long.MaxValue), 3);
        if (guest.Sits) return pick < 0.55 ? Deed.SitTalk : Deed.Sit;
        return pick switch { < 0.24 => Deed.Warm, < 0.46 => Deed.Talk, < 0.68 => Deed.Drink, < 0.8 => Deed.Laugh, < 0.88 => Deed.Crouch, _ => Deed.Stand };
    }

    private static double Square(Point a, Point b) => (a.X - b.X) * (a.X - b.X) + (a.Y - b.Y) * (a.Y - b.Y);
}

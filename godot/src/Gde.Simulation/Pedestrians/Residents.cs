using Gde.Core;

namespace Gde.Pedestrians;

public enum PlaceUse { Home, Work, Shop, Food, Park, School, Nightlife }

/// <summary>The fixed places residents choose from; the same on every machine for the same world.</summary>
public sealed record ResidentPlaces(
    IReadOnlyList<WorldPos> Homes, IReadOnlyList<WorldPos> Work, IReadOnlyList<WorldPos> Shops, IReadOnlyList<WorldPos> Food,
    IReadOnlyList<WorldPos> Parks, IReadOnlyList<WorldPos> Schools, IReadOnlyList<WorldPos> Nightlife);

public readonly record struct Block(double From, double To, PlaceUse Use, WorldPos Where);

/// <summary>
/// One resident with a home and a week of their own (residents.js): which block they are in follows from the hour and
/// the weekday alone.
/// </summary>
public sealed class Resident
{
    public const double DayStart = 6;

    public required ResidentDef Def { get; init; }
    public required Archetype Trade { get; init; }
    public required WorldPos Home { get; init; }
    public WorldPos? Work { get; init; }
    public WorldPos? Lunch { get; init; }
    public WorldPos? Shop { get; init; }
    public WorldPos? Evening { get; init; }
    public WorldPos? Night { get; init; }
    public required bool GoesOut { get; init; }
    public required int RestDay { get; init; }
    public required int ErrandDay { get; init; }
    public required double Early { get; init; }
    public required double LunchHour { get; init; }

    private readonly Block[]?[] _days = new Block[]?[7];

    public Block[] Schedule(int weekday) => _days[weekday] ??= Plan(weekday);

    /// <summary>After midnight the night still belongs to the day before.</summary>
    public Block At(double hour, int weekday)
    {
        var h = Rhythm.Normalise(hour);
        if (h < DayStart) (h, weekday) = (h + 24, (weekday + 6) % 7);
        var blocks = Schedule(weekday);
        foreach (var block in blocks)
            if (h >= block.From && h < block.To)
                return block;
        return blocks[^1];
    }

    private Block[] Plan(int weekday)
    {
        var blocks = new List<Block>();
        void Add(double from, double to, PlaceUse use, WorldPos? where)
        {
            if (to > from + 0.01 && where is { } at) blocks.Add(new Block(from, to, use, at));
        }

        var weekend = weekday is 0 or 6;
        var free = weekday == RestDay;
        var pensioner = Trade.Work is null;
        double? start = null, end = null;
        if (Work is not null && !free)
        {
            if (!weekend) (start, end) = (Trade.From, Trade.To);
            else if (weekday == 6) (start, end) = (Trade.SatFrom, Trade.SatTo);
        }
        if (Trade.Id == "horeca" && weekday == 1) start = null; // closed on Mondays
        var night = Trade.Id == "nachtwerker";
        var fridayish = weekday is 4 or 5 or 6;
        var e = Early;
        var home = Home;

        if (night)
        {
            if (start is not null)
            {
                Add(DayStart, 11, PlaceUse.Home, home);
                Add(11, 12.5, PlaceUse.Shop, Shop ?? home);
                Add(12.5, 21 + e * 0.3, PlaceUse.Home, home);
                Add(21 + e * 0.3, 29, PlaceUse.Work, Work);
                Add(29, 30, PlaceUse.Home, home);
            }
            else
            {
                Add(DayStart, 11, PlaceUse.Home, home);
                Add(11, 13, PlaceUse.Shop, Shop ?? home);
                Add(13, 17, PlaceUse.Home, home);
                Add(17, 19.5, PlaceUse.Park, Evening ?? home);
                Add(19.5, 30, PlaceUse.Home, home);
            }
            return Seal(blocks, home);
        }

        var evening = Trade.Park ? PlaceUse.Park : PlaceUse.Food;
        if (start is { } s0 && end is { } s1)
        {
            var s = s0 + e;
            double? lunch = s0 < 12 && s1 > 14 ? Math.Max(s + 2, Math.Min(LunchHour, s1 - 2)) : null;
            Add(DayStart, s - 0.35, PlaceUse.Home, home);
            if (lunch is { } at && Lunch is not null)
            {
                Add(s - 0.35, at, PlaceUse.Work, Work);
                Add(at, at + 0.75, PlaceUse.Food, Lunch);
                Add(at + 0.75, s1, PlaceUse.Work, Work);
            }
            else Add(s - 0.35, s1, PlaceUse.Work, Work);
            var after = s1 + 0.1;
            if (Trade.Work == "horeca") Add(after, 30, PlaceUse.Home, home);
            else if (weekend)
            {
                Add(after, 18.5, PlaceUse.Shop, Shop ?? home);
                Add(18.5, 19.5, PlaceUse.Home, home);
                Add(19.5, 23, PlaceUse.Food, Evening ?? home);
                Add(23, 30, PlaceUse.Home, home);
            }
            else
            {
                var u = after;
                if (weekday == ErrandDay && Shop is not null)
                {
                    Add(u, u + 0.7, PlaceUse.Shop, Shop);
                    u += 0.7;
                }
                Add(u, 19, PlaceUse.Home, home);
                if (fridayish && GoesOut && Night is not null)
                {
                    Add(19, 20.5, PlaceUse.Food, Evening ?? home);
                    Add(20.5, 28.5, PlaceUse.Nightlife, Night);
                    Add(28.5, 30, PlaceUse.Home, home);
                }
                else if ((!Trade.Park && weekday is not (1 or 2) || fridayish && GoesOut) && Evening is not null)
                {
                    Add(19, 21.75, evening, Evening);
                    Add(21.75, 30, PlaceUse.Home, home);
                }
                else Add(19, 30, PlaceUse.Home, home);
            }
            return Seal(blocks, home);
        }

        // a day off
        Add(DayStart, 9.5 + e, PlaceUse.Home, home);
        Add(9.5 + e, 11.2, PlaceUse.Shop, Shop ?? home);
        Add(11.2, 12.5, PlaceUse.Park, Trade.Park && Evening is not null ? Evening : Lunch ?? home);
        Add(12.5, 14, PlaceUse.Food, Lunch ?? Evening ?? home);
        Add(14, 16.5, pensioner ? PlaceUse.Park : PlaceUse.Shop, pensioner ? Evening ?? home : Shop ?? home);
        Add(16.5, 18.5, PlaceUse.Home, home);
        if (fridayish && GoesOut && Night is not null)
        {
            Add(18.5, 20, PlaceUse.Food, Evening ?? home);
            Add(20, 28.5, PlaceUse.Nightlife, Night);
            Add(28.5, 30, PlaceUse.Home, home);
        }
        else if (Evening is not null && (weekend || pensioner || free))
        {
            Add(18.5, 21.5, evening, Evening);
            Add(21.5, 30, PlaceUse.Home, home);
        }
        else Add(18.5, 30, PlaceUse.Home, home);
        return Seal(blocks, home);
    }

    // one day without gaps from 06 to 30
    private static Block[] Seal(List<Block> blocks, WorldPos home)
    {
        var day = new List<Block>(blocks.Count + 1);
        foreach (var block in blocks)
        {
            if (day.Count == 0)
            {
                if (block.From > DayStart) day.Add(new Block(DayStart, block.From, PlaceUse.Home, home));
                day.Add(block with { From = Math.Max(block.From, DayStart) });
                continue;
            }
            var previous = day[^1];
            if (block.From > previous.To) day[^1] = previous = previous with { To = block.From };
            var from = Math.Max(block.From, previous.To);
            if (block.To > from + 0.01) day.Add(block with { From = from });
        }
        if (day.Count == 0) return [new Block(DayStart, 30, PlaceUse.Home, home)];
        day[^1] = day[^1] with { To = 30 };
        return [.. day];
    }

    /// <summary>The roster of a world; empty without homes or places to work.</summary>
    public static Resident[] Roster(LifeContent content, ResidentPlaces places, ulong seed = 1)
    {
        var homes = Sorted(places.Homes.Count > 0 ? places.Homes : [.. places.Shops, .. places.Food]);
        WorldPos[] work = Sorted(places.Work), shops = Sorted(places.Shops), food = Sorted(places.Food), parks = Sorted(places.Parks),
            schools = Sorted(places.Schools), night = Sorted(places.Nightlife);
        WorldPos[] all = [.. work, .. shops];
        if (homes.Length == 0 || all.Length == 0) return [];
        return [.. content.People.Select(def =>
        {
            var trade = content.Archetypes.First(a => a.Id == def.Archetype);
            var r = new DeterministicRandom(seed * 1_000_003 + (ulong)def.Id + 1);
            var near = homes[r.Below(homes.Length)];
            double angle = r.NextDouble() * Math.PI * 2, reach = 6 + r.NextDouble() * 29;
            var home = new WorldPos(near.X + Math.Cos(angle) * reach, near.Y + Math.Sin(angle) * reach);
            var list = trade.Work switch { "school" => schools.Length > 0 ? schools : work, "winkel" => shops, "horeca" => food, _ => work };
            WorldPos? job = trade.Work is null ? null : Near(list, home, 120, 650, r) ?? Near(list, home, 0, 1500, r) ?? (list.Length > 0 ? list[r.Below(list.Length)] : null);
            var around = job ?? home;
            return new Resident
            {
                Def = def, Trade = trade, Home = home, Work = job,
                Lunch = Near(food.Length > 0 ? food : shops, around, 30, 320, r) ?? Near(shops, around, 0, 600, r),
                Shop = Near(shops, home, 20, 500, r) ?? Near(shops, home, 0, 1500, r),
                Evening = trade.Park ? Near(parks, home, 40, 900, r) ?? Near(food, home, 30, 900, r) : Near(food, home, 40, 900, r) ?? Near(parks, home, 40, 900, r),
                Night = Near(night, home, 0, 3000, r),
                GoesOut = r.NextDouble() < trade.GoesOut, RestDay = r.Below(7), Early = (r.NextDouble() - 0.5) * 0.9,
                LunchHour = 12 + r.NextDouble() * 1.2, ErrandDay = r.Below(7),
            };
        })];
    }

    private static WorldPos[] Sorted(IReadOnlyList<WorldPos> list) => [.. list.Distinct().OrderBy(p => p.X).ThenBy(p => p.Y)];

    // one of the three nearest within the range, fixed per resident
    private static WorldPos? Near(WorldPos[] list, WorldPos from, double min, double max, DeterministicRandom random)
    {
        var found = list.Select(p => (D: p.DistanceTo(from), P: p)).Where(c => c.D >= min && c.D <= max).OrderBy(c => c.D).Take(3).ToArray();
        return found.Length == 0 ? null : found[random.Below(found.Length)].P;
    }
}

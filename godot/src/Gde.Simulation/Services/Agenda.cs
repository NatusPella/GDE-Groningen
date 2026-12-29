using Gde.Core;

namespace Gde.Services;

/// <summary>The summer agenda of game/js/evenementen.js and the shared career tasks of evenementtaken.js.</summary>
public static class AgendaRules
{
    public const int LastSummerDay = 40;
    public const double RoutePenaltyMetres = 600;
    public const double TaskBonus = 0.15;

    private static bool InHours(double hour, CityEvent e) => e.Start <= e.End ? hour >= e.Start && hour < e.End : hour >= e.Start || hour < e.End;

    public static bool IsActive(CityEvent e, int day, double hour)
    {
        if (day < e.From || day > e.To || day > LastSummerDay) return false;
        return e.Start <= e.End ? InHours(hour, e) : hour >= e.Start || (hour < e.End && day > e.From);
    }

    /// <summary>Factor on car traffic at a point: 1 free, 0 closed. The edge fades over a quarter of the radius.</summary>
    public static double TrafficFactor(ServiceCatalog catalog, WorldPos where, int day, double hour)
    {
        var factor = 1.0;
        var events = catalog.Events;
        for (var i = 0; i < events.Count; i++)
        {
            var e = events[i];
            if (!IsActive(e, day, hour)) continue;
            var (d, r) = (e.Where.DistanceTo(where), e.Kind.Closure);
            if (d >= r) continue;
            var edge = Math.Min(1, (r - d) / (r * 0.25));
            factor = Math.Min(factor, 1 - edge * (1 - e.Kind.Traffic));
        }
        return factor;
    }

    public static double RoutePenalty(ServiceCatalog catalog, WorldPos where, int day, double hour) =>
        (1 - TrafficFactor(catalog, where, day, hour)) * RoutePenaltyMetres;

    /// <summary>Density of walkers, 0 to 1.</summary>
    public static double CrowdAt(ServiceCatalog catalog, WorldPos where, int day, double hour)
    {
        var best = 0.0;
        var events = catalog.Events;
        for (var i = 0; i < events.Count; i++)
        {
            var e = events[i];
            if (!IsActive(e, day, hour)) continue;
            var (d, r) = (e.Where.DistanceTo(where), e.Kind.Closure * 1.4);
            if (d < r) best = Math.Max(best, e.Kind.Crowd * (1 - d / r));
        }
        return best;
    }

    /// <summary>Walkers the events add around a point, for whoever fills the street.</summary>
    public static int ExtraWalkers(ServiceCatalog catalog, WorldPos where, int day, double hour) =>
        (int)Math.Round(CrowdAt(catalog, where, day, hour) * PeakWalkers, MidpointRounding.AwayFromZero);

    private const int PeakWalkers = 24;

    /// <summary>The loudest event at a point, or null out of reach.</summary>
    public static CityEvent? SoundAt(ServiceCatalog catalog, WorldPos where, int day, double hour, out double gain)
    {
        CityEvent? best = null;
        gain = 0;
        var events = catalog.Events;
        for (var i = 0; i < events.Count; i++)
        {
            var e = events[i];
            if (!IsActive(e, day, hour)) continue;
            var d = e.Where.DistanceTo(where);
            if (d >= e.Kind.Reach) continue;
            var g = Math.Pow(1 - d / e.Kind.Reach, 1.5);
            if (best is null || g > gain) (best, gain) = (e, g);
        }
        return best;
    }

    /// <summary>The running event whose closed area the point is in.</summary>
    public static CityEvent? Here(ServiceCatalog catalog, WorldPos where, int day, double hour)
    {
        var events = catalog.Events;
        for (var i = 0; i < events.Count; i++)
            if (IsActive(events[i], day, hour) && events[i].Where.DistanceTo(where) <= events[i].Kind.Closure) return events[i];
        return null;
    }

    /// <summary>Never a date for the player: now, today, tomorrow or soon.</summary>
    public static TextKey DateLabel(CityEvent e, int day, double hour)
    {
        if (e.From <= day && e.To >= day)
        {
            if (IsActive(e, day, hour)) return Now;
            return e.Start <= e.End && hour >= e.End && e.To > day ? Tomorrow : Today;
        }
        return e.From == day + 1 ? Tomorrow : Soon;
    }

    private static readonly TextKey Now = new("services.date.now"), Today = new("services.date.today"),
        Tomorrow = new("services.date.tomorrow"), Soon = new("services.date.soon");

    public static string TimeLabel(CityEvent e)
    {
        static string T(double h) => $"{(int)Math.Floor(h) % 24:00}:{(int)Math.Round(h % 1 * 60):00}";
        return $"{T(e.Start)} - {(e.End >= 24 ? "24:00" : T(e.End))}";
    }

    /// <summary>For the agenda menu: coming events (running ones included), soonest first.</summary>
    public static IEnumerable<CityEvent> Upcoming(ServiceCatalog catalog, int day, int count = 4) =>
        catalog.Events.Where(e => e.To >= day).OrderBy(e => Math.Max(e.From, day)).ThenBy(e => e.Id, StringComparer.Ordinal).Take(count);

    public static IEnumerable<EventTask> TasksFor(ServiceCatalog catalog, string career, int day) =>
        catalog.Tasks.Where(t => t.On(day) && t.Careers.Contains(career));

    /// <summary>Factor on the pay of a career today; two events on one day do not stack.</summary>
    public static double PayFactor(ServiceCatalog catalog, string career, int day) => TasksFor(catalog, career, day).Any() ? 1 + TaskBonus : 1;
}

public readonly record struct PropSpot(string Prop, double Dx, double Dy, double Angle);

public readonly record struct CrowdSpot(double Dx, double Dy, double Angle, double Hue);

/// <summary>Where the stalls and the public of an event stand: fixed per event, so every player sees the same.</summary>
public static class EventLayout
{
    public const int MaxCrowd = 60;

    public static int CrowdCount(CityEvent e) => (int)Math.Round(e.Kind.Crowd * MaxCrowd, MidpointRounding.AwayFromZero);

    public static PropSpot[] Props(CityEvent e)
    {
        var state = Hash(e.Id);
        var count = e.Kind.Id switch { "kermis" => 14, "markt" => 16, "optocht" or "wielerronde" => 18, "concert" => 9, _ => 10 };
        var spots = new PropSpot[count];
        for (var i = 0; i < count; i++)
        {
            var a = Next(ref state) * Math.PI * 2;
            var d = (0.15 + Next(ref state) * 0.8) * e.Kind.Closure * 0.7;
            spots[i] = new(e.Kind.Props[i % e.Kind.Props.Length], Math.Cos(a) * d, Math.Sin(a) * d, Next(ref state) * Math.PI * 2);
        }
        return spots;
    }

    public static CrowdSpot[] Crowd(CityEvent e)
    {
        var state = Hash(e.Id + "m");
        var spots = new CrowdSpot[MaxCrowd];
        for (var i = 0; i < spots.Length; i++)
        {
            var a = Next(ref state) * Math.PI * 2;
            var d = Math.Sqrt(Next(ref state)) * e.Kind.Closure * 0.8;
            spots[i] = new(Math.Cos(a) * d, Math.Sin(a) * d, Next(ref state) * Math.PI * 2, Next(ref state));
        }
        return spots;
    }

    private static uint Hash(string s)
    {
        var h = 2166136261u;
        foreach (var c in s) h = unchecked((h ^ c) * 16777619u);
        return h;
    }

    private static double Next(ref uint seed)
    {
        unchecked
        {
            seed += 0x6D2B79F5;
            var t = (seed ^ (seed >> 15)) * (1 | seed);
            t = (t + (t ^ (t >> 7)) * (61 | t)) ^ t;
            return (t ^ (t >> 14)) / 4294967296.0;
        }
    }
}

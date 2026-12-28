using Gde.Trucking;

namespace Gde.Incidents;

/// <summary>A thing that passes by: where it is (metres, game frame), how high and which way it looks.</summary>
public readonly record struct Passing(double X, double Y, double Height, double Heading, int Variant);

/// <summary>
/// Passing sights and party groups. Everything follows from the game day and the time of day, so every player sees the
/// same ship and the same group without any traffic over the net, also who joins halfway.
/// </summary>
public static class Ambience
{
    public const int Ships = 3, MaxGroups = 2;

    private static readonly (double X, double Y)[] Eems = Route((53.335, 6.995), (53.385, 6.955), (53.465, 6.890), (53.520, 6.760));
    private static readonly (double X, double Y)[] Street = Route((53.2188, 6.5672), (53.2172, 6.5668), (53.2150, 6.5664));
    private static readonly (double X, double Y)[] Square = Route((53.2190, 6.5660), (53.2196, 6.5690), (53.2184, 6.5700));
    private static readonly (double X, double Y) Hospital = TruckPlaces.ToWorld(53.2217, 6.5760);

    private static (double X, double Y)[] Route(params (double Lat, double Lon)[] points) =>
        [.. points.Select(p => TruckPlaces.ToWorld(p.Lat, p.Lon))];

    private static (double X, double Y, double Heading) Along((double X, double Y)[] route, double share)
    {
        var total = 0.0;
        for (var i = 1; i < route.Length; i++) total += Length(route[i - 1], route[i]);
        var left = Math.Clamp(share, 0, 1) * total;
        for (var i = 1; i < route.Length; i++)
        {
            var (from, to) = (route[i - 1], route[i]);
            var length = Length(from, to);
            if (left <= length || i == route.Length - 1)
            {
                var f = length > 0 ? Math.Min(1, left / length) : 0;
                return (from.X + (to.X - from.X) * f, from.Y + (to.Y - from.Y) * f, Math.Atan2(to.Y - from.Y, to.X - from.X));
            }
            left -= length;
        }
        return (route[0].X, route[0].Y, 0);
    }

    private static double Length((double X, double Y) a, (double X, double Y) b) => Math.Sqrt((b.X - a.X) * (b.X - a.X) + (b.Y - a.Y) * (b.Y - a.Y));

    /// <summary>Seagoing ships on the Eems: <paramref name="seconds"/> is the running time of the day.</summary>
    public static Passing Ship(int index, double seconds)
    {
        const double crossing = 900;
        var t = seconds / crossing + (double)index / Ships;
        var lap = (long)Math.Floor(t);
        // every other ship sails the other way
        var share = t - lap;
        var back = (index + lap) % 2 != 0;
        var (x, y, heading) = Along(Eems, back ? 1 - share : share);
        return new Passing(x, y, 0, back ? heading + Math.PI : heading, (int)((index + lap) % 4));
    }

    /// <summary>The trauma helicopter: now and then in to the roof of the hospital and away again; null while it is out.</summary>
    public static Passing? Helicopter(double seconds)
    {
        const double every = 420, flight = 40, wait = 45, far = 900, up = 45;
        var t = seconds % every;
        var (hx, hy) = Hospital;
        var visit = (int)(seconds / every);
        var angle = visit * 2.399963;
        double share;   // 1 is on the roof
        if (t < flight) share = t / flight;
        else if (t < flight + wait) share = 1;
        else if (t < 2 * flight + wait) share = 1 - (t - flight - wait) / flight;
        else return null;
        var ease = share * share * (3 - 2 * share);
        var away = far * (1 - ease);
        return new Passing(hx + Math.Cos(angle) * away, hy + Math.Sin(angle) * away, 22 + up * (1 - ease),
            t < flight ? angle + Math.PI : angle, 0);
    }

    /// <summary>Friday and Saturday (weekday 4 and 5 of seven, day one is a Monday), from the afternoon.</summary>
    public static int Groups(int day, double hour)
    {
        var weekday = (day - 1) % 7;
        if (weekday is not (4 or 5)) return 0;
        return hour >= 17 && hour < 24 ? MaxGroups : hour >= 13 && hour < 17 ? 1 : 0;
    }

    /// <summary>The bride of a party group (vrijgezellen.js); the guests walk behind. Variant is the theme of the day.</summary>
    public static Passing Group(int index, int day, double seconds)
    {
        var route = index == 0 ? Street : Square;
        var t = seconds / 180 + index * 0.37;
        var share = t % 2;
        var (x, y, heading) = Along(route, share < 1 ? share : 2 - share);
        return new Passing(x, y, 0, share < 1 ? heading : heading + Math.PI, (int)((day + index) % 3));
    }

    /// <summary>Deep in the night a saucer takes a sheep (schaapontvoering.js): the share of the lift, or null.</summary>
    public static double? Abduction(int day, double hour)
    {
        // one night is from noon to noon, so half past eleven and one o'clock are the same night
        var night = hour < 12 ? day - 1 : day;
        if (night < 1 || Gde.Economy.LandEvents.Hash("schaap", night, 3) >= 0.45) return null;
        var from = 23 + Gde.Economy.LandEvents.Hash("schaap", night, 4) * 3;
        var since = (hour < 12 ? hour + 24 : hour) - from;
        return since is >= 0 and < AbductionHours ? since / AbductionHours : null;
    }

    public const double AbductionHours = 0.35;
}

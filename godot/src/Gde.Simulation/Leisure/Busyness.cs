using Gde.CityLife;

namespace Gde.Leisure;

public enum PlaceKind { Centre, Town, Village, Countryside, Station, Park, Beach }

/// <summary>
/// The day, the hour and the sky at one spot: all that outdoor life asks of the weather. This is the hook for the
/// weather: fill it from <c>WeatherSystem.At</c> (or anything richer later) and everything here follows.
/// Rain and Overcast are 0..1, TempC in degrees.
/// </summary>
public readonly record struct Outing(int Day, double Hour, double Rain, double Overcast, double TempC, bool Thunder = false)
{
    public static Outing From(int day, double hour, in Gde.Environment.WeatherSample sky) =>
        new(day, hour, sky.Rain, sky.Overcast, sky.Summer.TempC, sky.Thunder);

    /// <summary>0 is Sunday; after midnight the night still belongs to the evening before.</summary>
    public int Weekday => Gde.Pedestrians.Rhythm.EffectiveWeekday(Hour, Day);
    /// <summary>How much the rain keeps people in, 0..1.</summary>
    public double Wet => Math.Clamp(Rain * 1.6, 0, 1);
    public bool Sunny => Rain < 0.05 && Overcast < 0.45 && TempC >= 19;
    public bool Heat => Rain < 0.05 && TempC >= 27;
}

/// <summary>
/// How much busier or quieter a place is than the plain rhythm of the hour, for people, cars and bicycles. A pure
/// function, so host and guests agree. The hour itself stays with <c>Rhythm</c> and <c>TrafficProfiles</c>; this adds
/// what place, weather, rush, market and weekend do on top.
/// </summary>
public static class Busyness
{
    private const double StationX = 0, StationReach = 220;
    // the middle of the old city, as the pedestrians have it
    private const double CentreX = 191.86, CentreY = 138.11, CentreRadius = 380;
    private static readonly (double X, double Y) Station = Gde.Pedestrians.Vignettes.Spots.Where(s => s.Id == "station").Select(s => (s.X + StationX, s.Y)).First();

    /// <summary>The kind of a spot from where it is, who lives there and how many metres of way lie around it.</summary>
    public static PlaceKind PlaceAt(double x, double y, Neighbourhoods? neighbourhoods, double wayMetres)
    {
        if ((x - Station.X) * (x - Station.X) + (y - Station.Y) * (y - Station.Y) < StationReach * StationReach) return PlaceKind.Station;
        if ((x - CentreX) * (x - CentreX) + (y - CentreY) * (y - CentreY) < CentreRadius * CentreRadius) return PlaceKind.Centre;
        if (neighbourhoods?.At(x, y) is { } mix && mix.Urbanity <= 3) return PlaceKind.Town;
        return wayMetres >= 700 ? PlaceKind.Village : PlaceKind.Countryside;
    }

    // how much of the rain reaches somebody's plans: a station has a roof, a field has none
    private static double Exposure(PlaceKind place) => place switch
    {
        PlaceKind.Station => 0.15,
        PlaceKind.Centre => 0.35,
        PlaceKind.Town => 0.5,
        PlaceKind.Village => 0.65,
        PlaceKind.Countryside => 0.85,
        _ => 0.95,
    };

    private static bool Night(double hour) => hour is >= 23 or < 6;
    private static bool Workday(in Outing o) => o.Weekday is >= 1 and <= 5;
    private static bool Rush(in Outing o) => Workday(o) && o.Hour is >= 7 and < 9.5 or >= 16 and < 18.5;

    public static double People(PlaceKind place, in Outing o)
    {
        var f = 1 - o.Wet * Exposure(place);
        if (o.Thunder && place != PlaceKind.Station) f *= 0.6;
        if (Night(o.Hour))
        {
            if (place == PlaceKind.Countryside) f *= 0.2 * (1 - 0.8 * o.Wet);
            else if (place == PlaceKind.Village) f *= 0.45;
            else if (place == PlaceKind.Centre && o.Weekday is 4 or 5 or 6) f *= 1.2;
            return f;
        }
        if (o.Sunny && o.Hour is >= 10 and < 22)
            f *= place switch { PlaceKind.Centre => 3.5, PlaceKind.Park => 1.4, PlaceKind.Town => 1.15, PlaceKind.Station => 1.05, _ => 1.1 };
        // at midday in a heatwave the streets empty towards the water
        if (o.Heat && o.Hour is >= 12 and < 17 && place is PlaceKind.Centre or PlaceKind.Town or PlaceKind.Village) f *= 0.85;
        if (Rush(o)) f *= place switch { PlaceKind.Station => 1.7, PlaceKind.Town => 1.2, PlaceKind.Centre => 1.1, _ => 1 };
        var market = o.Weekday is 2 or 5 or 6 && o.Hour is >= 9 and < 17;
        if (market && place == PlaceKind.Centre) f *= 1.2;
        if (!Workday(o) && o.Hour is >= 11 and < 19) f *= place switch { PlaceKind.Centre => 1.1, PlaceKind.Countryside => 1.2, PlaceKind.Station => 0.85, _ => 1 };
        return f;
    }

    public static double Cars(PlaceKind place, in Outing o)
    {
        var f = 1.0;
        if (Night(o.Hour)) f *= place switch { PlaceKind.Countryside => 0.3 * (1 - 0.8 * o.Wet), PlaceKind.Village => 0.5, _ => 0.85 };
        else if (Rush(o) && place is PlaceKind.Station or PlaceKind.Town) f *= 1.15;
        return f;
    }

    public static double Bikes(PlaceKind place, in Outing o)
    {
        var f = 1 - o.Wet * Math.Min(0.9, Exposure(place) + 0.15);
        if (Night(o.Hour)) return f * place switch { PlaceKind.Countryside => 0.1, PlaceKind.Village => 0.35, _ => 0.8 };
        if (o.Sunny) f *= place is PlaceKind.Countryside or PlaceKind.Village ? 1.4 : 1.15;
        if (Rush(o)) f *= 1.2;
        return f;
    }
}

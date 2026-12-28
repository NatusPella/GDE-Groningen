namespace Gde.Pedestrians;

public enum VignetteWeather { Dry, Any, Rain }

public enum VignetteDays { Any, Weekend, Workday, Market }

/// <summary>One figure, in metres from the spot; Heading in radians.</summary>
public readonly record struct VignetteRole(double X, double Y, double Heading, Pose Pose);

public sealed record Vignette(string Id, int Spot, double From, double Until, VignetteWeather Weather, VignetteDays Days, double Chance, double Weight, VignetteRole[] Roles);

/// <summary>
/// Small fixed scenes on real places (vignetten.js). Which one is there follows from the day, the hour block
/// and the weather alone, so everyone sees the same scene and finds it again on return.
/// </summary>
public static class Vignettes
{
    public const int MaxFigures = 96;
    public const double ActivateRadius = 78, RemoveRadius = 110;
    private const double BlockHours = 3;

    public static readonly (string Id, double X, double Y)[] Spots =
    [
        Spot("park_grass", 53.22301, 6.55556), Spot("park_pond", 53.22341, 6.55546), Spot("park_path", 53.2268, 6.55858),
        Spot("grote_markt", 53.2185, 6.5672), Spot("vismarkt", 53.2172, 6.5642), Spot("poelestraat", 53.2196, 6.5655),
        Spot("station", 53.21115, 6.5638), Spot("quay", 53.2210, 6.5655), Spot("oosterpoort", 53.21299, 6.57626),
    ];

    public static readonly Vignette[] Catalogue =
    [
        new("picnic_guitar", 0, 12, 21, VignetteWeather.Dry, VignetteDays.Any, 0.7, 3,
            [new(-0.2, 0.9, -1.4, Pose.Music), new(1.2, 1.2, -2.4, Pose.SitGround), new(-1.6, 0.4, -0.2, Pose.Drink), new(-0.4, -1.6, 1.3, Pose.Clap), new(3, 0.6, 3.5, Pose.Gesture)]),
        new("frisbee", 0, 8, 20, VignetteWeather.Dry, VignetteDays.Any, 0.6, 2.5,
            [new(0, 0, 0, Pose.Frisbee), new(-2.4, 1.6, 0.2, Pose.Clap), new(-2.6, -1.2, -0.1, Pose.Talk)]),
        new("pond_feeding", 1, 10, 18.5, VignetteWeather.Dry, VignetteDays.Any, 0.7, 3,
            [new(0, -0.8, 0, Pose.Crouch), new(0.6, 0.9, 0.2, Pose.HandsUp), new(-3, 0.2, 0, Pose.Phone), new(-3.4, 1.4, 0.1, Pose.Drink)]),
        new("path_busker", 2, 11, 20.5, VignetteWeather.Dry, VignetteDays.Any, 0.55, 2,
            [new(0, 0, 0, Pose.Music), new(3.2, -1.2, 2.8, Pose.Clap), new(3.5, 0.9, 3.4, Pose.Photo)]),
        new("terrace", 3, 11, 23.5, VignetteWeather.Dry, VignetteDays.Any, 0.85, 4,
            [new(0, -0.62, 1.57, Pose.Sit), new(0, 0.62, -1.57, Pose.Sit), new(0, 2.58, 1.57, Pose.Sit), new(1.6, 1.5, 3.14, Pose.HandOver)]),
        new("market_stalls", 3, 8.5, 17, VignetteWeather.Dry, VignetteDays.Market, 0.9, 5,
            [new(-0.85, -1.6, 0, Pose.Vend), new(1.4, -1.3, 3.14, Pose.Gesture), new(-0.85, 1.6, 0, Pose.HandOver), new(1.3, 1.8, 3.14, Pose.HandOver)]),
        new("tower_photo", 3, 10, 20.5, VignetteWeather.Any, VignetteDays.Any, 0.55, 1.5,
            [new(0, 0, 0, Pose.Photo), new(1.1, 0.7, -2.5, Pose.HandsUp), new(1.2, -0.6, 2.6, Pose.Gesture)]),
        new("fish_haggle", 4, 9, 17, VignetteWeather.Dry, VignetteDays.Market, 0.9, 4,
            [new(-0.85, 0, 0, Pose.Vend), new(1.4, -0.4, 3.14, Pose.Gesture), new(1.5, 0.9, 3.34, Pose.HandOver)]),
        new("street_group", 5, 20.5, 26, VignetteWeather.Dry, VignetteDays.Any, 0.9, 4,
            [new(1.5, 0, 3.14, Pose.Gesture), new(0.5, 1.4, -1.9, Pose.Drink), new(-1.2, 0.9, -0.6, Pose.Talk), new(-1.2, -0.9, 0.6, Pose.Drink), new(0.5, -1.4, 1.9, Pose.Talk)]),
        new("pub_queue", 5, 21, 26, VignetteWeather.Any, VignetteDays.Weekend, 0.85, 3,
            [new(0, 0, 0, Pose.Phone), new(0.9, 0.1, 0, Pose.Talk), new(1.8, 0, 0, Pose.Gesture), new(2.7, 0.15, 0, Pose.Watch)]),
        new("travellers", 6, 6, 23, VignetteWeather.Dry, VignetteDays.Any, 0.9, 4,
            [new(0, -0.2, 0, Pose.Watch), new(0.1, 0.9, 0.1, Pose.Phone), new(2.1, 0.6, -0.2, Pose.Call)]),
        // somebody who takes a breather on the seat of their rollator while the other talks
        new("rollator_rest", 2, 9.5, 18, VignetteWeather.Dry, VignetteDays.Any, 0.7, 3,
            [new(0, 0, 0, Pose.RestRollator), new(1.3, 0.2, 3.14, Pose.Talk)]),
        new("shelter_from_rain", 6, 6, 24, VignetteWeather.Rain, VignetteDays.Any, 1, 6,
            [new(1.1, 0, 3.14, Pose.Phone), new(0, 1.1, -1.57, Pose.Watch), new(-1.1, 0, 0, Pose.Talk)]),
        new("boat_watchers", 7, 10, 18, VignetteWeather.Dry, VignetteDays.Any, 0.75, 3,
            [new(0, -1.1, 0, Pose.Photo), new(0.1, 0.1, 0.1, Pose.Gesture), new(-0.1, 1.2, -0.1, Pose.Talk)]),
        new("venue_queue", 8, 19, 24, VignetteWeather.Any, VignetteDays.Weekend, 0.85, 3,
            [new(0, 0.1, 0, Pose.Phone), new(0.9, 0, 0, Pose.Talk), new(1.8, 0.2, 0, Pose.Gesture), new(2.7, 0, 0, Pose.Drink)]),
    ];

    private static (string, double, double) Spot(string id, double lat, double lon)
    {
        // RD New approximation (rdnew.js), in the game frame
        double p = 0.36 * (lat - 52.15517440), l = 0.36 * (lon - 5.38720621);
        var x = 155000 + 190094.945 * l - 11832.228 * p * l - 114.221 * p * p * l - 32.391 * l * l * l - 0.705 * p;
        var y = 463000 + 309056.544 * p + 3638.893 * l * l + 73.077 * p * p - 157.984 * p * l * l + 59.788 * p * p * p;
        return (id, x - 233670, -(y - 582075));
    }

    private static double Roll(int day, int spot, int block, int salt)
    {
        var x = unchecked((ulong)(day * 73856093 ^ spot * 19349663 ^ block * 83492791 ^ salt * 49979687));
        x = unchecked((x + 0x9E3779B97F4A7C15) * 0xBF58476D1CE4E5B9);
        x = unchecked((x ^ (x >> 27)) * 0x94D049BB133111EB);
        return ((x ^ (x >> 31)) >> 11) * (1.0 / (1UL << 53));
    }

    private static bool Fits(Vignette v, int day, double hour, bool wet)
    {
        var inHours = v.Until <= 24 ? hour >= v.From && hour < v.Until : hour >= v.From || hour < v.Until - 24;
        if (!inHours || v.Weather == VignetteWeather.Dry && wet || v.Weather == VignetteWeather.Rain && !wet) return false;
        var weekday = Rhythm.EffectiveWeekday(hour, day);
        return v.Days switch
        {
            VignetteDays.Weekend => weekday is 0 or 5 or 6,
            VignetteDays.Workday => weekday is >= 1 and <= 5,
            VignetteDays.Market => weekday is 2 or 5 or 6,
            _ => true,
        };
    }

    /// <summary>Index into the catalogue of the scene on a spot, or -1.</summary>
    public static int At(int spot, int day, double hour, double wetness)
    {
        var h = Rhythm.Normalise(hour);
        var wet = wetness > 0.3;
        var block = (int)(h / BlockHours);
        var total = 0.0;
        for (var i = 0; i < Catalogue.Length; i++)
            if (Catalogue[i].Spot == spot && Fits(Catalogue[i], day, h, wet))
                total += Catalogue[i].Weight;
        var left = Roll(day, spot, block, 1) * total;
        for (var i = 0; i < Catalogue.Length; i++)
        {
            if (Catalogue[i].Spot != spot || !Fits(Catalogue[i], day, h, wet)) continue;
            left -= Catalogue[i].Weight;
            if (left < 0) return Roll(day, spot, block, 2) < Catalogue[i].Chance ? i : -1;
        }
        return -1;
    }
}

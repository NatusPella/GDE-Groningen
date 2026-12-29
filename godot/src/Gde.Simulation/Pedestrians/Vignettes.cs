namespace Gde.Pedestrians;

public enum VignetteWeather { Dry, Any, Rain }

public enum VignetteDays { Any, Weekend, Workday, Market }

/// <summary>One figure, in metres from the spot; Heading in radians.</summary>
public readonly record struct VignetteRole(double X, double Y, double Heading, Pose Pose);

/// <summary>A thing that belongs to a scene, in metres from the spot; Angle is the way its front looks, in radians.</summary>
public readonly record struct VignetteProp(string Kind, double X, double Y, double Angle = 0);

public sealed record Vignette(string Id, int Spot, double From, double Until, VignetteWeather Weather, VignetteDays Days, double Chance, double Weight, VignetteRole[] Roles)
{
    public VignetteProp[] Props { get; init; } = [];
    /// <summary>Somebody plays here: the screen lets it be heard.</summary>
    public bool Music { get; init; }
    /// <summary>A bird dives for the bread in front of the first figure.</summary>
    public bool Bird { get; init; }
}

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
        // the bustle of the station, the two markets and the Poelestraat
        Spot("station_bustle", 53.21115, 6.5638), Spot("grote_markt_bustle", 53.2185, 6.5672),
        Spot("vismarkt_bustle", 53.2172, 6.5642), Spot("poelestraat_bustle", 53.2196, 6.5655),
    ];

    public static readonly Vignette[] Catalogue =
    [
        new("picnic_guitar", 0, 12, 21, VignetteWeather.Dry, VignetteDays.Any, 0.7, 3,
            [new(-0.2, 0.9, -1.4, Pose.Music), new(1.2, 1.2, -2.4, Pose.SitGround), new(-1.6, 0.4, -0.2, Pose.Drink), new(-0.4, -1.6, 1.3, Pose.Clap), new(3, 0.6, 3.5, Pose.Gesture)]) { Props = [new("picknickkleed", 0, 0), new("wegwerpbarbecue", 3.4, 1.2, 0.6)], Music = true },
        new("frisbee", 0, 8, 20, VignetteWeather.Dry, VignetteDays.Any, 0.6, 2.5,
            [new(0, 0, 0, Pose.Frisbee), new(-2.4, 1.6, 0.2, Pose.Clap), new(-2.6, -1.2, -0.1, Pose.Talk)]),
        new("pond_feeding", 1, 10, 18.5, VignetteWeather.Dry, VignetteDays.Any, 0.7, 3,
            [new(0, -0.8, 0, Pose.Crouch), new(0.6, 0.9, 0.2, Pose.HandsUp), new(-3, 0.2, 0, Pose.Phone), new(-3.4, 1.4, 0.1, Pose.Drink)]) { Bird = true },
        new("path_busker", 2, 11, 20.5, VignetteWeather.Dry, VignetteDays.Any, 0.55, 2,
            [new(0, 0, 0, Pose.Music), new(3.2, -1.2, 2.8, Pose.Clap), new(3.5, 0.9, 3.4, Pose.Photo)]) { Props = [new("gitaarkoffer", 0.9, 0, 1.57)], Music = true },
        new("terrace", 3, 11, 23.5, VignetteWeather.Dry, VignetteDays.Any, 0.85, 4,
            [new(0, -0.62, 1.57, Pose.Sit), new(0, 0.62, -1.57, Pose.Sit), new(0, 2.58, 1.57, Pose.Sit), new(1.6, 1.5, 3.14, Pose.HandOver)]) { Props = [new("terrastafel", 0, 0), new("terrastafel", 0, 3.2)] },
        new("market_stalls", 3, 8.5, 17, VignetteWeather.Dry, VignetteDays.Market, 0.9, 5,
            [new(-0.85, -1.6, 0, Pose.Vend), new(1.4, -1.3, 3.14, Pose.Gesture), new(-0.85, 1.6, 0, Pose.HandOver), new(1.3, 1.8, 3.14, Pose.HandOver)]) { Props = [new("marktkraam", 0, -1.6), new("marktkraam", 0, 1.6)] },
        new("tower_photo", 3, 10, 20.5, VignetteWeather.Any, VignetteDays.Any, 0.55, 1.5,
            [new(0, 0, 0, Pose.Photo), new(1.1, 0.7, -2.5, Pose.HandsUp), new(1.2, -0.6, 2.6, Pose.Gesture)]),
        new("fish_haggle", 4, 9, 17, VignetteWeather.Dry, VignetteDays.Market, 0.9, 4,
            [new(-0.85, 0, 0, Pose.Vend), new(1.4, -0.4, 3.14, Pose.Gesture), new(1.5, 0.9, 3.34, Pose.HandOver)]) { Props = [new("marktkraam", 0, 0)] },
        new("street_group", 5, 20.5, 26, VignetteWeather.Dry, VignetteDays.Any, 0.9, 4,
            [new(1.5, 0, 3.14, Pose.Gesture), new(0.5, 1.4, -1.9, Pose.Drink), new(-1.2, 0.9, -0.6, Pose.Talk), new(-1.2, -0.9, 0.6, Pose.Drink), new(0.5, -1.4, 1.9, Pose.Talk)]),
        new("pub_queue", 5, 21, 26, VignetteWeather.Any, VignetteDays.Weekend, 0.85, 3,
            [new(0, 0, 0, Pose.Phone), new(0.9, 0.1, 0, Pose.Talk), new(1.8, 0, 0, Pose.Gesture), new(2.7, 0.15, 0, Pose.Watch)]),
        new("travellers", 6, 6, 23, VignetteWeather.Dry, VignetteDays.Any, 0.9, 4,
            [new(0, -0.2, 0, Pose.Watch), new(0.1, 0.9, 0.1, Pose.Phone), new(2.1, 0.6, -0.2, Pose.Call)]) { Props = [new("koffer", 0.3, -0.5, 0.2), new("koffer", 0.4, 1.2, 0.6), new("koffer", 2.4, 0.2)] },
        // somebody who takes a breather on the seat of their rollator while the other talks
        new("rollator_rest", 2, 9.5, 18, VignetteWeather.Dry, VignetteDays.Any, 0.7, 3,
            [new(0, 0, 0, Pose.RestRollator), new(1.3, 0.2, 3.14, Pose.Talk)]),
        new("shelter_from_rain", 6, 6, 24, VignetteWeather.Rain, VignetteDays.Any, 1, 6,
            [new(1.1, 0, 3.14, Pose.Phone), new(0, 1.1, -1.57, Pose.Watch), new(-1.1, 0, 0, Pose.Talk)]) { Props = [new("koffer", 0.5, 0.2, 0.3)] },
        new("boat_watchers", 7, 10, 18, VignetteWeather.Dry, VignetteDays.Any, 0.75, 3,
            [new(0, -1.1, 0, Pose.Photo), new(0.1, 0.1, 0.1, Pose.Gesture), new(-0.1, 1.2, -0.1, Pose.Talk)]),
        new("venue_queue", 8, 19, 24, VignetteWeather.Any, VignetteDays.Weekend, 0.85, 3,
            [new(0, 0.1, 0, Pose.Phone), new(0.9, 0, 0, Pose.Talk), new(1.8, 0.2, 0, Pose.Gesture), new(2.7, 0, 0, Pose.Drink)]) { Props = [new("paaltje", -0.8, 0), new("paaltje", 3.4, 0)] },
        // the park
        new("reading_blanket", 0, 11, 19, VignetteWeather.Dry, VignetteDays.Any, 0.65, 2,
            [new(0.2, 0.2, 0.7, Pose.ReadProne), new(-1.3, 1.0, -0.66, Pose.Drink), new(5.5, -3, 2.74, Pose.None)]) { Props = [new("picknickkleed", 0, 0, 0.4)] },
        new("barbecue_friends", 0, 15.5, 22, VignetteWeather.Dry, VignetteDays.Any, 0.55, 2,
            [new(1.47, 0.62, -2.74, Pose.Gesture), new(0.06, 1.6, -1.53, Pose.Drink), new(-1.45, 0.68, -0.44, Pose.Eat), new(-1.0, -1.25, 0.9, Pose.Talk), new(0.75, -1.41, 2.06, Pose.Drink)]) { Props = [new("wegwerpbarbecue", 0, 0)] },
        new("pond_couple", 1, 16, 22, VignetteWeather.Dry, VignetteDays.Any, 0.5, 1.5,
            [new(0, -0.35, 0, Pose.Sit), new(0, 0.35, 0, Pose.Sit)]) { Props = [new("bank", 0, 0)] },
        new("path_bench", 2, 9, 20, VignetteWeather.Dry, VignetteDays.Any, 0.55, 2,
            [new(0, -0.4, 0, Pose.Sit), new(0, 0.4, 0.15, Pose.Sit), new(2.2, 1.5, 2.54, Pose.Call)]) { Props = [new("bank", 0, 0)] },
        // the two market squares
        new("croquette_break", 3, 11.5, 14, VignetteWeather.Dry, VignetteDays.Workday, 0.8, 3,
            [new(1.4, -0.5, 2.84, Pose.Eat), new(1.5, 0.6, -2.84, Pose.Eat), new(2.5, 0, 3.14, Pose.Gesture)]) { Props = [new("bank", 0, 0)] },
        new("square_busker", 3, 10, 21, VignetteWeather.Dry, VignetteDays.Any, 0.5, 2,
            [new(0, 0, 0, Pose.Music), new(3.0, -1.6, 2.64, Pose.Clap), new(3.4, 0.2, 3.14, Pose.Photo), new(3.0, 1.9, -2.64, Pose.Talk), new(4.4, -0.6, 3.14, Pose.HandsUp)])
            { Props = [new("gitaarkoffer", 0.9, 0, 1.57)], Music = true },
        new("stall_snack", 4, 11, 17.5, VignetteWeather.Dry, VignetteDays.Any, 0.6, 2,
            [new(-0.85, 0, 0, Pose.Vend), new(1.5, -0.7, 2.94, Pose.Eat), new(1.6, 0.3, -3.04, Pose.Eat), new(2.6, 0.8, -2.64, Pose.Drink)]) { Props = [new("marktkraam", 0, 0)] },
        // the Poelestraat
        new("bike_pair", 5, 19, 26, VignetteWeather.Dry, VignetteDays.Any, 0.55, 2,
            [new(0.1, -0.1, -0.8, Pose.Talk), new(-0.7, 0.5, -2.4, Pose.Drink)]) { Props = [new("fiets", 0, 0)] },
        new("street_singer", 5, 19, 24.5, VignetteWeather.Dry, VignetteDays.Any, 0.5, 2,
            [new(0, 0, 0, Pose.Music), new(0.2, 1.1, -0.2, Pose.Sing), new(3.2, 0, 3.14, Pose.Clap), new(3.6, 1.4, -2.74, Pose.HandsUp)])
            { Props = [new("gitaarkoffer", 1.0, 0.1, 1.57)], Music = true },
        // the station and the quay
        new("bike_crates", 6, 7, 19.5, VignetteWeather.Dry, VignetteDays.Any, 0.65, 2.5,
            [new(0.9, -1.3, 3.14, Pose.Crouch), new(0.8, 1.5, 3.14, Pose.Talk), new(2.6, 0, 3.14, Pose.Gesture)])
            { Props = [new("fiets", 0, -1, 1.57), new("fietskrat", 1.4, -1.3), new("fiets", 0, 1, 1.57), new("fietskrat", 1.3, 1.5, 0.3)] },
        new("quay_picnic", 7, 12, 20, VignetteWeather.Dry, VignetteDays.Any, 0.5, 2,
            [new(0, -0.5, 0, Pose.Sit), new(0, 0.5, 0, Pose.Eat), new(-3.5, 0, 0.2, Pose.Drink)]),
    ];

    /// <summary>The Oosterpoort spot, where the band plays.</summary>
    public const int ConcertSpot = 8;
    /// <summary>The number of the concert, one past the catalogue.</summary>
    public static int ConcertIndex => Catalogue.Length;
    public const int Band = 4, Audience = 44;

    /// <summary>Fridays and Saturdays from half past eight, and now and then another evening.</summary>
    public static bool Concert(int day, double hour)
    {
        var h = Rhythm.Normalise(hour);
        return h >= 20.5 && (Rhythm.EffectiveWeekday(h, day) is 5 or 6 || Roll(day, ConcertSpot, 0, 3) < 0.15);
    }

    /// <summary>The scene with this number on a game day.</summary>
    public static Vignette Scene(int index, int day) => index >= BustleBase ? BustleScene(index - BustleBase, day)
        : index < Catalogue.Length ? Catalogue[index] : ConcertScene(day);

    /// <summary>The first of the spots that only hold the extra people of a busy place (the drukte of vignetten.js).</summary>
    public const int FirstBustle = 9;
    public const int MostBustle = 8;
    private const int BustleBase = 100_000;
    private static readonly double[] Busy = [1, 1, 0.8, 0.9];

    /// <summary>How many extra people stand about on a busy spot: rush hours, lunch and evenings, fewer in the wet.</summary>
    public static int Bustle(int spot, double hour, double wetness)
    {
        var h = Rhythm.Normalise(hour);
        var factor = h < 7 || h >= 24 ? 0 : h < 9.5 ? 0.9 : h is >= 11.5 and < 14 ? 0.8 : h is >= 16 and < 18.5 ? 0.95 : h is >= 18.5 and < 23 ? 0.7 : 0.35;
        return (int)Math.Round(MostBustle * Busy[spot - FirstBustle] * factor * (wetness > 0.25 ? 0.5 : 1));
    }

    /// <summary>The number of the bustle of a spot now, or -1.</summary>
    public static int BustleIndex(int spot, double hour, double wetness)
    {
        var count = Bustle(spot, hour, wetness);
        return count == 0 ? -1 : BustleBase + ((spot - FirstBustle) * 64 + count) * 16 + (int)(Rhythm.Normalise(hour) / BlockHours);
    }

    // pairs that talk or wait, on a ring of 5 to 15 metres around the spot
    private static Vignette BustleScene(int code, int day)
    {
        var (block, count, place) = (code % 16, code / 16 % 64, code / 16 / 64);
        var spot = FirstBustle + place;
        Pose[] poses = [Pose.Talk, Pose.Phone, Pose.Gesture, Pose.Wait, Pose.None, Pose.Drink];
        var roles = new VignetteRole[count];
        for (var i = 0; i < count; i++)
        {
            var angle = Roll(day, spot + i / 2 * 17, block, 31) * Math.Tau;
            var reach = 5 + Roll(day, spot + i / 2 * 17, block, 32) * 10;
            var side = i % 2 == 0 ? 0 : Math.PI;
            roles[i] = new(Math.Cos(angle) * reach + Math.Cos(side) * 0.55, Math.Sin(angle) * reach + Math.Sin(side) * 0.55,
                side + Math.PI, poses[(int)(Roll(day, spot + i * 17, block, 33) * poses.Length) % poses.Length]);
        }
        return new("bustle", spot, 7, 24, VignetteWeather.Any, VignetteDays.Any, 1, 1, roles);
    }

    /// <summary>
    /// Where the bird of a scene is, <paramref name="time"/> seconds on: it circles, drops to the water in front of the
    /// feeders and climbs again. Metres from the dive spot.
    /// </summary>
    public static (double X, double Height, double Y) BirdFlight(double time)
    {
        const double round = 9, radius = 5, high = 6;
        var t = (time % round + round) % round / round;
        var angle = t * Math.Tau;
        // the last quarter of the round is the dive: down to the water halfway, then up again
        var dive = t < 0.75 ? 0 : Math.Sin((t - 0.75) / 0.25 * Math.PI);
        return (Math.Cos(angle) * radius * (1 - dive), high * (1 - dive), Math.Sin(angle) * radius * (1 - dive));
    }

    // the band on its stage and the crowd in rows that widen towards the back (x towards the crowd)
    private static Vignette ConcertScene(int day)
    {
        var audience = (int)Math.Round(Audience * (0.7 + 0.3 * Roll(day, ConcertSpot, 0, 4)));
        var roles = new List<VignetteRole>(Band + audience)
        {
            new(0, 0, 0, Pose.Sing), new(0, -1.8, 0, Pose.Music), new(0, 1.8, 0, Pose.Music), new(-1.6, 0, 0, Pose.Gesture),
        };
        for (int i = 0, row = 0, inRow = 0, perRow = 7; i < audience; i++, inRow++)
        {
            if (inRow >= perRow) (row, inRow, perRow) = (row + 1, 0, perRow + 1);
            var u = inRow / (double)(perRow - 1) - 0.5;
            var roll = Roll(day, i, row, 5);
            var pose = roll < 0.4 ? Pose.HandsUp : roll < 0.7 || row == 0 ? Pose.Clap : Pose.Music;
            roles.Add(new(4.5 + row * 1.15, u * (1 + perRow * 0.62) * 2 + (Roll(day, i, row, 6) - 0.5) * 0.35, Math.PI, pose));
        }
        return new("concert", ConcertSpot, 20.5, 24, VignetteWeather.Any, VignetteDays.Any, 1, 1, [.. roles])
            { Props = [new("podium", -0.6, 0)], Music = true };
    }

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

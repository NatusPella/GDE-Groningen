namespace Gde.Baker;

/// <summary>
/// How high a building stands, as game/js draws it: the walls are `h` storeys of 3.1 m (buildingheights.js levelsFor), the
/// measured top `hm` is the ridge of a pitched roof on them. Without this a house became a flat block up to its ridge.
/// The limits per building type are those of buildingcap.js.
/// </summary>
internal static class Heights
{
    private const double Level = 3.1;

    public readonly record struct Result(float Walls, float Ridge, string Roof);

    public static Result Of(double? levels, double? top, double? eave, string roof, string type, string source, bool named, double area, double lift)
    {
        var walls = eave ?? (levels is { } n ? Math.Max(2.4, n * Level) : top ?? 7);
        var hm = top;
        if (Limits(type, source, named, area, top) is var (maxLevels, maxTop))
        {
            walls = Math.Min(walls, maxLevels * Level);
            if (hm > maxTop) hm = maxTop;
        }
        walls += lift;
        hm += lift;
        if (type == "houseboat") walls = Math.Clamp(walls, 2.6, 4.2);
        // without a measured roof the homes get a tiled one (buildingprofile.js roofGuess)
        var guessed = roof.Length == 0 && area is > 30 and < 300 && type is "house" or "detached" or "semidetached_house" or "terrace" or "bungalow" or "farm" or "farmhouse";
        if (guessed) roof = "gable";
        if (roof is not ("gable" or "hip" or "mansard" or "shed")) return new((float)walls, (float)walls, roof);
        var rise = hm is { } t && !(guessed && t - walls < 0.8) ? Math.Clamp(t - walls, 0.4, 8) : 2.5;
        return new((float)walls, (float)(walls + rise), roof);
    }

    private static (double Levels, double Top)? Limits(string type, string source, bool named, double area, double? top)
    {
        if (source is "osm_height" or "osm_levels") return null;
        if (type is "tower" or "chimney" or "silo" or "storage_tank" or "mast" or "windmill" or "church" or "chapel" or "cathedral" or "water_tower" or "lighthouse" or "castle" or "apartments") return null;
        if (type.Length == 0) type = "yes";
        if (area < 30)
        {
            if (source != "3dbag") return (1, 3.2);
            return top > 12 && top / Math.Sqrt(area) <= 8 ? (4, 12) : null;
        }
        var anonymous = !(type == "yes" && named);
        if (area >= 1000 && anonymous && type is "industrial" or "warehouse" or "retail" or "commercial" or "shed" or "service" or "storage" or "yes" or "sports_hall" or "garage" or "garages") return (3, 16);
        if (area >= 500 && anonymous && type is "house" or "detached" or "bungalow" or "farm" or "farmhouse" or "farm_auxiliary" or "barn" or "stable" or "cowshed" or "livestock" or "outbuilding" or "yes") return (2, 12);
        if (area < 500 && type is "house" or "detached" or "semidetached_house" or "terrace" or "bungalow" or "residential" or "farm" or "farmhouse" or "farm_auxiliary" or "barn" or "stable" or "cowshed" or "livestock" or "outbuilding") return (4, 14);
        return null;
    }
}

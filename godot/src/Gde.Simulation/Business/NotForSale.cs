using Gde.Core;

namespace Gde.Business;

/// <summary>
/// What of the property is never for sale, with the reason (game/js/businessexclusion.js): care, emergency services,
/// travel, monuments, the spots of missions still to do and the own front door.
/// </summary>
public static class NotForSale
{
    public const double MissionRadius = 28, HomeRadius = 12;

    public static readonly TextKey Monument = new("business.notForSale.monument"), Care = new("business.notForSale.care"),
        Emergency = new("business.notForSale.emergency"), Travel = new("business.notForSale.travel"),
        Mission = new("business.notForSale.mission"), Home = new("business.notForSale.home");

    /// <summary>The reason that follows from the kind of building alone, or null.</summary>
    public static TextKey? ByType(string type, bool landmark) => type switch
    {
        "hospital" or "clinic" => Care,
        "fire_station" or "police" or "ambulance_station" => Emergency,
        "train_station" or "station" or "bus_station" or "transportation" => Travel,
        "church" or "chapel" or "cathedral" or "monastery" or "civic" or "government" or "museum" or "theatre"
            or "castle" or "monument" or "memorial" or "city_hall" or "townhall" or "library" or "windmill" => Monument,
        _ => landmark ? Monument : null,
    };

    /// <summary>How far a facility of the world claims the building around it.</summary>
    public static double FacilityReach(double m2) => Math.Max(12, Math.Sqrt(Math.Max(0, m2)) * 0.8);
}

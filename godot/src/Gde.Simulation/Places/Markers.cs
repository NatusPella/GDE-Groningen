namespace Gde.Places;

public enum MarkerCategory { Shops, Eateries, Garages, Fuel, Care, Emergency, Transit, Parking, Water, Landmarks, Sport, Safehouses, Land, Scenery }

/// <summary>Which sites get a marker on the map, under which legend switch and from which zoom level.</summary>
public static class Markers
{
    /// <summary>The five zoom levels of the map, far to near (maptiers.js): province, region, town, district, street.</summary>
    public const int Tiers = 5;

    /// <summary>The legend switch of a site, or null when it is only scenery in the world.</summary>
    public static MarkerCategory? Category(SiteKind kind) => kind switch
    {
        SiteKind.Shop => MarkerCategory.Shops,
        SiteKind.Eatery => MarkerCategory.Eateries,
        SiteKind.Garage => MarkerCategory.Garages,
        SiteKind.Fuel => MarkerCategory.Fuel,
        SiteKind.Hospital or SiteKind.GpPost or SiteKind.Doctors or SiteKind.Pharmacy => MarkerCategory.Care,
        SiteKind.Ambulance or SiteKind.Police or SiteKind.Fire => MarkerCategory.Emergency,
        SiteKind.BusStation or SiteKind.Taxi or SiteKind.BoatRental or SiteKind.BikeRental => MarkerCategory.Transit,
        SiteKind.Parking or SiteKind.ParkingGarage => MarkerCategory.Parking,
        SiteKind.Marina or SiteKind.Harbour or SiteKind.Lock or SiteKind.Lighthouse or SiteKind.DiveSpot => MarkerCategory.Water,
        SiteKind.Landmark or SiteKind.Monument => MarkerCategory.Landmarks,
        SiteKind.Padel or SiteKind.Golf => MarkerCategory.Sport,
        SiteKind.Safehouse => MarkerCategory.Safehouses,
        SiteKind.Parcel or SiteKind.Yard => MarkerCategory.Land,
        _ => null,
    };

    /// <summary>The first zoom level at which the marker shows.</summary>
    public static int MinTier(Site site) => site.Kind switch
    {
        SiteKind.Landmark when site.Name is not null => 1,
        SiteKind.Marina or SiteKind.Hospital or SiteKind.Lighthouse => 1,
        SiteKind.Garage or SiteKind.Fuel or SiteKind.Police or SiteKind.Fire or SiteKind.Ambulance or SiteKind.Harbour
            or SiteKind.Safehouse or SiteKind.Parcel or SiteKind.Yard or SiteKind.Golf => 2,
        SiteKind.Parking or SiteKind.ParkingGarage => 4,
        _ => 3,
    };

    /// <summary>
    /// The marked sites in a box at a zoom level, without the switched-off categories (a bit per category). Returns how
    /// many indices were written.
    /// </summary>
    public static int Query(SiteIndex sites, double x0, double y0, double x1, double y1, int tier, uint hidden, Span<int> into)
    {
        ulong set = 0;
        for (var k = 0; k <= (int)SiteKind.Yard; k++)
            if (Category((SiteKind)k) is { } category && (hidden & 1u << (int)category) == 0) set |= 1UL << k;
        return Query(sites, x0, y0, x1, y1, tier, new SiteSet(set), into);
    }

    /// <summary>As above, for a set of kinds; the most important first, so a full buffer drops the small ones.</summary>
    public static int Query(SiteIndex sites, double x0, double y0, double x1, double y1, int tier, SiteSet kinds, Span<int> into)
    {
        var count = 0;
        for (var level = 0; level <= tier && level < Tiers; level++)
            count += sites.Query(x0, y0, x1, y1, kinds, level, into[count..]);
        return count;
    }
}

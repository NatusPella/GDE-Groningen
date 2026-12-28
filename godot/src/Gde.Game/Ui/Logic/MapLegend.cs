using Gde.Core;
using Gde.Places;

namespace Gde.Ui;

/// <summary>The groups of the legend (mapview.js LEGEND).</summary>
public enum LegendGroup { View, ToDo, Services, Travel }

public sealed record MapLayerDef(string Id, LegendGroup Group, bool DefaultOn = true)
{
    public TextKey Name => new($"map.layer.{Id}");
}

/// <summary>
/// One switch per layer of the map, shared by the big map and the minimap (mapfilters.js). The route, the goal,
/// the story and the police are always drawn and have no switch.
/// </summary>
public static class MapLegend
{
    public static readonly MapLayerDef[] All =
    [
        new("names", LegendGroup.View), new("fog", LegendGroup.View), new("alleenBelangrijk", LegendGroup.View),
        new("streets", LegendGroup.View), new("wijken", LegendGroup.View), new("borders", LegendGroup.View),
        new("buildings", LegendGroup.View), new("signposts", LegendGroup.View), new("gebieden_stand", LegendGroup.View, false),
        new("land", LegendGroup.View, false), new("betreedbaar", LegendGroup.View, false),

        new("padel", LegendGroup.ToDo), new("bijbaan", LegendGroup.ToDo), new("klussen", LegendGroup.ToDo, false),
        new("percelen", LegendGroup.ToDo), new("oogstklaarAlleen", LegendGroup.ToDo, false), new("tekoop", LegendGroup.ToDo),
        new("woningen", LegendGroup.ToDo), new("standplaats", LegendGroup.ToDo), new("safehuis", LegendGroup.ToDo),
        new("uitkijkpunt", LegendGroup.ToDo), new("veroverd", LegendGroup.ToDo), new("duif", LegendGroup.ToDo),

        new("home", LegendGroup.Services), new("car", LegendGroup.Services), new("garage", LegendGroup.Services),
        new("brandstof", LegendGroup.Services), new("zorg", LegendGroup.Services), new("politiebureau", LegendGroup.Services),
        new("horeca", LegendGroup.Services), new("shops", LegendGroup.Services), new("shopsVoertuigen", LegendGroup.Services),
        new("shopsWapens", LegendGroup.Services),

        new("trein", LegendGroup.Travel), new("halte", LegendGroup.Travel), new("water", LegendGroup.Travel),
        new("parkeren", LegendGroup.Travel), new("flitspaal", LegendGroup.Travel), new("companion", LegendGroup.Travel),
        new("landmark", LegendGroup.Travel), new("sport", LegendGroup.Travel),
    ];

    /// <summary>The layers that stay when "Alleen belangrijk" is on and the map is zoomed far out.</summary>
    private static readonly string[] Important = ["home", "bijbaan", "trein", "uitkijkpunt", "car", "safehuis"];

    public static bool Shown(string layer, int tier, bool onlyImportant) =>
        !onlyImportant || tier >= 3 || Array.IndexOf(Important, layer) >= 0;

    /// <summary>The layer of a place, or null when it is only scenery in the world.</summary>
    public static string? LayerOf(Site site) => site.Kind switch
    {
        SiteKind.Shop => site.Sub switch
        {
            "auto" or "fietsen" or "fietsenmaker" or "tuning" or "boot" or "heli" or "spuit" => "shopsVoertuigen",
            "wapens" or "pand" or "jacht" => "shopsWapens",
            _ => "shops",
        },
        SiteKind.Storefront => "shops",
        SiteKind.Eatery => "horeca",
        SiteKind.Garage or SiteKind.CarWash => "garage",
        SiteKind.Fuel => "brandstof",
        SiteKind.Hospital or SiteKind.GpPost or SiteKind.Doctors or SiteKind.Pharmacy or SiteKind.Ambulance or SiteKind.Fire => "zorg",
        SiteKind.Police => "politiebureau",
        SiteKind.BusStation or SiteKind.Taxi or SiteKind.BikeRental => "trein",
        SiteKind.Parking or SiteKind.ParkingGarage => "parkeren",
        SiteKind.BoatRental or SiteKind.Marina or SiteKind.Harbour or SiteKind.Lock or SiteKind.Lighthouse or SiteKind.DiveSpot => "water",
        SiteKind.Landmark or SiteKind.Monument => "landmark",
        SiteKind.Padel or SiteKind.Golf => "padel",
        SiteKind.FootballPitch or SiteKind.Park => "sport",
        SiteKind.Safehouse => "safehuis",
        SiteKind.Yard => "percelen",
        _ => null,
    };

    /// <summary>
    /// The first zoom level a place shows at: zoomed out only what matters for the way; shops, places to eat,
    /// pitches and parks only close by, in the street.
    /// </summary>
    private static int MinTier(Site site) => site.Kind is SiteKind.FootballPitch or SiteKind.Park or SiteKind.Storefront
        or SiteKind.Shop or SiteKind.Eatery ? 4 : Markers.MinTier(site);

    /// <summary>
    /// The places of the switched-on layers in a box at a zoom level, the most important first. Returns how many
    /// indices were written; no allocations.
    /// </summary>
    public static int Query(SiteIndex sites, double x0, double y0, double x1, double y1, int tier, Func<string, bool> on, bool onlyImportant, Span<int> into)
    {
        ulong kinds = 0;
        for (var k = 0; k <= (int)SiteKind.Yard; k++)
            if ((SiteKind)k is not (SiteKind.StreetParking or SiteKind.Parcel)) kinds |= 1UL << k;
        var found = Markers.Query(sites, x0, y0, x1, y1, tier, new SiteSet(kinds), into);
        var count = 0;
        for (var i = 0; i < found; i++)
        {
            var site = sites[into[i]];
            if (LayerOf(site) is { } layer && tier >= MinTier(site) && on(layer) && Shown(layer, tier, onlyImportant)) into[count++] = into[i];
        }
        return count;
    }
}

/// <summary>Which switches differ from their default, kept as one line of text on this machine.</summary>
public sealed class LayerChoice
{
    private readonly HashSet<string> _flipped = new(StringComparer.Ordinal);

    public bool On(string id)
    {
        foreach (var def in MapLegend.All)
            if (def.Id == id) return def.DefaultOn != _flipped.Contains(id);
        return true;
    }

    public void Set(string id, bool on)
    {
        if (On(id) == on) return;
        if (!_flipped.Remove(id)) _flipped.Add(id);
    }

    public string Write() => string.Join(' ', _flipped.Order(StringComparer.Ordinal));

    public static LayerChoice Read(string text)
    {
        var choice = new LayerChoice();
        foreach (var id in text.Split(' ', StringSplitOptions.RemoveEmptyEntries))
            if (Array.Exists(MapLegend.All, d => d.Id == id)) choice._flipped.Add(id);
        return choice;
    }
}

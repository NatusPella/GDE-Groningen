namespace Gde.Atlas;

/// <summary>One switch in a layer menu: its sign, its word (a key in ui_g.nl.json) and the legend layers it turns.</summary>
public sealed record MapSwitch(string Icon, string Key, params string[] Layers);

/// <summary>A button of the layer column on the left of the map.</summary>
public sealed record MapGroup(string Id, string Icon, params MapSwitch[] Switches)
{
    public IEnumerable<string> Layers => Switches.SelectMany(s => s.Layers);
}

/// <summary>
/// The eight buttons of the design (the design prototype of 21-12, LAAG); together they reach every layer of
/// <see cref="Gde.Ui.MapLegend"/> once. What is always drawn (you, the route, the goal, police, others) has no switch.
/// </summary>
public static class MapGroups
{
    private static MapSwitch S(string icon, string key, params string[] layers) => new(icon, key, layers);

    public static readonly MapGroup[] All =
    [
        new("story", "book-open", S("note-pencil", "errands", "klussen")),
        new("do", "dice-five", S("dice-five", "games", "padel"), S("briefcase", "jobs", "bijbaan"),
            S("tree", "outdoors", "uitkijkpunt", "duif", "sport", "landmark")),
        new("shops", "storefront", S("fork-knife", "food", "horeca", "standplaats"), S("storefront", "stores", "shops", "shopsWapens"),
            S("car", "dealers", "shopsVoertuigen"), S("storefront", "enterable", "betreedbaar"), S("wrench", "garage", "garage"), S("gas-pump", "fuel", "brandstof")),
        new("travel", "bus", S("bus", "stops", "halte", "buslive"), S("train", "stations", "trein"), S("anchor-simple", "harbours", "water"),
            S("map-pin", "parking", "parkeren"), S("car-profile", "rides", "car")),
        new("help", "first-aid-kit", S("first-aid-kit", "care", "zorg"), S("police-car", "police", "politiebureau"),
            S("camera", "cameras", "flitspaal")),
        new("areas", "flag-pennant", S("flag", "conquered", "veroverd"), S("flag-pennant", "territory", "gebieden_stand"), S("path", "names", "names", "wijken", "streets"),
            S("globe-hemisphere-east", "borders", "borders"), S("buildings", "buildings", "buildings"),
            S("signpost", "signs", "signposts"), S("cloud", "fog", "fog"), S("star", "important", "alleenBelangrijk")),
        new("owned", "barn", S("house-simple", "yours", "home", "safehuis", "woningen"), S("stamp", "for_sale", "tekoop"),
            S("plant", "parcels", "percelen"), S("grains", "fields", "land"), S("grains", "ripe", "oogstklaarAlleen")),
        new("together", "users", S("heart", "companion", "companion")),
    ];
}

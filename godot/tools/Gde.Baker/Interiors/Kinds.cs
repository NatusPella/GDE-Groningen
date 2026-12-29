namespace Gde.Baker.Interiors;

internal readonly record struct Kind(string Id, string? Sub);

internal sealed record KindInfo(string Label, double MinW, double MinD, double MinH, double MaxH);

/// <summary>What a building type becomes inside and how big the hall must be (game/js/interiorkinds.js).</summary>
internal static class Kinds
{
    public const double AppartementMinArea = 220, BedrijfshalMinArea = 700, HomeOpenShare = 0.85;

    public static readonly IReadOnlyDictionary<string, KindInfo> All = new Dictionary<string, KindInfo>
    {
        ["winkel"] = new("Winkel", 3.2, 3.5, 2.6, 3.4),
        ["horeca"] = new("Horeca", 4, 5, 2.7, 3.6),
        ["kantoor"] = new("Kantoor", 4, 5, 2.6, 3.2),
        ["woning"] = new("Woning", 2.6, 3.2, 2.5, 2.9),
        ["kerk"] = new("Kerk", 6, 8, 6, 9),
        ["station"] = new("Stationshal", 6, 6, 4, 6),
        ["bibliotheek"] = new("Bibliotheek", 6, 6, 3, 4),
        ["garage"] = new("Garage", 5, 6, 3.2, 4.5),
        ["publiek"] = new("Publiek gebouw", 5, 5, 2.8, 3.6),
    };

    /// <summary>Variants with a fixed ceiling (the outbuildings).</summary>
    public static readonly IReadOnlyDictionary<string, (double W, double D, double? Ceil)> SubHall = new Dictionary<string, (double, double, double?)>
    {
        ["garage:schuur"] = (3.0, 2.75, 2.4),
        ["garage:box"] = (2.6, 4.0, 2.5),
        ["garage:stal"] = (3.6, 5, 3.2),
        ["garage:kas"] = (3.0, 3.0, 2.6),
        ["woning:appartement"] = (4, 6, null),
    };

    private static readonly Dictionary<string, (double W, double D)> SubHallMin = new()
    {
        ["kerk:kapel"] = (3.4, 4.5),
        ["kerk:gebedshuis"] = (4, 5),
        ["garage:molen"] = (3.0, 3.0),
        ["publiek:aula"] = (6, 8),
        ["publiek:raadhuis"] = (6, 7),
        ["publiek:borg"] = (5, 6),
    };

    public static (double W, double D) HallMin(string kind, string? sub)
    {
        var key = kind + ":" + (sub ?? "null");
        if (SubHall.TryGetValue(key, out var s)) return (s.W, s.D);
        if (SubHallMin.TryGetValue(key, out var m)) return m;
        return (All[kind].MinW, All[kind].MinD);
    }

    public static readonly IReadOnlyList<string> ShopKinds =
        ["supermarkt", "bakker", "slager", "snackbar", "kleding", "fietsen", "bloemist", "kapper", "elektronica", "tweedehands", "souvenir", "kiosk", "kermiskraam"];

    private static readonly Dictionary<string, string> ShopLabels = new()
    {
        ["supermarkt"] = "Supermarkt", ["bakker"] = "Bakker", ["slager"] = "Slager", ["snackbar"] = "Snackbar", ["kleding"] = "Kledingwinkel",
        ["fietsen"] = "Fietsenwinkel", ["bloemist"] = "Bloemist", ["kapper"] = "Kapper", ["elektronica"] = "Elektronica",
        ["tweedehands"] = "Tweedehands", ["souvenir"] = "Souvenirwinkel", ["kiosk"] = "Kiosk", ["kermiskraam"] = "Kermiskraam",
    };

    private static readonly Dictionary<string, string> PubliekLabels = new()
    {
        ["gemeente"] = "Gemeentehuis", ["politie"] = "Politiebureau", ["brandweer"] = "Brandweerkazerne", ["apotheek"] = "Apotheek",
        ["ziekenhuis"] = "Ziekenhuis", ["school"] = "School", ["hotel"] = "Hotel", ["sportschool"] = "Sportschool", ["museum"] = "Museum",
        ["bioscoop"] = "Bioscoop", ["aula"] = "Academiegebouw", ["raadhuis"] = "Raadhuis", ["borg"] = "Borg",
    };

    private static readonly Dictionary<string, string> OutbuildingLabels = new() { ["schuur"] = "Schuur", ["box"] = "Garagebox", ["stal"] = "Stal", ["kas"] = "Kas" };

    private static readonly Dictionary<string, string> ByType = Table(
        ("woning", "house detached terrace semidetached_house bungalow residential apartments dormitory farm villa chalet"),
        ("winkel", "retail"),
        ("kantoor", "commercial office data_center"),
        ("kerk", "church cathedral chapel religious monastery mosque synagogue temple"),
        ("station", "train_station station transportation"),
        ("bibliotheek", "library"),
        ("garage", "garage garages service industrial warehouse factory workshop hangar riding_hall shed outbuilding hut cabin boathouse barn farm_auxiliary cowshed stable livestock sty agricultural greenhouse"),
        ("publiek", "civic public government hospital school hotel university college kindergarten sports_centre sports_hall fitness_centre museum cinema"));

    private static readonly Dictionary<string, string> OutbuildingByType = Table(
        ("schuur", "shed outbuilding hut cabin boathouse"),
        ("stal", "barn farm_auxiliary cowshed stable livestock sty agricultural"),
        ("kas", "greenhouse"),
        ("box", "garage garages"));

    private static readonly Dictionary<string, string> PubliekByType = Table(
        ("gemeente", "civic public government"),
        ("ziekenhuis", "hospital"),
        ("school", "school university college kindergarten"),
        ("hotel", "hotel"),
        ("sportschool", "sports_centre sports_hall fitness_centre"),
        ("museum", "museum"),
        ("bioscoop", "cinema"));

    private static readonly HashSet<string> PrayerHouses = ["religious", "monastery", "mosque", "synagogue", "temple"];

    private static readonly HashSet<string> NotEnterable = [.. ("roof carport ruins construction silo water_tower guardhouse static_caravan houseboat tent toilets kiosk " +
        "storage_tank dugout dovecote bunker bell_tower tower tech_cab transformer_tower gazebo railway_car grandstand dock poldergemaal pumping_station pavilion").Split(' ')];

    private static readonly Dictionary<long, Kind> StoryBuildings = new() { [20095387] = new("kantoor", null) };

    private static Dictionary<string, string> Table(params (string Value, string Keys)[] rows) =>
        rows.SelectMany(r => r.Keys.Split(' ').Select(k => (Key: k, r.Value))).ToDictionary(p => p.Key, p => p.Value);

    public static bool IsStoryBuilding(long gid) => StoryBuildings.ContainsKey(gid);

    private static string Type(Building b) => string.IsNullOrEmpty(b.Type) ? "yes" : b.Type;

    public static double RingArea(IReadOnlyList<Pt> pts)
    {
        if (pts.Count < 4) return 0;
        double a = 0;
        for (var i = 0; i < pts.Count - 1; i++) a += pts[i].X * pts[i + 1].Y - pts[i + 1].X * pts[i].Y;
        return Math.Abs(a) / 2;
    }

    public static double LongestEdge(IReadOnlyList<Pt> pts)
    {
        double m = 0;
        for (var i = 0; i < pts.Count - 1; i++) m = Math.Max(m, Js.Hypot(pts[i + 1].X - pts[i].X, pts[i + 1].Y - pts[i].Y));
        return m;
    }

    private static Kind Untyped(Building b)
    {
        if (b.H >= 5) return new("kantoor", null);
        if (RingArea(b.Pts) >= BedrijfshalMinArea && b.Hm <= 12) return new("garage", "magazijn");
        return new("woning", null);
    }

    private static string OutbuildingSub(Building b)
    {
        var area = RingArea(b.Pts);
        var len = LongestEdge(b.Pts);
        var aspect = area > 0 ? len * len / area : 1;
        return aspect >= 1.7 && area >= 14 && area <= 45 ? "box" : "schuur";
    }

    /// <summary>The shop window type first, then the facility in the building, then the OSM building type.</summary>
    public static Kind? Of(Building b, Kind? spot)
    {
        var named = Places.PlaceOf(b);
        if (!string.IsNullOrEmpty(b.Landmark) && named is not { Landmark: true }) return null;
        if (StoryBuildings.TryGetValue(b.Gid, out var story)) return story;
        if (named is { } n) return n.Kind;
        var t = Type(b);
        if (NotEnterable.Contains(t)) return null;
        if (b.ShopFrontType is { Length: > 0 } sf && sf != "kermiskraam" && ShopKinds.Contains(sf)) return new("winkel", sf);
        if (spot is not null) return spot;
        if (ByType.TryGetValue(t, out var k))
        {
            var sub = k == "publiek" ? PubliekByType.GetValueOrDefault(t, "gemeente")
                : t == "chapel" ? "kapel"
                : PrayerHouses.Contains(t) ? "gebedshuis"
                : t is "industrial" or "warehouse" or "factory" or "hangar" or "riding_hall" ? "magazijn"
                : t == "dormitory" ? "studentenkamer"
                : t == "apartments" && RingArea(b.Pts) >= AppartementMinArea ? "appartement"
                : t is not ("garage" or "garages") ? OutbuildingByType.GetValueOrDefault(t) : null;
            return new(k, sub);
        }
        return t == "yes" ? Untyped(b) : null;
    }

    /// <summary>What a building becomes when the primary kind does not fit the hall.</summary>
    public static IReadOnlyList<Kind> Fallbacks(Building b, Kind primary)
    {
        if (!string.IsNullOrEmpty(b.Landmark)) return [];
        var t = Type(b);
        static Kind[] List(string sub) => sub == "schuur" ? [new("garage", sub)] : [new("garage", sub), new("garage", "schuur")];
        if (primary.Id == "kerk" && primary.Sub is null) return [new("kerk", "kapel")];
        if (primary.Id == "woning" && t == "yes") return List(OutbuildingSub(b));
        if (primary.Id == "garage" && primary.Sub is "magazijn" or null && (t != "yes" || RingArea(b.Pts) < 100))
            return List(OutbuildingByType.GetValueOrDefault(t) ?? (t == "yes" ? OutbuildingSub(b) : "schuur"));
        return [];
    }

    private static readonly Dictionary<string, string> HomeStyleByType = new()
    {
        ["apartments"] = "huis", ["dormitory"] = "huis", ["terrace"] = "rij", ["semidetached_house"] = "half", ["detached"] = "vrij",
        ["villa"] = "vrij", ["bungalow"] = "vrij", ["chalet"] = "vrij", ["farm"] = "boerderij",
    };

    public static string HomeStyle(string? type, double hallW)
    {
        if (HomeStyleByType.TryGetValue(string.IsNullOrEmpty(type) ? "yes" : type, out var s)) return s;
        if (!(hallW > 0)) return "huis";
        if (hallW < 5) return "rij";
        if (hallW < 6.2) return "hoek";
        return hallW >= 7.5 ? "vrij" : "huis";
    }

    public static string Label(string kind, string? sub)
    {
        if (kind == "winkel" && sub is not null && ShopLabels.TryGetValue(sub, out var shop)) return shop;
        if (kind == "publiek" && sub is not null && PubliekLabels.TryGetValue(sub, out var pub)) return pub;
        if (kind == "kerk" && sub == "kapel") return "Kapel";
        if (kind == "kerk" && sub == "gebedshuis") return "Gebedshuis";
        if (kind == "garage" && sub is not null && OutbuildingLabels.TryGetValue(sub, out var outbuilding)) return outbuilding;
        if (kind == "garage" && sub == "molen") return "Molen";
        if (kind == "woning" && sub == "appartement") return "Appartementencomplex";
        return All.TryGetValue(kind, out var info) ? info.Label : "Gebouw";
    }

    /// <summary>interiorspots.js makeSpotIndex: a facility (row of FAC.all) to the interior kind, for the buildings with a real place in them.</summary>
    public static Kind? OfFacility(string? facilityKind, string? wk)
    {
        if (wk is "cafe" or "kroeg" or "restaurant") return new("horeca", wk);
        if (wk is not null && ShopKinds.Contains(wk) && wk != "kermiskraam") return new("winkel", wk);
        return facilityKind switch
        {
            "police" => new("publiek", "politie"),
            "fire" => new("publiek", "brandweer"),
            "pharmacy" => new("publiek", "apotheek"),
            "hospital" or "doctors" or "gppost" or "ambulance" => new("publiek", "ziekenhuis"),
            "car_repair" or "car" or "tyres" or "car_parts" => new("garage", "werkplaats"),
            "fuel" => new("winkel", "kiosk"),
            "gym" or "fitness" or "fitness_centre" or "sports_centre" => new("publiek", "sportschool"),
            "museum" => new("publiek", "museum"),
            "cinema" => new("publiek", "bioscoop"),
            "school" => new("publiek", "school"),
            "busstation" => new("station", "bus"),
            _ => null,
        };
    }
}

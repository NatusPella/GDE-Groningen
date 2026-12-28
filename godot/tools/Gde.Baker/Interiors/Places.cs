using System.Text.RegularExpressions;

namespace Gde.Baker.Interiors;

/// <summary>Named places that can be entered and the texts on their info boards (game/js/interiorplaces.js).</summary>
internal static partial class Places
{
    private const string Borg = "Een borg is een groot, versterkt huis met een gracht, gebouwd door rijke families in de Groninger Ommelanden.";

    private sealed record Place(string Kind, string Sub, string Fact, bool Landmark = false);

    private static readonly Dictionary<string, Place> Named = new(StringComparer.Ordinal)
    {
        ["Academiegebouw"] = new("publiek", "aula", "Het Academiegebouw is het hoofdgebouw van de universiteit, die in 1614 is opgericht. Na een brand in 1906 is het gebouw herbouwd.", true),
        ["Provinciehuis"] = new("publiek", "raadhuis", "In het provinciehuis vergaderen de Provinciale Staten, de gekozen volksvertegenwoordiging van de provincie."),
        ["Stadhuis"] = new("publiek", "raadhuis", "In een stadhuis vergadert de gemeenteraad. Veel stadhuizen zijn ook de plek waar stellen trouwen."),
        ["Gerechtsgebouw"] = new("publiek", "raadhuis", "In een gerechtsgebouw spreekt de rechter recht. De zittingen zijn bijna altijd openbaar."),
        ["Raadhuis"] = new("publiek", "raadhuis", "Een raadhuis is het huis van de gemeenteraad en van het gemeentebestuur."),
        ["Gemeentehuis"] = new("publiek", "raadhuis", "In het gemeentehuis regelt het gemeentebestuur zaken als paspoorten, vergunningen en de afvalkalender."),
        ["Menkemaborg"] = new("publiek", "borg", "De Menkemaborg in Uithuizen is een borg met een slotgracht en een siertuin. Ze is nu een museum."),
        ["Fraeylemaborg"] = new("publiek", "borg", "De Fraeylemaborg in Slochteren staat in een landschapspark met een gracht. Ze is nu een museum."),
        ["Borg Verhildersum"] = new("publiek", "borg", "Verhildersum in Leens is een borg met een slotgracht en een tuin. Ze is nu een museum."),
        ["Borg Ewsum"] = new("publiek", "borg", Borg),
        ["Piloersemaborg"] = new("publiek", "borg", Borg),
        ["Allersmaborg"] = new("publiek", "borg", Borg),
        ["Coendersborg"] = new("publiek", "borg", Borg),
        ["Ennemaborg"] = new("publiek", "borg", Borg),
        ["Burcht Wedde"] = new("publiek", "borg", "De burcht van Wedde ligt in Westerwolde. Een burcht is een versterkt huis, gemaakt om te verdedigen."),
        ["Vestingmuseum"] = new("publiek", "museum", "Bourtange is een vestingdorp uit 1593, met bastions, grachten en wallen in de vorm van een ster."),
        ["Museum Stoomgemaal Winschoten"] = new("publiek", "museum", "Een stoomgemaal pompte met stoom het water weg, zodat het land droog bleef."),
        ["Noord-Nederlands Trein & Tram Museum"] = new("publiek", "museum", "Dit museum bewaart oude treinen en trams uit het noorden van het land."),
        ["Klooster Ter Apel"] = new("publiek", "museum", "Klooster Ter Apel is een middeleeuws klooster in het uiterste zuidoosten van de provincie."),
    };

    private static readonly string[] ChurchFacts =
    [
        "Veel kerken in de Ommelanden staan op een wierde: een opgeworpen heuvel waar mensen zich vroeger tegen het water beschermden.",
        "In het Groninger land staan veel middeleeuwse kerken van baksteen. De oudste zijn meer dan zevenhonderd jaar oud.",
        "De provincie Groningen heeft veel historische orgels, vaak al eeuwen oud en nog altijd in gebruik.",
        "Een koster zorgt dat de kerk open en schoon is en dat de klok op tijd luidt.",
    ];

    private static readonly string[] MillFacts =
    [
        "Een korenmolen maalt graan tot meel met de kracht van de wind. De molenaar zet de wieken in de wind.",
        "In de provincie Groningen stonden vroeger honderden molens: voor graan, om water weg te pompen en om olie te slaan.",
    ];

    private static readonly HashSet<string> PrayerTypes = ["church", "cathedral", "chapel", "religious", "monastery", "mosque", "synagogue", "temple"];
    private static readonly HashSet<string> NotPrayerTypes =
        ["apartments", "house", "detached", "semidetached_house", "terrace", "residential", "retail", "dormitory", "bungalow", "commercial", "office", "school", "kindergarten", "hospital", "tower", "bell_tower", "ruins", "construction"];

    // \b of JavaScript sees only ASCII letters and digits as a word
    private const string End = "(?![A-Za-z0-9_])";
    [GeneratedRegex("kerk" + End + "|kapel" + End + "|synagoge|moskee|kathedraal|basiliek", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex PrayerName();
    [GeneratedRegex("voormalig|toren|school|woning|kerkhof|begraaf|rouwkapel|dorpshuis|vereniging|stichting|club|cafe|café|restaurant|praktijk|gezondheid|museum", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex NotPrayerName();
    [GeneratedRegex("woning|erf|zicht|wiek|molenaar|molenpad|molenstraat", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex MillNot();
    [GeneratedRegex("molen" + End, RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex MillName();
    [GeneratedRegex("synagoge|moskee", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex House();
    [GeneratedRegex("kapel" + End, RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex Chapel();

    private static string Type(Building b) => string.IsNullOrEmpty(b.Type) ? "yes" : b.Type;

    private static Place? Registered(Building b) => !string.IsNullOrEmpty(b.Name) && Named.TryGetValue(b.Name, out var p) ? p : null;

    private static Kind? PrayerByName(Building b)
    {
        var t = Type(b);
        if (PrayerTypes.Contains(t) || NotPrayerTypes.Contains(t)) return null;
        var n = b.Name ?? "";
        if (n.Length == 0 || !PrayerName().IsMatch(n) || NotPrayerName().IsMatch(n)) return null;
        return new Kind("kerk", House().IsMatch(n) ? "gebedshuis" : Chapel().IsMatch(n) ? "kapel" : null);
    }

    private static bool IsMill(Building b)
    {
        var t = Type(b);
        if (t == "windmill") return true;
        var n = b.Name ?? "";
        if (n.Length == 0 || MillNot().IsMatch(n) || !MillName().IsMatch(n)) return false;
        return Kinds.RingArea(b.Pts) <= 200 && t is not ("apartments" or "residential");
    }

    public static (Kind Kind, bool Landmark)? PlaceOf(Building b)
    {
        if (Registered(b) is { } reg) return (new Kind(reg.Kind, reg.Sub), reg.Landmark);
        if (IsMill(b)) return (new Kind("garage", "molen"), false);
        return PrayerByName(b) is { } pr ? (pr, false) : null;
    }

    public static bool AllowsLandmark(Building b) => PlaceOf(b) is { Landmark: true };

    /// <summary>The text of the info board, or null. Seed: the building seed.</summary>
    public static string? InfoFor(Building b, string kind, string? sub, uint seed)
    {
        if (Registered(b) is { } reg && reg.Kind == kind && reg.Sub == sub) return reg.Fact;
        if (kind == "kerk")
        {
            const string synagoge = "Een synagoge is het gebedshuis van de joodse gemeenschap. Het woord betekent ongeveer: plaats van samenkomst.";
            const string moskee = "Een moskee is het gebedshuis van moslims. Schoenen gaan er uit en de stilte blijft er in.";
            if (sub == "gebedshuis")
            {
                var n = b.Name ?? "";
                if (n.Contains("synagoge", StringComparison.OrdinalIgnoreCase)) return synagoge;
                if (n.Contains("moskee", StringComparison.OrdinalIgnoreCase)) return moskee;
                if (b.Type == "synagogue") return synagoge;
                if (b.Type == "mosque") return moskee;
                return "Een gebedshuis is een plek om tot rust te komen. Iedereen die respectvol binnenkomt, is welkom om rond te kijken.";
            }
            if (sub == "kapel") return "Een kapel is een kleine kerk. Hier past een stille groep, en meer dan een rij banken is niet nodig.";
            return ChurchFacts[seed % (uint)ChurchFacts.Length];
        }
        if (kind == "garage" && sub == "molen") return MillFacts[seed % (uint)MillFacts.Length];
        return kind == "publiek" && sub == "borg" ? Borg : null;
    }
}

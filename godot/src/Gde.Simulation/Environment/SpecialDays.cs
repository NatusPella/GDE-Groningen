namespace Gde.Environment;

public sealed partial record SpecialDay
{
    /// <summary>Taken over from game/js/calendar.js and regioleven.js; names and cards are in environment.nl.json.</summary>
    public static readonly IReadOnlyList<SpecialDay> All =
    [
        new("ontzet", 15, 15, 0, 10, "vlag", Open: true, HasCard: true),
        new("kei", 1, 4, 0, 6, "kei", Open: true, HasCard: true),
        new("noorderzon", 7, 17, 0, 7, "ster", Open: true, HasCard: true),
        new("kermis", 8, 17, 0, 8, "rad", Open: true, HasCard: true),
        new("bloemetjesmarkt", 30, 30, 0, 7, "bloem", Open: true, HasCard: true),
        new("suiker", 33, 33, 0, 5, "biet", Open: true, HasCard: true),
        new("laatstezomerdag", 40, 40, 0, 9, "zon", Open: true, HasCard: true),
        new("markt", 0, 0, 100, 1, "kraam", Open: true, HasCard: false),
        new("borgfeest", 36, 36, 0, 5, "ster", Open: false, HasCard: true),
        new("uithuizenkermis", 37, 38, 0, 6, "rad", Open: false, HasCard: true),
        new("jaarmarkt", 40, 40, 0, 5, "kraam", Open: false, HasCard: true),
        new("havenfeest", 43, 43, 0, 6, "vlag", Open: false, HasCard: true),
        new("trekkertrek", 44, 44, 0, 6, "trekker", Open: false, HasCard: true),
        new("zuidhornkermis", 44, 45, 0, 6, "rad", Open: false, HasCard: true),
        new("nienoord", 45, 45, 0, 5, "bloem", Open: false, HasCard: true),
        new("oogstfeest", 46, 48, 0, 6, "aar", Open: false, HasCard: true),
        new("oldambtkermis", 9, 10, 0, 6, "rad", Open: true, HasCard: true),
        new("stoomtrein", 49, 49, 0, 5, "trein", Open: false, HasCard: true),
        new("vesting", 51, 51, 0, 9, "vlag", Open: false, HasCard: true),
        new("beleg", 12, 12, 0, 9, "vlag", Open: true, HasCard: true),
        new("rv-havendag", 9, 9, 0, 5, "vlag", Open: true, HasCard: true),
        new("rv-brugdag", 3, 3, 0, 5, "kraam", Open: true, HasCard: true),
        new("rv-veendag", 10, 10, 0, 5, "aar", Open: true, HasCard: true),
        new("rv-aardappelmarkt", 23, 23, 0, 4, "kraam", Open: true, HasCard: true),
        new("rv-molendag", 17, 17, 0, 5, "aar", Open: true, HasCard: true),
        new("rv-ringrijden", 30, 30, 0, 5, "vlag", Open: true, HasCard: true),
        new("rv-dijkdag", 24, 24, 0, 4, "zon", Open: true, HasCard: true),
        new("rv-kanaaldag", 22, 22, 0, 5, "kraam", Open: true, HasCard: true),
        new("rv-garnalendag", 20, 20, 0, 5, "vlag", Open: true, HasCard: true),
        new("rv-wierdedag", 27, 27, 0, 4, "zon", Open: true, HasCard: true),
    ];
}

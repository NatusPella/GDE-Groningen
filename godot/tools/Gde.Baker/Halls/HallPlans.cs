using Gde.Baker.Interiors;

namespace Gde.Baker.Halls;

internal sealed record Style(int Wall, int Floor, int Ceil, bool Beams = false);

/// <summary>A room of a hand made hall: an oriented rectangle in the world.</summary>
internal sealed record Room(string Id, double Cx, double Cy, double Ux, double Uy, double Hl, double Hw, double H, Style Style)
{
    public string? Name { get; init; }
    public bool Door { get; init; }
    /// <summary>A roofed room with open sides: a parapet instead of walls, no lamps.</summary>
    public bool Covered { get; init; }
}

/// <summary>A piece of furniture of a plan, at (A, C) in its room.</summary>
internal sealed record Decor(string Kind, string Room)
{
    public double A { get; init; }
    public double C { get; init; }
    public double? Len { get; init; }
    public int Side { get; init; }
    public double W { get; init; }
    public double H { get; init; }
    public double R { get; init; }
    public double Wid { get; init; }
    public int Color { get; init; }
    public bool Pew { get; init; }
    public int Rows { get; init; }
    public int Cols { get; init; }
}

/// <summary>A text board on the wall side * Hw of a room.</summary>
internal sealed record WallSign(string Room, double A, int Side, double Y, double W, string[] Lines);

/// <summary>A hall of interieurplan.js: which building it is, its rooms, its furniture and its boards.</summary>
internal sealed record HallPlan(string Id, string? Landmark, string? Name, string? Type, Room[] Rooms, Decor[] Decor, WallSign[] Signs);

/// <summary>game/js/interieurplan.js and the rooms of game/js/museumplan.js. Names on signs are made up (AGENTS.md).</summary>
internal static class HallPlans
{
    private sealed record Frame(double Cx, double Cy, double Theta)
    {
        // a room in local metres: a along the long axis, c across it
        public Room Room(string id, double a, double c, double lenU, double lenV, double h, Style style, string? name = null, bool door = false)
        {
            double ux = Fdlibm.Cos(Theta), uy = Fdlibm.Sin(Theta);
            return new(id, Js.Round((Cx + a * ux - c * uy) * 100) / 100, Js.Round((Cy + a * uy + c * ux) * 100) / 100, ux, uy, lenU / 2, lenV / 2, h, style)
            {
                Name = name,
                Door = door,
            };
        }
    }

    private static readonly Style DoorStyle = new(0xd9d2c2, 0xb9b2a4, 0xd9d2c2);

    private static Decor Bank(string room, double a, double c, double len, bool pew = false) => new("bank", room) { A = a, C = c, Len = len, Pew = pew };
    private static Decor Balie(string room, double a, double c, double len) => new("balie", room) { A = a, C = c, Len = len };
    private static Decor Kast(string room, double a, int side, double len) => new("kast", room) { A = a, Side = side, Len = len };
    private static Decor Zuil(string room, double a, double c, double r, double h) => new("zuil", room) { A = a, C = c, R = r, H = h };
    private static Decor Kraam(string room, double a, double c, int color) => new("kraam", room) { A = a, C = c, Color = color };
    private static Decor Doek(string room, double a, int side, double w, double h, int color) => new("doek", room) { A = a, Side = side, W = w, H = h, Color = color };
    private static Decor Screen(string room, double a, int side, double w) => new("scherm", room) { A = a, Side = side, W = w };
    private static Decor Pad(string room, double a, double c, double len, double wid, int color) => new("pad", room) { A = a, C = c, Len = len, Wid = wid, Color = color };
    private static Decor Stoelen(string room, double a, double c, int rows, int cols) => new("stoelen", room) { A = a, C = c, Rows = rows, Cols = cols };
    private static Decor Orgel(string room, double a, int side) => new("orgel", room) { A = a, Side = side };
    private static Decor At(string kind, string room, double a, double c) => new(kind, room) { A = a, C = c };

    private static IEnumerable<Decor> Pillars(double[] along, double c, double r, double h) =>
        along.SelectMany(a => new[] { Zuil("schip", a, -c, r, h), Zuil("schip", a, c, r, h) });

    private static IEnumerable<Decor> Pews(string room, double[] along, double c, double len) =>
        along.SelectMany(a => new[] { Bank(room, a, -c, len, true), Bank(room, a, c, len, true) });

    private static WallSign Sign(string room, double a, int side, double y, double w, params string[] lines) => new(room, a, side, y, w, lines);

    public static readonly HallPlan[] All = [Forum(), Martinikerk(), AaKerk(), Korenbeurs(), Station(), Kathedraal(), Schouwburg(), Remonstrants(), Goudkantoor()];

    private static HallPlan Forum()
    {
        var f = new Frame(356.5, 57.74, -0.2033);
        return new("forum", "Forum Groningen", null, null,
        [
            f.Room("foyer", 0, 0, 34, 18, 3.4, new(0xdfe6ea, 0xc9c9c2, 0xf3f4f1), "Foyer"),
            f.Room("filmzaal", -25, -2, 16, 14, 3.4, new(0x2d2a3a, 0x4a2f3a, 0x1c1a24), "Filmzaal De Kiekdeuse"),
            f.Room("expo", 26, 4, 16, 18, 3.4, new(0xf1f1ee, 0xa9a59a, 0xf6f6f3), "Expo"),
            f.Room("leeszaal", 0, -11.3, 26, 4.6, 3.4, new(0xefe6d2, 0x9b7650, 0xf4f0e6), "Leeszaal"),
            f.Room("deurFilm", -17.2, -2, 3.2, 3.2, 2.8, DoorStyle, door: true),
            f.Room("deurLees", 0, -9.2, 3.2, 3.6, 2.8, DoorStyle, door: true),
            f.Room("deurExpo", 17, 4, 3.2, 3.2, 2.8, DoorStyle, door: true),
            f.Room("ingangZ", 10, 14.4, 4.4, 11, 3.0, DoorStyle, "Hoofdingang", true),
            f.Room("ingangO", 28, 16.4, 3.4, 7, 3.0, DoorStyle, "Ingang Expo", true),
        ],
        [
            Balie("foyer", -6, -4, 5), Bank("foyer", 8, -6, 2), Bank("foyer", -10, 5, 2), At("tafel", "foyer", 2, 4), At("plant", "foyer", 14, 6), At("plant", "foyer", -14, 6),
            Kast("leeszaal", -8, -1, 6), Kast("leeszaal", 5, -1, 6), At("tafel", "leeszaal", -6, 0.5), At("tafel", "leeszaal", 6, 0.5),
            Screen("filmzaal", -3, -1, 7), Stoelen("filmzaal", 2.5, 0, 4, 4),
            Doek("expo", -3, 1, 2.6, 1.6, 0x4f7fa8), Doek("expo", 2.4, 1, 2.2, 1.4, 0xd6a53a), Doek("expo", 0, -1, 3.0, 1.5, 0x6a9f55), Bank("expo", 0, 0, 2),
        ],
        [
            Sign("foyer", 4, -1, 2.5, 4.4, "FORUM GRONINGEN", "Foyer · Balie · Terras"),
            Sign("foyer", -6, 1, 2.5, 4.4, "SINDS 2019 OPEN", "Bieb, film en expo onder één dak"),
            Sign("leeszaal", 0, -1, 2.5, 3.2, "LEESZAAL", "Stilte alsjeblieft"),
            Sign("filmzaal", 0, 1, 2.3, 3.2, "FILMZAAL", "De Kiekdeuse"),
            Sign("expo", 0, 1, 2.5, 3.6, "EXPO", "Zomer in Grunn"),
        ]);
    }

    private static HallPlan Martinikerk()
    {
        var f = new Frame(258.78, -7.45, 2.7099);
        var church = new Style(0xd8cdb2, 0x8f8a80, 0x4a3524, true);
        return new("martinikerk", "Martinikerk", null, null,
        [
            f.Room("schip", 0, 0, 46, 24, 14, church, "Schip"),
            f.Room("koor", -28.5, 0, 13, 11, 13, church with { Floor = 0x7b756a }, "Koor"),
            f.Room("torenhal", 30, 0, 16, 12, 12, church with { Wall = 0xc9bd9f }, "Torenhal"),
            f.Room("portaalZ", 8, 13.4, 4.4, 7, 4.5, DoorStyle, "Zuidportaal", true),
            f.Room("portaalN", -8, -13.2, 4.4, 7.4, 4.5, DoorStyle, "Noordportaal", true),
        ],
        [
            .. Pillars([-14, -10, -6, -2, 2, 6, 10, 14], 6, 0.55, 13),
            Pad("schip", 0, 0, 44, 1.6, 0x7a2a2a),
            .. Pews("schip", [-13.5, -11.5, -9.5, -4.5, -2.5, -0.5, 1.5, 3.5, 10.5, 12.5, 14.5], 2.9, 3.4),
            At("altaar", "koor", -4.5, 0), At("kansel", "schip", -12, 5.6), Orgel("torenhal", 7.4, 0), At("vont", "torenhal", -2, 0),
            At("kaars", "koor", -3, -3), At("kaars", "koor", -3, 3),
        ],
        [
            Sign("torenhal", 0, -1, 2.6, 3.4, "MARTINIKERK", "Open kerk · Stilte graag"),
            Sign("torenhal", 0, 1, 2.6, 3.4, "MARTINITOREN", "Bijna honderd meter hoog"),
            Sign("portaalZ", 0, -1, 3.1, 2.2, "INGANG", "Zuidportaal"),
        ]);
    }

    private static HallPlan AaKerk()
    {
        var f = new Frame(-170.81, 340.25, -0.3293 + Math.PI);
        var church = new Style(0xe0d6bd, 0x96907f, 0x4a3524, true);
        return new("aakerk", "Der Aa-kerk", null, "church",
        [
            f.Room("schip", -3, 0, 36, 24, 12, church, "Schip"),
            f.Room("koor", -25.5, 0, 11, 11, 11, church with { Floor = 0x80796a }, "Koor"),
            f.Room("torenhal", 21.5, 0, 14, 12, 11, church with { Wall = 0xcfc3a5 }, "Torenhal"),
            f.Room("portaalZ", -8, -15.25, 4.4, 8, 4.2, DoorStyle, "Zuidportaal", true),
            f.Room("portaalN", 11.5, 14.2, 4.4, 5.5, 4.2, DoorStyle, "Noordportaal", true),
        ],
        [
            .. Pillars([-14, -9, -4, 1, 6, 11], 5.5, 0.5, 11.5),
            Pad("schip", 0, 0, 34, 1.4, 0x2f4f7a),
            .. Pews("schip", [-12, -8, -4, 0, 4, 8], 2.8, 1.0),
            At("altaar", "koor", -3, 0), At("kansel", "schip", -10, 5.6), At("vont", "torenhal", -1, 0),
            At("kaars", "koor", -2, -3), At("kaars", "koor", -2, 3), At("tafel", "torenhal", 3, -3),
        ],
        [
            Sign("torenhal", 0, -1, 2.6, 3.4, "DER AA-KERK", "Verhalenavond op donderdag"),
            Sign("portaalZ", 0, -1, 3.0, 2.2, "INGANG", "Zuidportaal"),
        ]);
    }

    private static HallPlan Korenbeurs()
    {
        var f = new Frame(-105.49, 311.26, 2.6992);
        int[] near = [0xd9812b, 0x5f8f4a, 0x3d6fa5, 0xc94a4a, 0xe0b73a], far = [0x3d6fa5, 0xc94a4a, 0xe0b73a, 0xd9812b, 0x5f8f4a];
        double[] along = [-12, -6, 0, 6, 12];
        return new("korenbeurs", null, "Korenbeurs", null,
        [
            f.Room("voorhal", -23, 0, 12, 20, 7, new(0xe3d3b6, 0xa89f8d, 0xf0e8d6), "Voorhal"),
            f.Room("beurshal", 5.5, 0, 34, 20, 9, new(0xc98f78, 0x9a8a72, 0xdfe8ea), "Beurshal"),
            f.Room("deurHal", -14.25, 0, 5.9, 4.4, 4.2, DoorStyle, door: true),
            f.Room("ingang", -30.2, 0, 3.4, 4.4, 3.6, DoorStyle, "Zuilengang", true),
        ],
        [
            Zuil("voorhal", -3, -5, 0.45, 6.8), Zuil("voorhal", -3, 5, 0.45, 6.8), Balie("voorhal", -1, -8, 4), Bank("voorhal", -5, 8.6, 2),
            .. along.SelectMany((a, i) => new[] { Kraam("beurshal", a, -6.5, near[i]), Kraam("beurshal", a, 6.5, far[i]) }),
            At("tafel", "beurshal", -3, 0), At("tafel", "beurshal", 9, 0), Bank("beurshal", 3, 0, 2),
        ],
        [
            Sign("voorhal", 0, -1, 4.6, 5.2, "KORENBEURS", "Zomermarkt · Graanhandel Van der Stroop"),
            Sign("beurshal", 0, 1, 5.6, 5.2, "BEURSHAL", "Kraam Wiebelwerk · Streekproducten"),
        ]);
    }

    private static HallPlan Station()
    {
        var f = new Frame(-46.94, 952.82, -0.068);
        return new("hoofdstation", "Hoofdstation Groningen", null, null,
        [
            f.Room("stationshal", 0, 1, 26, 16, 9, new(0xd8d2c0, 0xaaa699, 0xe9e6da), "Stationshal"),
            f.Room("wachtruimte", -22, 4, 18, 8, 5, new(0xcfd6d4, 0x8e9a98, 0xe6eae8), "Wachtruimte"),
            f.Room("kiosken", 22, 4, 18, 8, 5, new(0xe6d9b8, 0xa6a094, 0xf0eadb), "Kioskengang"),
            f.Room("deurWacht", -12.5, 4, 4, 4, 3.2, DoorStyle, door: true),
            f.Room("deurKiosk", 12.5, 4, 4, 4, 3.2, DoorStyle, door: true),
            f.Room("ingangN", 0, 9.4, 5, 3.6, 3.6, DoorStyle, "Stadszijde", true),
            f.Room("ingangZ", 0, -8.8, 5, 4.4, 3.6, DoorStyle, "Perronzijde", true),
        ],
        [
            Balie("stationshal", -7, 4, 7), Screen("stationshal", 6, 1, 8), Bank("stationshal", 8, -3, 2.4), Bank("stationshal", 11, -3, 2.4),
            Zuil("stationshal", -10, -5, 0.4, 8.8), Zuil("stationshal", 10, 5, 0.4, 8.8), At("plant", "stationshal", -11.2, 6.4),
            Bank("wachtruimte", -4, 0, 2.4), Bank("wachtruimte", 2, 0, 2.4), Bank("wachtruimte", 8, 0, 2.4), Screen("wachtruimte", -4, 1, 4),
            Kraam("kiosken", -5, -2, 0xd9812b), Kraam("kiosken", 0, -2, 0x3d6fa5), Kraam("kiosken", 5, -2, 0x5f8f4a), At("tafel", "kiosken", 0, 2),
        ],
        [
            Sign("stationshal", 0, 1, 6.4, 6, "HOOFDSTATION GRONINGEN", "Loketten · Reisinformatie"),
            Sign("wachtruimte", 0, -1, 3.4, 3.2, "WACHTRUIMTE", "Trein vertraagd? Neem een kopje"),
            Sign("stationshal", 0, -1, 6.4, 6, "HET STATIONSGEBOUW", "Dateert uit 1896"),
            Sign("kiosken", 0, -1, 3.4, 3.6, "KIOSKEN", "Broodjes van Wiebelwerk"),
        ]);
    }

    private static HallPlan Kathedraal()
    {
        var f = new Frame(532.64, 504.08, 4.1244);
        var church = new Style(0xddd2b8, 0x8c877c, 0x4a3524, true);
        return new("jozefkathedraal", null, "Sint-Jozefkathedraal", null,
        [
            f.Room("koor", -19, -6, 12, 12, 13, church with { Floor = 0x77716a }, "Koor"),
            f.Room("schip", -4, -4.5, 22, 17, 15, church, "Schip"),
            f.Room("dwarsschip", 12, 0, 12, 26, 14, church, "Dwarsschip"),
            f.Room("torenhal", 19.5, 8, 5, 5.8, 12, church with { Wall = 0xc9bd9f }, "Torenhal"),
            f.Room("portaalZ", 12, 14.8, 4.4, 4.6, 4.6, DoorStyle, "Zuidportaal", true),
            f.Room("portaalN", 0, -14.8, 4.4, 4.6, 4.6, DoorStyle, "Noordportaal", true),
        ],
        [
            .. Pillars([-9, -4, 1, 6], 6.5, 0.55, 14),
            Pad("schip", 0, 0, 20, 1.6, 0x6a2030),
            .. Pews("schip", [-9, -5, -1, 3], 3, 1.1),
            At("altaar", "koor", -3.5, 0), At("kansel", "schip", -8, 7.4), Orgel("torenhal", 2, 0), At("vont", "torenhal", -1, 0),
            At("kaars", "dwarsschip", -1, -9), At("kaars", "dwarsschip", -1, 9), At("kaars", "koor", -2, -3), At("kaars", "koor", -2, 3),
        ],
        [
            Sign("torenhal", 0, -1, 2.8, 3.2, "SINT-JOZEFKATHEDRAAL", "Open kerk · Kaarsje opsteken kan"),
            Sign("portaalZ", 0, -1, 3.2, 2.2, "INGANG", "Zuidportaal"),
        ]);
    }

    private static HallPlan Schouwburg()
    {
        var f = new Frame(466.78, -157.22, -0.5757);
        return new("schouwburg", null, "Stadsschouwburg", null,
        [
            f.Room("zaal", -8, 0, 28, 24, 12, new(0x4a2a30, 0x5a3a3a, 0x2c1a1e), "Zaal"),
            f.Room("foyer", 19, -2.5, 12, 15, 5, new(0xe9dcc2, 0xa89878, 0xf2eadb), "Foyer"),
            f.Room("deurZaal", 9.5, -2.5, 8, 4, 3.2, DoorStyle, door: true),
            f.Room("ingang", 19, -11.4, 4.4, 4.4, 3.4, DoorStyle, "Hoofdingang", true),
            f.Room("ingangZij", -8, 13.4, 4, 4.4, 3.2, DoorStyle, "Artiesteningang", true),
        ],
        [
            Pad("zaal", -11, 0, 6, 20, 0x2a1a14), Doek("zaal", -12, -1, 6, 6, 0x8a1f2d), Doek("zaal", -12, 1, 4, 5, 0x8a1f2d),
            Stoelen("zaal", -5, 0, 5, 6), Stoelen("zaal", 4, 0, 3, 6), Balie("foyer", 1, 4, 5), At("tafel", "foyer", -2, -2), At("tafel", "foyer", 3, -4),
            At("plant", "foyer", -4, 5), At("plant", "foyer", 4, 5),
        ],
        [
            Sign("foyer", 0, 1, 3.6, 4.4, "STADSSCHOUWBURG", "Vanavond: De Kikkerkoning"),
            Sign("zaal", 0, -1, 5.5, 3.4, "ZAAL", "Telefoons uit, lichten dimmen"),
        ]);
    }

    private static HallPlan Remonstrants()
    {
        var f = new Frame(183.73, 659.92, -1.9177);
        return new("remonstrants", null, "Remonstrantse Kerk", null,
        [
            f.Room("kerkzaal", -2, 4.5, 18, 12, 8, new(0xe9e1cc, 0x9a8566, 0x4a3524, true), "Kerkzaal"),
            f.Room("bijzaal", 8.5, 4, 5.5, 8, 4, new(0xefe6d2, 0xa9a08c, 0x4a3524, true), "Bijzaal"),
            f.Room("deurZij", 0, -2.8, 3, 4.8, 3.2, DoorStyle, "Ingang", true),
            f.Room("deurTuin", 2, 11.6, 3, 3.4, 3.2, DoorStyle, "Tuindeur", true),
        ],
        [
            .. Pews("kerkzaal", [-5, -2, 1, 4, 7], 3, 1.1),
            At("kansel", "kerkzaal", -8.5, 0), Orgel("kerkzaal", 8, 1), At("tafel", "bijzaal", 0, 0), At("plant", "bijzaal", 2, 3),
        ],
        [Sign("kerkzaal", 0, -1, 2.6, 3.2, "REMONSTRANTSE KERK", "Koffie na de dienst")]);
    }

    private static HallPlan Goudkantoor()
    {
        var f = new Frame(86.43, 111.28, 2.6286);
        return new("goudkantoor", "Goudkantoor", null, null,
        [
            f.Room("winkel", 0, 0, 7, 6.4, 3.6, new(0xe3cfa6, 0x9b7650, 0xefe3c6), "Streekwinkel"),
            f.Room("deurGoud", 0, 4.1, 2.4, 3, 2.8, DoorStyle, "Ingang", true),
        ],
        [Balie("winkel", -1, -2.2, 3), Kast("winkel", 0, -1, 5), At("tafel", "winkel", 1.5, 1)],
        [Sign("winkel", 0, 1, 2.7, 2.4, "GOUDKANTOOR", "Streekwinkel De Gouden Kruik")]);
    }

    // ------------------------------------------------------------------ the Groninger Museum (museumplan.js, museum3d.js STYLE)

    private const double MuseumAngle = -0.0806;

    private static Room Museum(string id, double cx, double cy, double lenU, double lenV, double h, int wall, int floor, int ceil, string? name = null, bool covered = false) =>
        new(id, cx, cy, Fdlibm.Cos(MuseumAngle), Fdlibm.Sin(MuseumAngle), lenU / 2, lenV / 2, h, new(wall, floor, ceil)) { Name = name, Covered = covered };

    public static readonly Room[] MuseumRooms =
    [
        Museum("noord", 62.44, 786.8, 4.2, 15.4, 4.0, 0xe7b7a8, 0x6a6e72, 0xf0e6dc, "Fietspassage", true),
        Museum("atrium", 64.82, 803.57, 6.0, 20.4, 4.4, 0xf1e3c8, 0xcfc8bb, 0xe9eef2, "Atrium"),
        Museum("atriumW", 61.92, 803.62, 2.4, 12.0, 4.4, 0xf1e3c8, 0xcfc8bb, 0xe9eef2, "Atrium"),
        Museum("zuid", 64.4, 820.49, 4.0, 15.4, 4.0, 0xe7b7a8, 0x6a6e72, 0xf0e6dc, "Fietspassage", true),
        Museum("gang", 72.33, 802.74, 10.2, 3.2, 3.4, 0xcdb9df, 0xcfc8bb, 0xf2efe8, "Entree"),
        Museum("entreehal", 86.25, 802.11, 19.0, 9.6, 6.0, 0xf2d56b, 0xd8d2c4, 0xf6f1e4, "Entreehal"),
        Museum("zaal1", 84.4, 787.04, 11.6, 16.0, 4.8, 0xeeeae2, 0x9b7650, 0xf4f2ee, "Zaal 1"),
        Museum("zaal3", 86.59, 816.6, 10.6, 15.6, 4.8, 0x7e2a2a, 0x5e4432, 0x2b2522, "Zaal 3"),
        Museum("deur1", 83.95, 796.41, 2.4, 3.2, 3.0, 0xe8e2d6, 0xcfc8bb, 0xe8e2d6),
        Museum("deur3", 85.14, 807.77, 2.4, 3.2, 3.0, 0xe8e2d6, 0xcfc8bb, 0xe8e2d6),
        Museum("achterdeur", 71.54, 785.24, 15.6, 2.2, 3.0, 0xb9b3a8, 0x8d8a84, 0xd9d4ca, "Achteringang"),
    ];
}

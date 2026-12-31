using System.Text.Json;

namespace Gde.Baker.Interiors;

/// <summary>A place in the world: a shop or another business (facilities.json and shopplaces.json). Kind is the facility
/// kind (OSM), Wk the shop type of the window kit.</summary>
internal sealed record Place(double X, double Y, string Kind, string? Wk);

/// <summary>Which place lies in which building: facilities.js (only what decides kind and position), interiorspots.js and
/// shopspots.js. Names are left out: the interiors do not use them.</summary>
internal sealed class Spots
{
    private const double Cell = 32;

    // shopbind.js: FACILITY_KIND and REPLACED_KINDS
    private static readonly Dictionary<string, string> FacilityKind = new(StringComparer.Ordinal)
    {
        ["supermarkt"] = "supermarket", ["bakker"] = "bakery", ["slager"] = "butcher", ["snackbar"] = "snack", ["kleding"] = "clothes",
        ["fietsen"] = "bicycle", ["bloemist"] = "florist", ["kapper"] = "hairdresser", ["elektronica"] = "electronics",
        ["tweedehands"] = "second_hand", ["souvenir"] = "gift", ["kiosk"] = "tobacco", ["restaurant"] = "horeca", ["cafe"] = "horeca", ["kroeg"] = "horeca",
    };

    private static readonly HashSet<string> Replaced = new(StringComparer.Ordinal)
    {
        "supermarket", "convenience", "clothes", "shoes", "hairdresser", "beauty", "bicycle", "craft_bicycle", "tobacco", "newsagent", "kiosk",
        "second_hand", "pawnbroker", "variety_store", "furniture", "paint", "bakery", "butcher", "horeca", "snack", "fastfood",
    };

    // shopspots.js: KIT_OF_FACILITY
    private static readonly Dictionary<string, string> KitOfFacility = new(StringComparer.Ordinal)
    {
        ["supermarket"] = "supermarkt", ["convenience"] = "supermarkt", ["bakery"] = "bakker", ["butcher"] = "slager",
        ["snack"] = "snackbar", ["fastfood"] = "snackbar", ["clothes"] = "kleding", ["shoes"] = "kleding",
        ["bicycle"] = "fietsen", ["craft_bicycle"] = "fietsen", ["florist"] = "bloemist", ["hairdresser"] = "kapper", ["beauty"] = "kapper",
        ["electronics"] = "elektronica", ["paint"] = "elektronica", ["second_hand"] = "tweedehands", ["pawnbroker"] = "tweedehands",
        ["variety_store"] = "tweedehands", ["furniture"] = "tweedehands", ["gift"] = "souvenir",
        ["tobacco"] = "kiosk", ["newsagent"] = "kiosk", ["kiosk"] = "kiosk",
    };

    private readonly Dictionary<(long, long), List<(Place Place, Kind Kind)>> _kinds = [];
    private readonly Dictionary<(long, long), List<(Place Place, string? Type)>> _shops = [], _other = [];

    /// <summary>All places, in the order of FAC.all.</summary>
    public IReadOnlyList<Place> All { get; }

    /// <param name="gameDir">The folder game/: stad.json (the city bounds); the places are read from data-src beside it.</param>
    /// <param name="built">The tiles of the world that are built from OSM (flag 4 in its index).</param>
    public Spots(string gameDir, IReadOnlySet<string> built)
    {
        JsonDocument Read(string name) => JsonDocument.Parse(File.ReadAllBytes(DataSrc.Shared(gameDir, name)));
        using var city = Read("stad.json");
        var bounds = city.RootElement.GetProperty("meta").GetProperty("bounds").EnumerateArray().Select(v => v.GetDouble()).ToArray();
        bool InCity(Pt p) => p.X > bounds[0] && p.X < bounds[2] && p.Y > bounds[1] && p.Y < bounds[3];
        bool InWorld(Pt p) => InCity(p) || built.Contains($"{234 + (int)Math.Floor((p.X - 330) / 1000)}_{581 - (int)Math.Floor((p.Y - 75) / 1000)}");

        var all = new List<(Place Place, bool City)>();
        using var facilities = JsonDocument.Parse(File.ReadAllBytes(DataSrc.Place(gameDir, "facilities.json")));
        var kinds = facilities.RootElement.GetProperty("kinds").EnumerateArray().Select(k => k.GetString()!).ToArray();
        foreach (var r in facilities.RootElement.GetProperty("f").EnumerateArray())
        {
            var p = WgsToWorld(r[1].GetDouble(), r[2].GetDouble());
            if (InWorld(p)) all.Add((new Place(p.X, p.Y, kinds[r[0].GetInt32()], null), InCity(p)));
        }

        using var shops = JsonDocument.Parse(File.ReadAllBytes(DataSrc.Place(gameDir, "shopplaces.json")));
        var types = shops.RootElement.GetProperty("types").EnumerateArray().Select(k => k.GetString()!).ToArray();
        var seen = new HashSet<string>(StringComparer.Ordinal);
        var rows = new List<(Place, bool)>();
        foreach (var tile in shops.RootElement.GetProperty("tiles").EnumerateObject())
            foreach (var r in tile.Value.EnumerateArray())
            {
                var p = WgsToWorld(r[0].GetDouble(), r[1].GetDouble());
                var type = types[r[2].GetInt32()];
                if (!FacilityKind.TryGetValue(type, out var kind)) continue;
                var key = $"{kind}|{Js.Num(Js.Round(p.X / 4))}|{Js.Num(Js.Round(p.Y / 4))}";
                if (seen.Contains(key) || !InWorld(p) || InCity(p)) continue;
                seen.Add(key);
                rows.Add((new Place(p.X, p.Y, kind, type), false));
            }
        if (rows.Count > 0)
        {
            all.RemoveAll(f => !f.City && Replaced.Contains(f.Place.Kind));
            all.AddRange(rows);
        }
        All = all.Select(f => f.Place).ToArray();

        foreach (var f in All)
        {
            var ks = Kinds.OfFacility(f.Kind, f.Wk);
            if (ks is { } k) Add(_kinds, f, (f, k));
            var type = f.Wk is not null && Kinds.ShopKinds.Contains(f.Wk) ? f.Wk : KitOfFacility.GetValueOrDefault(f.Kind);
            if (type is not null)
            {
                if (Kinds.ShopKinds.Contains(type)) Add(_shops, f, (f, type));
            }
            else if (ks is not null) Add(_other, f, (f, (string?)null));
        }
    }

    private static void Add<T>(Dictionary<(long, long), List<T>> grid, Place p, T item)
    {
        var key = ((long)Math.Floor(p.X / Cell), (long)Math.Floor(p.Y / Cell));
        if (!grid.TryGetValue(key, out var list)) grid[key] = list = [];
        list.Add(item);
    }

    private static IEnumerable<T> Near<T>(Dictionary<(long, long), List<T>> grid, (double X0, double Y0, double X1, double Y1) b, double pad)
    {
        for (var cx = (long)Math.Floor((b.X0 - pad) / Cell); cx <= (long)Math.Floor((b.X1 + pad) / Cell); cx++)
            for (var cy = (long)Math.Floor((b.Y0 - pad) / Cell); cy <= (long)Math.Floor((b.Y1 + pad) / Cell); cy++)
                if (grid.TryGetValue((cx, cy), out var list))
                    foreach (var item in list) yield return item;
    }

    private static (double X0, double Y0, double X1, double Y1) Bounds(IReadOnlyList<Pt> ring) =>
        (ring.Min(p => p.X), ring.Min(p => p.Y), ring.Max(p => p.X), ring.Max(p => p.Y));

    /// <summary>interiorspots.js spotFor: the business in the footprint, or within reach of the front edge.</summary>
    public Kind? SpotFor(IReadOnlyList<Pt> pts, Edge? edge, double reach = 4)
    {
        var ring = HallFinder.OpenRing(pts);
        if (ring.Count < 3) return null;
        Kind? best = null;
        var bd = double.PositiveInfinity;
        foreach (var (s, kind) in Near(_kinds, Bounds(ring), reach))
        {
            var inside = Inside(s.X, s.Y, ring);
            var d = inside ? 0 : DistToRing(s.X, s.Y, ring);
            if (!inside && d > reach) continue;
            if (!inside && edge is { } e)
            {
                var t = Math.Max(0, Math.Min(e.Len, (s.X - e.Ax) * e.Tx + (s.Y - e.Ay) * e.Ty));
                d = Js.Hypot(s.X - (e.Ax + e.Tx * t), s.Y - (e.Ay + e.Ty * t));
                if (d > reach) continue;
            }
            if (d < bd) (bd, best) = (d, kind);
        }
        return best;
    }

    /// <summary>shopspots.js shopSpotFor: the shop type of a building, for the facade. front is the edge of the front wall
    /// from a to b. An edge without a second point (b.entrance) gives NaN there, as in the script: then nothing outside the
    /// footprint counts.</summary>
    public string? ShopTypeFor(IReadOnlyList<Pt> ring, (Pt A, Pt B)? front, double reach = 4)
    {
        if (ring.Count < 3) return null;
        var box = Bounds(ring);
        var pad = Math.Max(reach, 1);
        string? best = null;
        var bd = double.PositiveInfinity;
        foreach (var (s, type) in Near(_shops, box, pad))
        {
            if (s.X < box.X0 - pad || s.X > box.X1 + pad || s.Y < box.Y0 - pad || s.Y > box.Y1 + pad) continue;
            var inside = Inside(s.X, s.Y, ring);
            var d = inside ? 0 : DistToRing(s.X, s.Y, ring);
            if (!inside && d > reach) continue;
            if (!inside && front is var (a, b))
            {
                double dx = b.X - a.X, dy = b.Y - a.Y, l2 = dx * dx + dy * dy;
                if (l2 == 0 || double.IsNaN(l2)) l2 = 1;
                var t = Math.Max(0, Math.Min(1, ((s.X - a.X) * dx + (s.Y - a.Y) * dy) / l2));
                d = Js.Hypot(s.X - (a.X + t * dx), s.Y - (a.Y + t * dy));
                if (d > reach) continue;
            }
            if (d < bd) (bd, best) = (d, type);
        }
        return best;
    }

    /// <summary>shopspots.js placePointFor: the point of the nearest business, to put the door on that side.</summary>
    public Pt? PlacePointFor(IReadOnlyList<Pt> ring, double reach = 6)
    {
        if (ring.Count < 3) return null;
        var box = Bounds(ring);
        Pt? best = null;
        var bd = double.PositiveInfinity;
        foreach (var (s, _) in Near(_shops, box, reach).Concat(Near(_other, box, reach)))
        {
            if (s.X < box.X0 - reach || s.X > box.X1 + reach || s.Y < box.Y0 - reach || s.Y > box.Y1 + reach) continue;
            var d = Inside(s.X, s.Y, ring) ? 0 : DistToRing(s.X, s.Y, ring);
            if (d <= reach && d < bd) (bd, best) = (d, new Pt(s.X, s.Y));
        }
        return best;
    }

    private static bool Inside(double x, double y, IReadOnlyList<Pt> ring)
    {
        var inside = false;
        for (int i = 0, j = ring.Count - 1; i < ring.Count; j = i++)
        {
            var (a, b) = (ring[i], ring[j]);
            if ((a.Y > y) != (b.Y > y) && x < (b.X - a.X) * (y - a.Y) / (b.Y - a.Y) + a.X) inside = !inside;
        }
        return inside;
    }

    private static double DistToRing(double x, double y, IReadOnlyList<Pt> ring)
    {
        var d = double.PositiveInfinity;
        for (int i = 0, j = ring.Count - 1; i < ring.Count; j = i++)
        {
            var (a, b) = (ring[j], ring[i]);
            double dx = b.X - a.X, dy = b.Y - a.Y, l2 = dx * dx + dy * dy;
            var t = l2 != 0 ? Math.Max(0, Math.Min(1, ((x - a.X) * dx + (y - a.Y) * dy) / l2)) : 0;
            d = Math.Min(d, Js.Hypot(x - (a.X + t * dx), y - (a.Y + t * dy)));
        }
        return d;
    }

    // rdnew.js wgsToWorld, in the order of operations of the script
    private static Pt WgsToWorld(double lat, double lon)
    {
        double dp = 0.36 * (lat - 52.15517440), dl = 0.36 * (lon - 5.38720621);
        double dp2 = dp * dp, dp3 = dp2 * dp, dp4 = dp3 * dp;
        double dl2 = dl * dl, dl3 = dl2 * dl, dl4 = dl3 * dl;
        var x = 155000 + (190094.945 * dl + -11832.228 * dp * dl + -114.221 * dp2 * dl + -32.391 * dl3
            + -0.705 * dp + -2.340 * dp3 * dl + -0.608 * dp * dl3 + -0.008 * dl2 + 0.148 * dp2 * dl3);
        var y = 463000 + (309056.544 * dp + 3638.893 * dl2 + 73.077 * dp2 + -157.984 * dp * dl2
            + 59.788 * dp3 + 0.433 * dl + -6.439 * dp2 * dl2 + -0.032 * dp * dl + 0.092 * dl4 + -0.054 * dp * dl4);
        return new Pt(x - 233670, 582075 - y);
    }
}

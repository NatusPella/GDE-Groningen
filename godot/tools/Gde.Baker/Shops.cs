using System.Text.Json;
using System.Text.Json.Nodes;

namespace Gde.Baker;

/// <summary>
/// Which shop stands where and what it is called: game/js/facilities.js (initFacilities, initShopPlaces) and
/// shopspots.js (spotsFrom). The names are the invented ones: names in the map data are never read.
/// </summary>
internal static class Shops
{
    // OpenStreetMap kind -> shop type; restaurants and cafes have none
    private static readonly Dictionary<string, string> KitOfFacility = new()
    {
        ["supermarket"] = "supermarkt", ["convenience"] = "supermarkt", ["bakery"] = "bakker", ["butcher"] = "slager",
        ["snack"] = "snackbar", ["fastfood"] = "snackbar", ["clothes"] = "kleding", ["shoes"] = "kleding",
        ["bicycle"] = "fietsen", ["craft_bicycle"] = "fietsen", ["florist"] = "bloemist", ["hairdresser"] = "kapper", ["beauty"] = "kapper",
        ["electronics"] = "elektronica", ["paint"] = "elektronica", ["second_hand"] = "tweedehands", ["pawnbroker"] = "tweedehands",
        ["variety_store"] = "tweedehands", ["furniture"] = "tweedehands", ["gift"] = "souvenir",
        ["tobacco"] = "kiosk", ["newsagent"] = "kiosk", ["kiosk"] = "kiosk",
    };

    // shopbind.js: the type of shopplaces.json -> the kind the game knows it by
    private static readonly Dictionary<string, string> FacilityKind = new()
    {
        ["supermarkt"] = "supermarket", ["bakker"] = "bakery", ["slager"] = "butcher", ["snackbar"] = "snack", ["kleding"] = "clothes",
        ["fietsen"] = "bicycle", ["bloemist"] = "florist", ["kapper"] = "hairdresser", ["elektronica"] = "electronics",
        ["tweedehands"] = "second_hand", ["souvenir"] = "gift", ["kiosk"] = "tobacco", ["restaurant"] = "horeca", ["cafe"] = "horeca", ["kroeg"] = "horeca",
    };

    private static readonly HashSet<string> Replaced = ["supermarket", "convenience", "clothes", "shoes", "hairdresser", "beauty", "bicycle",
        "craft_bicycle", "tobacco", "newsagent", "kiosk", "second_hand", "pawnbroker", "variety_store", "furniture", "paint", "bakery",
        "butcher", "horeca", "snack", "fastfood"];

    private sealed record Spot(string Kind, double X, double Y, string? Type, bool City, string Own = "");

    /// <param name="built">Whether the point lies in the built world.</param>
    /// <param name="bounds">The city map (meta.bounds).</param>
    /// <param name="kinds">data-src/scenery/shop-kinds.json: the shop types in order, with their invented name parts.</param>
    public static JsonArray List(string game, double[] bounds, Func<double, double, bool> built, JsonArray kinds)
    {
        var names = kinds.ToDictionary(k => (string)k!["kind"]!, k => k!["names"]!.AsArray().Select(a => a!.AsArray().Select(n => (string)n!).ToArray()).ToArray());
        bool InCity(double x, double y) => x > bounds[0] && x < bounds[2] && y > bounds[1] && y < bounds[3];

        var all = new List<Spot>();
        using (var json = JsonDocument.Parse(File.ReadAllBytes(DataSrc.Place(game, "facilities.json"))))
        {
            var root = json.RootElement;
            var kindNames = root.GetProperty("kinds").EnumerateArray().Select(k => k.GetString()!).ToArray();
            foreach (var r in root.GetProperty("f").EnumerateArray())
            {
                var (x, y) = RdNew.ToWorld(r[1].GetDouble(), r[2].GetDouble());
                if (!built(x, y)) continue;
                var kind = kindNames[r[0].GetInt32()];
                all.Add(new Spot(kind, x, y, KitOfFacility.GetValueOrDefault(kind), InCity(x, y)));
            }
        }

        var places = DataSrc.Place(game, "shopplaces.json");
        if (File.Exists(places))
        {
            using var json = JsonDocument.Parse(File.ReadAllBytes(places));
            var root = json.RootElement;
            var types = root.GetProperty("types").EnumerateArray().Select(t => t.GetString()!).ToArray();
            var seen = new HashSet<string>();
            var rows = new List<Spot>();
            foreach (var tile in root.GetProperty("tiles").EnumerateObject())
                foreach (var r in tile.Value.EnumerateArray())
                {
                    var (x, y) = RdNew.ToWorld(r[0].GetDouble(), r[1].GetDouble());
                    var type = types[r[2].GetInt32()];
                    if (!FacilityKind.TryGetValue(type, out var kind)) continue;
                    var key = $"{kind}|{JsMath.Round(x / 4)}|{JsMath.Round(y / 4)}";
                    if (seen.Contains(key) || !built(x, y) || InCity(x, y)) continue;
                    seen.Add(key);
                    rows.Add(new Spot(kind, x, y, names.ContainsKey(type) ? type : KitOfFacility.GetValueOrDefault(kind), false, r[3].GetString() ?? ""));
                }
            // they take the place of the same kinds of facilities.json out of town
            if (rows.Count > 0)
            {
                all.RemoveAll(f => !f.City && Replaced.Contains(f.Kind));
                all.AddRange(rows);
            }
        }

        // a place of shopplaces.json brings its invented name, any other gets one that follows from the spot
        var result = new JsonArray();
        foreach (var f in all)
        {
            if (f.Type is null) continue;
            result.Add((JsonNode)new JsonArray(Round(f.X), Round(f.Y), f.Type, f.Own.Length > 0 ? f.Own : Name(names[f.Type], Seed($"{Whole(f.X)}|{Whole(f.Y)}"))));
        }
        return result;
    }

    private static double Round(double v) => JsMath.Round(v * 100) / 100;
    private static long Whole(double v) => (long)JsMath.Round(v);

    // shopbind.js seedOf
    private static double Seed(string key)
    {
        var h = 2166136261u;
        foreach (var c in key) h = unchecked((h ^ c) * 16777619u);
        return h % 100000;
    }

    // winkelkit.js winkelNaam with rng.js hash2
    private static string Name(string[][] parts, double seed)
    {
        static double Hash(double a, double b)
        {
            var h = Math.Sin(a * 127.1 + b * 311.7) * 43758.5453;
            return h - Math.Floor(h);
        }
        return $"{parts[0][(int)Math.Floor(Hash(seed, 6) * parts[0].Length)]} {parts[1][(int)Math.Floor(Hash(seed, 7) * parts[1].Length)]}";
    }
}

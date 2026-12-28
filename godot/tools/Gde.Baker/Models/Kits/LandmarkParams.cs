using System.Globalization;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;

namespace Gde.Baker.Models.Kits;

/// <summary>
/// landmarkParams of landmarkkit.js for the tile buildings a kit fits: the parameters as the same record the province's inputs hold.
/// </summary>
internal static partial class LandmarkParams
{
    private static string Tag(JsonElement tags, string name) =>
        tags.ValueKind == JsonValueKind.Object && tags.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString()! : "";

    [GeneratedRegex("[0-9]{4}")]
    private static partial Regex Digits4();

    [GeneratedRegex("[0-9.]+")]
    private static partial Regex Decimal();

    private static double? Number(string text) =>
        double.TryParse(text, NumberStyles.Float, CultureInfo.InvariantCulture, out var v) && !double.IsNaN(v) ? v : null;

    private static int? Year(JsonElement tags) => Digits4().Match(Tag(tags, "start_date")) is { Success: true } m ? int.Parse(m.Value, CultureInfo.InvariantCulture) : null;

    /// <summary>A height tag in metres, between 1 and 150.</summary>
    private static double? Metres(JsonElement tags) =>
        Decimal().Match(Tag(tags, "height")) is { Success: true } m && Number(m.Value) is { } v && v is >= 1 and <= 150 ? v : null;

    private static double Levels(JsonElement tags, double fallback) => Number(Tag(tags, "building:levels")) is { } v && v != 0 ? v : fallback;

    private static bool Has(string text, string pattern) => Regex.IsMatch(text, pattern, RegexOptions.IgnoreCase | RegexOptions.CultureInvariant);

    private static double Clamp(double v, double a, double b) => Math.Max(a, Math.Min(b, v));

    /// <summary>outlineBox: the smallest rectangle round an outline [x0, y0, x1, y1, ...].</summary>
    public static (double X, double Y, double Len, double Wid, double Angle)? OutlineBox(IReadOnlyList<double> o)
    {
        var n = o.Count / 2;
        double bestArea = 0, x = 0, y = 0, du = 0, dv = 0, angle = 0;
        var found = false;
        for (var i = 0; i < n; i++)
        {
            int j = (i + 1) % n;
            double dx = o[2 * j] - o[2 * i], dy = o[2 * j + 1] - o[2 * i + 1];
            var length = Jm.Hypot(dx, dy);
            if (length < 0.5) continue;
            double ux = dx / length, uy = dy / length;
            double u0 = double.PositiveInfinity, u1 = double.NegativeInfinity, v0 = double.PositiveInfinity, v1 = double.NegativeInfinity;
            for (var k = 0; k < n; k++)
            {
                double u = o[2 * k] * ux + o[2 * k + 1] * uy, v = -o[2 * k] * uy + o[2 * k + 1] * ux;
                u0 = Math.Min(u0, u);
                u1 = Math.Max(u1, u);
                v0 = Math.Min(v0, v);
                v1 = Math.Max(v1, v);
            }
            var area = (u1 - u0) * (v1 - v0);
            if (found && area >= bestArea) continue;
            double cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
            (found, bestArea, x, y, du, dv, angle) = (true, area, cu * ux - cv * uy, cu * uy + cv * ux, u1 - u0, v1 - v0, Jm.Atan2(uy, ux));
        }
        if (!found) return null;
        var along = du >= dv;
        return (x, y, along ? du : dv, along ? dv : du, along ? angle : angle + Math.PI / 2);
    }

    /// <summary>The parameters of a kit item { k, n, x, y, o, t }, or null when this port has none for it.</summary>
    public static JsonElement? Of(JsonElement item)
    {
        var kind = item.GetProperty("k").GetString()!;
        var name = item.TryGetProperty("n", out var n) && n.ValueKind == JsonValueKind.String ? n.GetString()! : "";
        var tags = item.TryGetProperty("t", out var t) ? t : default;
        double ix = item.GetProperty("x").GetDouble(), iy = item.GetProperty("y").GetDouble();
        var outline = item.TryGetProperty("o", out var o) && o.ValueKind == JsonValueKind.Array ? o.EnumerateArray().Select(v => v.GetDouble()).ToList() : null;
        var box = outline is { Count: >= 6 } ? OutlineBox(outline) : null;
        var h = Jm.Hash2(Jm.Round(ix), Jm.Round(iy));

        var p = kind switch
        {
            "farm" => Farm(name, tags, box, h),
            "silo" or "factory" or "pakhuis" => Industry(kind, name, tags, box, h),
            "flat" => Flat(tags, box, h),
            "townhall" or "station" or "school" or "museum" => Hall(kind, name, tags, box, h),
            "pub" or "gemaal" or "sporthal" => OwnKind(kind, name, box, h),
            "church" or "chapel" => Church(kind, name, tags, outline is { Count: >= 8 } ? outline : null, box, h, ix, iy),
            _ => null,
        };
        if (p is null) return null;
        var own = p.ContainsKey("prov");
        if (!p.ContainsKey("x"))
        {
            p["x"] = box?.X ?? ix;
            p["y"] = box?.Y ?? iy;
            p["angle"] = box?.Angle ?? h * Math.PI;
        }
        p["seed"] = h;
        if (kind is "church" or "chapel") p["prov"] = true;
        else if (!own)
        {
            // provParams: what the province detail needs
            var kit = (string)p["kit"]!;
            if (kit == "farm") p["fstyle"] = (string)p["type"]! is "kophalsromp" or "stolp" or "langhuis" ? (string)p["type"]! : "kophalsromp";
            else if (kit == "industry") p["istyle"] = IndustryStyle(name, tags, ix, iy);
            else if (kit == "hall" && kind == "station") p["stype"] = (double)p["len"]! < 15 || (double)p["wid"]! < 6 ? "halte" : "streekstation";
            p["prov"] = true;
        }
        else if (item.TryGetProperty("a", out var a) && a.ValueKind == JsonValueKind.Number) p["angle"] = a.GetDouble();
        return JsonSerializer.SerializeToElement(p);
    }

    private static JsonObject Farm(string name, JsonElement tags, (double X, double Y, double Len, double Wid, double Angle)? box, double h)
    {
        double len = Clamp(box?.Len ?? 34, 14, 70), wid = Clamp(box?.Wid ?? 18, 9, 36);
        var tagged = Tag(tags, "farm:type");
        var type = Has(name, "stolp") || tagged == "stolp" ? "stolp"
            : Has(name, "langhuis") ? "langhuis"
            : Has(name, "kop[- ]?hals") ? "kophalsromp"
            : tagged is "kophalsromp" or "langhuis" or "stolp" or "tvorm" ? tagged
            : len / wid < 1.35 ? h < 0.5 ? "stolp" : "tvorm"
            : len / wid < 2.0 ? h < 0.6 ? "kophalsromp" : "tvorm"
            : h < 0.55 ? "langhuis" : "kophalsromp";
        double w = Jm.Hash2(h, 3), r = Jm.Hash2(h, 5);
        return new()
        {
            ["kit"] = "farm", ["type"] = type, ["len"] = type == "stolp" ? Math.Min(len, wid * 1.2) : len, ["wid"] = wid,
            ["wall"] = w < 0.2 ? "white" : w < 0.9 ? "brick" : "yellow", ["roof"] = r < 0.55 ? "tile" : r < 0.8 ? "pan" : "reed",
            ["barnH"] = 5.5 + Jm.Hash2(h, 7) * 2.5,
        };
    }

    private static JsonObject Industry(string kind, string name, JsonElement tags, (double X, double Y, double Len, double Wid, double Angle)? box, double h)
    {
        var silo = kind == "silo" || Tag(tags, "man_made") == "silo" || Tag(tags, "building") == "silo" || Has(name, "silo|graan");
        var height = Metres(tags);
        if (kind == "pakhuis")
            return new()
            {
                ["kit"] = "industry", ["type"] = "pakhuis", ["len"] = Clamp(box?.Len ?? 36, 14, 80), ["wid"] = Clamp(box?.Wid ?? 14, 8, 24),
                ["height"] = Clamp(height ?? 7 + h * 4, 6, 14), ["floors"] = 2 + Math.Floor(h * 2),
            };
        if (silo)
            return new()
            {
                ["kit"] = "industry", ["type"] = "silo", ["len"] = Clamp(box?.Len ?? 16, 8, 30), ["wid"] = Clamp(box?.Wid ?? 10, 6, 20),
                ["height"] = Clamp(height ?? 18 + h * 14, 12, 45), ["count"] = 2 + Math.Floor(h * 3),
            };
        return new()
        {
            ["kit"] = "industry", ["type"] = "factory", ["len"] = Clamp(box?.Len ?? 40, 16, 90), ["wid"] = Clamp(box?.Wid ?? 22, 10, 40),
            ["height"] = Clamp(height ?? 9 + h * 5, 7, 20), ["chimney"] = h < 0.7 || Has(name, "fabriek|suiker|zout|mout"),
        };
    }

    private static string IndustryStyle(string name, JsonElement tags, double x, double y)
    {
        var north = x > 16000 && y < -23000;
        if (north && Has(name + " " + Tag(tags, "power"), "centrale|energie|power|ketel")) return "centrale";
        if (Has(name, "afslag|visafslag|veiling")) return "visafslag";
        return Has(name, "ship ?lift|scheepslift") ? "scheepslift" : "plain";
    }

    private static JsonObject Flat(JsonElement tags, (double X, double Y, double Len, double Wid, double Angle)? box, double h) => new()
    {
        ["kit"] = "flat", ["len"] = Clamp(box?.Len ?? 48, 20, 90), ["wid"] = Clamp(box?.Wid ?? 14, 9, 22),
        ["levels"] = Clamp(Levels(tags, Jm.Round(4 + h * 8)), 4, 16), ["brick"] = h < 0.45 ? "red" : h < 0.8 ? "yellow" : "white", ["balcony"] = h > 0.3,
    };

    private static JsonObject Hall(string kind, string name, JsonElement tags, (double X, double Y, double Len, double Wid, double Angle)? box, double h)
    {
        var type = kind == "townhall" || Tag(tags, "amenity") == "townhall" ? "townhall"
            : kind == "station" || Tag(tags, "railway") == "station" || Tag(tags, "building") == "train_station" ? "station"
            : kind == "museum" || Tag(tags, "tourism") == "museum" || Has(name, "museum") ? "museum" : "school";
        var (length, width, floors) = type switch { "townhall" => (26, 14, 2), "station" => (32, 12, 1), "museum" => (30, 16, 2), _ => (38, 14, 2) };
        return new()
        {
            ["kit"] = "hall", ["type"] = type, ["len"] = Clamp(box?.Len ?? length, 14, 70), ["wid"] = Clamp(box?.Wid ?? width, 8, 28),
            ["floors"] = Clamp(Levels(tags, floors), 1, 4), ["brick"] = type == "museum" && h > 0.5 ? "white" : h < 0.55 ? "red" : "yellow",
            ["roof"] = type is "school" or "station" ? "flat" : h < 0.5 ? "slate" : "tile",
        };
    }

    /// <summary>provKitParams: the kits that exist only in provincekits.js.</summary>
    private static JsonObject OwnKind(string kind, string name, (double X, double Y, double Len, double Wid, double Angle)? box, double h)
    {
        var p = kind switch
        {
            "pub" => new JsonObject { ["len"] = Clamp(box?.Len ?? 14, 9, 30), ["wid"] = Clamp(box?.Wid ?? 9, 6, 16), ["wall"] = h < 0.6 ? "mop" : "yellow", ["roof"] = h < 0.5 ? "tile" : "slate" },
            "gemaal" => new JsonObject { ["len"] = Clamp(box?.Len ?? 9, 5, 18), ["wid"] = Clamp(box?.Wid ?? 6, 4, 12), ["gtype"] = new[] { "klinker", "lang", "toren" }[(int)Math.Floor(h * 2.999)] },
            _ => new JsonObject { ["len"] = Clamp(box?.Len ?? 50, 24, 90), ["wid"] = Clamp(box?.Wid ?? 30, 16, 55), ["pool"] = Has(name, "zwem|bad") },
        };
        p["kit"] = kind;
        p["prov"] = true;
        return p;
    }
}

using System.Text.Json;
using System.Text.Json.Nodes;

namespace Gde.Baker.Models.Kits;

/// <summary>churchParams of landmarkkit.js, with the hand-tuned looks and the church type of provincekits.js.</summary>
internal static partial class LandmarkParams
{
    private const string Catholic = @"^(H\.|Sint |St\.? )|Maria|Jozef|Sebastiaan|Martinus|Hemelopneming|Bonifatius|Willibrord";

    private const string Postwar = "Gereformeerd|Ontmoeting|Hoeksteen|De Rank|De Bron|Maranatha|Goede Herder|Trefpunt|Anker|Verbinding|Zaaier|^Elim|De Poort|Martyria|Centrumkerk|Doopsgezind|GKV|Triniteit|Gorechtkerk|Kerk der|Levensbron|Pinkster|Baptist|Evangeli|Rehoboth|Bethel|Sion|Immanuel";

    private sealed record Look(string Name, double X, double Y, string? Tower = null, string? Choir = null, string? Brick = null, string? Roof = null,
        string? Windows = null, double? TowerH = null, double? Lean = null, bool? Wierde = null, bool? Ruin = null, bool? Buttress = null);

    // the church entries of LANDMARK_LOOKS
    private static readonly Look[] Looks =
    [
        new("Walfriduskerk", 2405.22, -9169.15, "saddle", "apse", Lean: 0.075, TowerH: 36, Wierde: true),
        new("Kerk van Garmerwolde", 5459.59, -3282.23, "saddle", Ruin: true, TowerH: 26),
        new("Nicolaaskerk", 2769.82, 5170.7, "saddle", "poly", TowerH: 27, Wierde: true),
        new("Het Witte Kerkje", 3084.68, 5158.32, "ridge", "flat", "white", "slate"),
        new("Kloosterkerk", 8356.13, -6452.57, "ridge", "poly", Windows: "pointed", Buttress: true),
        new("Torenkerk", -3382.27, -12300.22, "saddle", TowerH: 30, Wierde: true),
        new("Sebastiaan/Fabius", -10576.47, -2374.99, "spire", TowerH: 42),
        new("Abdijkerk", -7065.4, -4004.9, "ridge", "poly", Windows: "pointed", Buttress: true),
        new("Petrus en Pauluskerk", 11990.7, -12735.0, "saddle", "poly", TowerH: 36, Wierde: true, Buttress: true),
        new("Bartholomeuskerk", 8395.1, -11586.0, "saddle", "apse", Windows: "round", TowerH: 31, Wierde: true),
        new("Jacobskerk", 12564.1, -14320.4, "saddle", "poly", Windows: "pointed", TowerH: 28, Wierde: true, Buttress: true),
        new("Mariakerk", 18617.7, -15419.3, "ridge", "flat", "tuf", "tile", "round", Wierde: true),
        new("Jacobikerk", 6885.8, -21029.7, "saddle", "poly", TowerH: 30, Wierde: true),
        new("Petruskerk", -12952.8, -15393.4, "saddle", "apse", "tuf", Windows: "round", TowerH: 27, Wierde: true),
        new("Sebastiaankerk", -582.1, -19200.3, "ridge", "flat", Roof: "slate"),
        new("St-Hippolytuskerk", 4843.7, -14362.8, "saddle", "poly", Windows: "pointed", TowerH: 40, Wierde: true),
        new("Ursuskerk", 31955.0, -9375.8, "saddle", "apse", "tuf", Windows: "round", TowerH: 24, Wierde: true),
        new("Nicolaikerk", 19328.2, -11524.5, "needle", "poly", Windows: "pointed", TowerH: 38, Buttress: true),
        new("Kerk van Ezinge", -8533.2, -10083.8, "saddle", TowerH: 24, Wierde: true),
        new("Petruskerk", -7906.3, -19937.6, "saddle", "apse", "tuf", TowerH: 22, Wierde: true),
        new("Petrus en Pauluskerk", 2769.7, -20431.3, "saddle", "poly", TowerH: 33, Wierde: true),
        new("Laurentiuskerk", -3687.9, -15890.9, "saddle", "apse", TowerH: 26, Wierde: true),
        new("Kerk van Holwierde", 20102.6, -15744.7, "saddle", "apse", "tuf", TowerH: 24, Wierde: true),
        new("Kerk van Bourtange", 42416.8, 22773.3, "ridge", "flat", Roof: "slate"),
        new("Kerkje van Oostum", -4590, -6702.9, "ridge", "apse", "tuf", "tile", "round", Wierde: true),
        new("Sint-Jozefkathedraal", 522.4, 503.2, "spire", "poly", "red", "slate", "pointed", TowerH: 56, Buttress: true),
        new("Kerk van Den Andel", -3942.9, -18385, "saddle", "apse", "tuf", TowerH: 22, Wierde: true),
        new("Sint-Georgiuskerk", 1980.2, -15798.4, "saddle", "poly", "tuf", TowerH: 26, Wierde: true),
        new("Mariakerk", 9297.4, -21176.2, "ridge", "flat", "tuf", Windows: "round", Wierde: true),
        new("Kerk van Nieuw Scheemda", 25237.3, 564.3, "saddle", "flat", Roof: "slate", TowerH: 24),
        new("Sint Vituskerk", 31614.6, 7620.8, "spire", "poly", Windows: "pointed", TowerH: 40, Buttress: true),
    ];

    private static JsonObject Church(string kind, string name, JsonElement tags, List<double>? outline,
        (double X, double Y, double Len, double Wid, double Angle)? box, double h, double ix, double iy)
    {
        var year = Year(tags) is { } yy && yy != 0 ? yy : (int?)null;
        var jewish = Tag(tags, "religion") == "jewish" || Has(name, "synagog");
        var catholic = Tag(tags, "denomination") is "roman_catholic" or "catholic" || Has(name, Catholic);
        var postwar = year >= 1940 || (year is null && Has(name, Postwar));
        var medieval = year < 1600 || (year is null && !postwar && !catholic && !jewish);
        double len = box?.Len ?? 24, wid = box?.Wid ?? 10;
        if (kind == "chapel" || jewish)
        {
            len = Math.Min(len, 30);
            wid = Math.Min(wid, 18);
        }
        len = Clamp(len, 10, 60);
        wid = Clamp(wid, 6, 24);
        string tower, choir, brick, roof, windows;
        bool wierde = false, buttress = false;
        if (jewish) (tower, choir, brick, roof, windows) = ("none", "flat", "yellow", "slate", "round");
        else if (postwar) (tower, choir, brick, roof, windows) = (h < 0.55 ? "free" : "ridge", "flat", h < 0.5 ? "yellow" : "red", "slate", "slot");
        else if (catholic)
        {
            (tower, choir, brick, roof, windows) = ("needle", "poly", "red", "slate", "pointed");
            buttress = true;
        }
        else if (medieval)
        {
            tower = len < 17 ? "ridge" : h < 0.62 ? "saddle" : h < 0.85 ? "needle" : "spire";
            choir = h < 0.45 ? "apse" : h < 0.8 ? "poly" : "flat";
            brick = Jm.Hash2(h, 3) < 0.16 ? "white" : "mop";
            roof = Jm.Hash2(h, 5) < 0.6 ? "tile" : "slate";
            windows = year >= 1250 ? "pointed" : "round";
            wierde = Jm.Hash2(h, 7) < 0.55;
            buttress = Jm.Hash2(h, 9) < 0.12;
        }
        else (tower, choir, brick, roof, windows) = (len < 18 ? "ridge" : h < 0.5 ? "spire" : "ridge", h < 0.5 ? "poly" : "flat", "red", "slate", "round");
        var p = new JsonObject { ["kit"] = "church", ["len"] = len, ["wid"] = wid };
        double x = box?.X ?? ix, y = box?.Y ?? iy, angle = box?.Angle ?? h * Math.PI;
        // a ruin comes only from the looks, which are applied afterwards
        if (outline is not null && box is { } bx && bx.Len <= 90 && bx.Wid <= 45 && ChurchPlan.From(outline, bx) is { } plan)
        {
            var planNode = new JsonObject();
            if (plan.Tower is { } t) planNode["tower"] = new JsonObject { ["len"] = t.Len, ["wid"] = t.Wid, ["v"] = t.V };
            if (plan.Choir is { } c) planNode["choir"] = new JsonObject { ["len"] = c.Len, ["wid"] = c.Wid, ["v"] = c.V, ["shape"] = plan.Shape };
            p["plan"] = planNode;
            p["wid"] = Clamp(plan.Nave, 6, 24);
            if (plan.Flip) angle = bx.Angle + Math.PI;
            if (plan.Tower is not null && tower is not ("saddle" or "spire" or "needle"))
                tower = catholic ? "spire" : year >= 1800 || h > 0.62 ? "spire" : "saddle";
            if (plan.Choir is not null && plan.Shape != "flat" && choir == "flat") choir = plan.Shape;
            if (ChurchPlan.Rects(outline, bx) is var (rects, coverage) && coverage >= 0.8)
            {
                var nave = rects.First(r => r.Role == "nave");
                var cz = (nave.Z0 + nave.Z1) / 2;
                p["rects"] = new JsonArray(rects.Select(r => (JsonNode)new JsonObject
                {
                    ["x0"] = r.X0, ["x1"] = r.X1, ["z0"] = r.Z0 - cz, ["z1"] = r.Z1 - cz, ["role"] = r.Role,
                }).ToArray());
                x = bx.X - cz * Jm.Sin(bx.Angle);
                y = bx.Y + cz * Jm.Cos(bx.Angle);
                p["ends"] = new JsonObject { ["lo"] = ChurchPlan.EndShape(outline, bx, nave, -1), ["hi"] = ChurchPlan.EndShape(outline, bx, nave, 1) };
                angle = bx.Angle;
                p["wid"] = Clamp(nave.Z1 - nave.Z0, 6, 24);
            }
        }
        if (Metres(tags) is { } total) p["total"] = total;
        var towerH = Clamp(len * (tower is "spire" or "needle" ? 1.35 : 1.0), 16, 48);
        double lean = 0;
        var ruin = false;
        if (Looks.FirstOrDefault(q => q.Name == name && Jm.Hypot(q.X - ix, q.Y - iy) < 80) is { } look)
        {
            tower = look.Tower ?? tower;
            choir = look.Choir ?? choir;
            brick = look.Brick ?? brick;
            roof = look.Roof ?? roof;
            windows = look.Windows ?? windows;
            towerH = look.TowerH ?? towerH;
            lean = look.Lean ?? lean;
            wierde = look.Wierde ?? wierde;
            ruin = look.Ruin ?? ruin;
            buttress = look.Buttress ?? buttress;
            // churchParams skips the plan of a ruin, but the look comes after it: the game reads the plan either way
        }
        p["tower"] = tower;
        p["choir"] = choir;
        p["brick"] = brick;
        p["roof"] = roof;
        p["windows"] = windows;
        p["towerH"] = towerH;
        p["lean"] = lean;
        p["wierde"] = wierde;
        p["ruin"] = ruin;
        p["buttress"] = buttress;
        p["x"] = x;
        p["y"] = y;
        p["angle"] = angle;
        // churchType of provincekits.js
        var length = p["len"]!.GetValue<double>();
        p["ctype"] = ruin ? "romaans"
            : windows == "slot" ? "saalkerk"
            : windows == "pointed" || buttress ? "gotisch"
            : year >= 1800 ? "saalkerk"
            : tower == "ridge" && (year is null || year < 1800) && (h < 0.5 || (wierde && length < 20)) ? "klokkenstoel"
            : year >= 1250 && year < 1800 && length >= 22 ? "gotisch"
            : year < 1250 || brick == "tuf" || length < 20 ? "romaans"
            : h < 0.5 ? "romaans" : "gotisch";
        return p;
    }
}

namespace Gde.WorldBuilder;

internal sealed record BuildingSource(double[][] Pts, int? Code = null, string? Tag = null, string? Form = null, double Levels = 0,
    double? Height = null, double RoofLevels = 0, string? RoofShape = null, double? Wall = null, double? RoofH = null, bool Hip = false,
    bool Row = false, double? Urban = null, double? Tint = null, double? RoofTint = null, string? Name = "", Row? Bag3d = null,
    double Monument = 0, bool Heritage = false, string? Colour = null, string? RoofColour = null, string? Material = null, double Dk = 0,
    double? Area = null);

/// <summary>buildBuilding of game/js/worldbuilder.js with buildingheights.js and buildingcap.js.</summary>
internal static class Buildings
{
    private const double LevelM = 3.1;

    private static readonly Dictionary<string, int> Codes = new(StringComparer.Ordinal)
    {
        ["house"] = 1, ["detached"] = 1, ["semidetached_house"] = 1, ["terrace"] = 1, ["bungalow"] = 1, ["residential"] = 1,
        ["apartments"] = 2, ["farm"] = 3, ["farmhouse"] = 3, ["barn"] = 4, ["farm_auxiliary"] = 4, ["cowshed"] = 4, ["stable"] = 4,
        ["greenhouse"] = 5, ["industrial"] = 6, ["warehouse"] = 6, ["commercial"] = 6, ["retail"] = 6, ["office"] = 6, ["church"] = 7,
        ["chapel"] = 7, ["shed"] = 8, ["garage"] = 8, ["garages"] = 8, ["carport"] = 8, ["school"] = 9, ["houseboat"] = 10,
    };

    private static readonly Dictionary<string, string> OsmRoof = new(StringComparer.Ordinal)
    {
        ["gabled"] = "gable", ["double_saltbox"] = "gable", ["saltbox"] = "gable", ["gambrel"] = "mansard", ["mansard"] = "mansard",
        ["hipped"] = "hip", ["half-hipped"] = "hip", ["pyramidal"] = "hip", ["side_hipped"] = "hip", ["flat"] = "flat",
        ["skillion"] = "shed", ["sawtooth"] = "sawtooth", ["round"] = "flat", ["dome"] = "flat", ["onion"] = "flat",
    };

    private static readonly string[] DakShapes = ["flat", "gable", "hip", "mansard", "shed"];

    private static string? RoofOf(Row? attrs)
    {
        var r = attrs.Str("roof");
        if (string.IsNullOrEmpty(r)) return null;
        if (OsmRoof.TryGetValue(r, out var s)) return s;
        return r switch { "slanted" => "gable", "horizontal" or "multiple horizontal" => "flat", _ => null };
    }

    private static string FormOf(int code, double area, double levels, double urban)
    {
        if (code == 7) return "church";
        if (code is 8 or 10 || (code == 0 && area < 38)) return "shed";
        if (code == 5) return "glass";
        if (code is 2 or 9 || levels >= 3) return "block";
        if (code == 6) return "shed";
        if (code == 4 || (code == 0 && area > 380 && urban < 0.5)) return "barn";
        if (code == 0 && area > 380) return "block";
        return "house";
    }

    private static string? CityTypeOf(string form, int code, double urban, bool hip, bool row, double levels, bool keepRural)
    {
        if (code == 7 || form == "church") return keepRural ? null : "church";
        if (form == "house")
        {
            if (keepRural && ((code == 3 && urban < 0.35) || (hip && urban < 0.35 && !row))) return null;
            return row ? "terrace" : "house";
        }
        if (form == "block") return code == 2 || levels >= 3 ? "apartments" : code == 9 ? "school" : "yes";
        if (form == "shed") return code == 6 ? "industrial" : "garage";
        if (keepRural) return null;
        return form switch { "barn" => "farm_auxiliary", "glass" => "greenhouse", _ => "yes" };
    }

    private static double LevelsOf(string type, double wall)
    {
        var lv = type is "garage" or "industrial" ? Math.Max(1, JsMath.Round(wall / 3.6)) : Math.Max(1, JsMath.Round(wall / 3.1));
        return type == "yes" ? Math.Min(4, lv) : lv;
    }

    private static bool Finite(double? v) => v is { } d && double.IsFinite(d);

    private static bool BigLowBulk(double hm, double median, double? area) =>
        Finite(area) && area >= 600 && double.IsFinite(median) && median < hm / 2 && hm < 0.6 * Math.Sqrt(area!.Value);

    private sealed record Height(double Hm, double Eave, string Src, string? Roof);

    // heightOf with a measured record; the builder never passes osm tags with a roof here, and pitched roofs always fit
    private static Height Measured(Row bag)
    {
        double hmax = bag.Dbl("hmax")!.Value, hg = bag.Dbl("hg")!.Value;
        var hm = Math.Max(2, hmax - hg);
        var h50 = bag.Dbl("h50");
        var area = bag.Dbl("a");
        Height Bulk() => new(Js.R2(Math.Max(2.4, h50!.Value - hg)), Js.R2(Math.Max(2.4, h50!.Value - hg)), "3dbag", "flat");
        if (bag.Dbl("rs") is { } rs && rs >= 0 && rs < DakShapes.Length && rs == Math.Floor(rs))
        {
            var shape = DakShapes[(int)rs];
            if (shape != "flat" && Finite(h50) && BigLowBulk(hm, h50!.Value - hg, area)) return Bulk();
            var walls = shape == "flat" || !Finite(bag.Dbl("eave")) ? hm : Math.Min(hm, Math.Max(2.4, bag.Dbl("eave")!.Value));
            if (shape != "flat" && hm - walls < 0.4) { shape = "flat"; walls = hm; }
            return new Height(Js.R2(hm), Js.R2(walls), "3dbag", shape);
        }
        var roof = RoofOf(bag);
        var eave = hm;
        if (roof is not null && roof != "flat" && Finite(h50))
        {
            var half = hm - (h50!.Value - hg);
            if (half >= 0.4 && half <= Math.Min(5, 0.35 * hm)) eave = Math.Max(2.4, hm - 2 * half);
            else if (BigLowBulk(hm, h50.Value - hg, area)) return Bulk();
            else roof = "flat";
        }
        return new Height(Js.R2(hm), Js.R2(eave), "3dbag", roof);
    }

    private sealed record HeightFields(double Hm, string Src, double? Eave, string? Rk);

    private static HeightFields Fields(Row? bag, double? osmHeight, double osmLevels, double roofLevels, double levels)
    {
        if (bag?.Dbl("hmax") is { } hmax && bag.Dbl("hg") is { } hg)
        {
            var hh = Measured(bag);
            return new HeightFields(Math.Min(Js.R2(hmax - hg), hh.Hm), "3dbag", hh.Eave, hh.Roof);
        }
        if (osmHeight is { } h && h != 0) return new HeightFields(h, "osm_height", h, null);
        if (osmLevels != 0) return new HeightFields(Js.R2(osmLevels * LevelM + roofLevels * LevelM), "osm_levels", null, null);
        return new HeightFields(Js.R2((levels != 0 ? levels : 1) * LevelM), "default", null, null);
    }

    public static Row? Build(BuildingSource src, bool keepRural = false, bool bagRules = true)
    {
        if (src.Pts is null || src.Pts.Length < 3) return null;
        var code = src.Code ?? (src.Tag is not null ? Codes.GetValueOrDefault(src.Tag) : 0);
        var urban = src.Urban ?? 1;
        var area = src.Area ?? Geometry.Area(src.Pts);
        var osmLv = src.Levels;
        var roofH = src.RoofH ?? 0;
        string type;
        double h;
        if (src.Tag is not null && src.Wall is null)
        {
            type = src.Tag == "yes" || src.Tag.Length == 0 ? "yes" : src.Tag;
            h = osmLv != 0 ? Math.Max(1, osmLv)
                : src.Height is { } sh && sh != 0 ? Math.Max(1, JsMath.Round((sh - roofH) / LevelM))
                : type is "house" or "detached" ? 2 : 3;
        }
        else
        {
            var form = string.IsNullOrEmpty(src.Form) ? FormOf(code, area, osmLv, urban) : src.Form;
            if (CityTypeOf(form, code, urban, src.Hip, src.Row, osmLv, keepRural) is not { } city) return null;
            type = city;
            var wall = src.Wall ?? (osmLv != 0 ? osmLv * LevelM : form == "block" ? 3 * LevelM : form == "barn" ? 4.4 : form == "shed" ? 3 : 2 * LevelM);
            h = LevelsOf(type, wall);
        }
        var rec = src.Bag3d;
        BuildingType.Kind? kind = null;
        double floors = 1;
        if (rec is not null && src.Tag is not null && bagRules)
        {
            var wall = rec.Dbl("hmax") is { } hmax && rec.Dbl("hg") is { } hg ? (rec.Dbl("h50") ?? hmax) - hg : 0;
            floors = BuildingType.FloorsOf(rec, wall);
            kind = BuildingType.FromBag(src.Tag, rec, area, floors, urban);
            if (kind is not null)
            {
                type = kind.Type;
                if (rec.Dbl("lv") is { } lv && lv != 0 && type is "apartments" or "retail" or "office") h = Math.Max(h, Math.Min(lv, 14));
            }
        }
        var b = new Row { ["pts"] = src.Pts, ["h"] = h, ["type"] = type, ["name"] = src.Name };
        if (rec is not null)
        {
            if (Js.Truthy(rec.Get("year"))) b["year"] = rec["year"];
            if (rec.ContainsKey("ug")) b["ug"] = rec["ug"];
            if (rec.ContainsKey("vo")) b["vo"] = rec["vo"];
            b["_fl"] = floors;
            if (kind is not null)
            {
                b["tsrc"] = "bag";
                if (kind.Bk is not null) b["bk"] = kind.Bk;
                if (kind.Single) b["single"] = true;
            }
        }
        if (src.Monument != 0) b["mon"] = src.Monument;
        if (src.Heritage && !Js.Truthy(b.Get("mon"))) b["her"] = 1.0;
        static string Cut(string s) => s.Length > 16 ? s[..16] : s;
        if (!string.IsNullOrEmpty(src.Colour)) b["colour"] = Cut(src.Colour);
        if (!string.IsNullOrEmpty(src.RoofColour)) b["rcolour"] = Cut(src.RoofColour);
        if (!string.IsNullOrEmpty(src.Material)) b["mat"] = Cut(src.Material);
        if (src.Dk > 0) b["dk"] = src.Dk;
        if (src.Tint is { } tint) b["tint"] = tint;
        if (src.RoofTint is { } roofTint) b["roofTint"] = roofTint;
        var hf = Fields(rec, src.Height, osmLv, src.RoofLevels, h);
        var hm = hf.Hm;
        if (hf.Src == "default" && src.Wall is { } w) hm = Js.R2(w + roofH);
        b["hm"] = hm;
        b["hsrc"] = hf.Src;
        if (hf.Eave is { } eave) b["h"] = Math.Max(0.8, JsMath.Round(eave / LevelM * 10) / 10);
        var bl = rec is not null && bagRules ? BuildingType.BagLevels((string)b["type"]!, rec) : null;
        if (bl is { } levels) { b["h"] = levels; b["lsrc"] = "bag"; }
        if (hf.Rk is not null) b["rk"] = hf.Rk;
        if (rec?.Dbl("rd") is { } rd && double.IsFinite(rd) && b.Str("rk") is { } rk && rk != "flat") b["rd"] = rd;
        b["roof"] = !string.IsNullOrEmpty(src.RoofShape) ? src.RoofShape : src.Hip ? "hipped" : roofH > 0 ? "gabled" : "flat";
        Cap(b);
        return b;
    }

    // ---------------------------------------------------------------- buildingcap.js

    private static readonly HashSet<string> SlimOk = ["tower", "chimney", "silo", "storage_tank", "mast", "windmill", "church", "chapel", "cathedral", "water_tower", "lighthouse", "castle", "apartments"];
    private static readonly HashSet<string> HouseLike = ["house", "detached", "semidetached_house", "terrace", "bungalow", "residential", "farm", "farmhouse", "farm_auxiliary", "barn", "stable", "cowshed", "livestock", "outbuilding", "yes"];
    private static readonly HashSet<string> Farmish = ["house", "detached", "bungalow", "farm", "farmhouse", "farm_auxiliary", "barn", "stable", "cowshed", "livestock", "outbuilding", "yes"];
    private static readonly HashSet<string> HallLike = ["industrial", "warehouse", "retail", "commercial", "shed", "service", "storage", "yes", "sports_hall", "garage", "garages"];

    private static void Cap(Row b)
    {
        var type = b.Str("type") is { Length: > 0 } t ? t : "yes";
        var area = Geometry.Area((double[][])b["pts"]!);
        var source = b.Str("hsrc");
        if (source is "osm_height" or "osm_levels" || SlimOk.Contains(type)) return;
        var measured = source == "3dbag";
        double h = double.PositiveInfinity, hm = double.PositiveInfinity;
        var named = type == "yes" && Js.Truthy(b.Get("name"));
        var height = (double)b["hm"]!;
        if (area < 30)
        {
            if (!measured) { h = 1; hm = 3.2; }
            else if (height <= 12) return;
            else if (height / Math.Sqrt(area) <= 8) { hm = 12; h = 4; }
            else return;
        }
        else if (HallLike.Contains(type) && area >= 1000 && !named) { h = 3; hm = 16; }
        else if (Farmish.Contains(type) && area >= 500 && !named) { h = 2; hm = 12; }
        else if (HouseLike.Contains(type) && type != "yes" && area < 500) { h = 4; hm = 14; }
        if (double.IsPositiveInfinity(h)) return;
        if ((double)b["h"]! > h) b["h"] = h;
        if ((double)b["hm"]! > hm) b["hm"] = hm;
        if ((double)b["hm"]! < (double)b["h"]! * 3.1) b["hm"] = JsMath.Round((double)b["h"]! * 3.1 * 10) / 10;
    }
}

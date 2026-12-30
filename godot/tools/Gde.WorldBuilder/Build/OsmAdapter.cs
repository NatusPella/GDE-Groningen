namespace Gde.WorldBuilder;

/// <summary>What fromOsm asks about the surroundings of an element (worldbuilder.js ctx).</summary>
internal sealed class OsmContext
{
    public Func<double, double, double>? UrbanAt;
    public Func<double, double, bool>? Village;
    public bool Signs;
    public bool Parcels = true;
    public bool Ditches = true;
    public Func<double[][], Row, Row?>? Bag3d;
    public Func<double[][], double>? Monument;
    public Func<double[][], double>? Dakkleur;
    public Func<double[][], bool>? Grassland;
}

/// <summary>A tree as the builder hands it to the greenery rules: a point with a row seed and the mapped tags.</summary>
internal sealed record Tree(double X, double Y, double? RowSeed, Row? Tags);

internal readonly record struct Feature(string Kind, Row? Row = null, Road? Road = null, Tree? Tree = null)
{
    public static Feature Of(string kind, Row row) => new(kind, row);
}

/// <summary>fromOsm of game/js/worldbuilder.js: one raw OSM element as features.</summary>
internal static class OsmAdapter
{
    private static readonly HashSet<string> Green = ["park", "garden", "playground", "pitch", "dog_park", "grass", "forest", "meadow", "cemetery"];
    private static readonly Dictionary<string, string> ParcelUse = new(StringComparer.Ordinal) { ["farmland"] = "akker", ["meadow"] = "weide", ["orchard"] = "boomgaard" };
    private static readonly Dictionary<string, double> DitchWidth = new(StringComparer.Ordinal) { ["ditch"] = 2.4, ["drain"] = 1.6, ["stream"] = 3 };
    private static readonly string[] TreeTags = ["species", "genus", "species:nl", "taxon", "leaf_type", "height", "denotation"];
    private const double GrasslandMinM2 = 10000, TreeRowSpacing = 6;

    // game/js/rng.js hash2: the sine of V8, which is fdlibm's
    public static double Hash2(double a, double b)
    {
        var h = FdLibm.Sin(a * 127.1 + b * 311.7) * 43758.5453;
        return h - Math.Floor(h);
    }

    private static Row? TagsOfTree(Row tags)
    {
        Row? result = null;
        foreach (var k in TreeTags)
            if (tags.TryGetValue(k, out var v)) (result ??= new Row())[k] = v;
        return result;
    }

    private static double[]? OrchardAxis(double[][] p)
    {
        double best = -1, x = 0, y = 0, angle = 0;
        for (var i = 0; i < p.Length - 1; i++)
        {
            var len = JsMath.Hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]);
            if (len > best) { best = len; x = p[i][0]; y = p[i][1]; angle = FdLibm.Atan2(p[i + 1][1] - p[i][1], p[i + 1][0] - p[i][0]); }
        }
        return best >= 1 ? [Js.R2(x), Js.R2(y), JsMath.Round(angle * 1e4) / 1e4] : null;
    }

    private static Row? GroveOf(Row tags, double[][] p)
    {
        var leaf = tags.Str("leaf_type") is "needleleaved" or "mixed" ? tags.Str("leaf_type") : null;
        string? cls = null;
        var landuse = tags.Str("landuse");
        var natural = tags.Str("natural");
        if (landuse == "forest" || natural == "wood") cls = leaf is not null ? "forest" : null;
        else if (natural == "scrub") cls = "scrub";
        else if (landuse is "orchard" or "farmyard" or "residential") cls = landuse;
        if (cls is null) return null;
        var row = new Row { ["cls"] = cls, ["pts"] = p };
        if (leaf is not null) row["leaf"] = leaf;
        if (cls == "orchard" && OrchardAxis(p) is { } axis) row["axis"] = axis;
        return row;
    }

    private static bool Closed(double[][] p) => p.Length > 3 && p[0][0] == p[^1][0] && p[0][1] == p[^1][1];

    /// <summary>A reflecting pool or water that stands dry part of the year is no water.</summary>
    public static bool DryWater(Row tags) => tags.Str("water") == "reflecting_pool" || tags.Str("intermittent") == "yes" || tags.Str("seasonal") == "yes";

    private static bool Hidden(Row tags) =>
        Js.Truthy(tags.Get("bridge:support")) || tags.Str("location") == "underground"
        || (Roads.IntTag(tags, "layer") < 0 && tags.Str("location") is not ("surface" or "overground" or "roof" or "rooftop"));

    private static IEnumerable<(double X, double Y)> SampleAlong(double[][] p, double spacing)
    {
        double carry = 0;
        for (var i = 0; i < p.Length - 1; i++)
        {
            double ax = p[i][0], ay = p[i][1], bx = p[i + 1][0], by = p[i + 1][1];
            var len = JsMath.Hypot(bx - ax, by - ay);
            if (len < 1e-6) continue;
            var d = carry;
            while (d < len) { yield return (ax + (bx - ax) * d / len, ay + (by - ay) * d / len); d += spacing; }
            carry = d - len;
        }
    }

    private static double Comma(string? v)
    {
        var s = v ?? "";
        var comma = s.IndexOf(',');
        return Js.ParseFloat(comma >= 0 ? s[..comma] + "." + s[(comma + 1)..] : s);
    }

    private static double ShoeArea(double[][] p)
    {
        double a = 0;
        for (var i = 0; i < p.Length; i++)
        {
            var q = p[(i + 1) % p.Length];
            a += p[i][0] * q[1] - q[0] * p[i][1];
        }
        return Math.Abs(a) / 2;
    }

    // the line of an element as (lat, lon): the slim caches' g, or Overpass' geometry
    private static List<(double Lat, double Lon)>? Line(Row el)
    {
        if (el.Get("g") is List<object?> g)
            return g.Select(p => (List<object?>)p!).Select(p => ((double)p[0]!, (double)p[1]!)).ToList();
        if (el.Get("geometry") is List<object?> geometry)
            return geometry.OfType<Row>().Select(p => ((double)p["lat"]!, (double)p["lon"]!)).ToList();
        return null;
    }

    public static List<Feature> FromOsm(Row el, OsmContext ctx)
    {
        var tags = el.Get("tags") as Row ?? new Row();
        var g = Line(el);
        var result = new List<Feature>();
        var type = el.Str("type");
        if (type == "node" && tags.Str("natural") == "tree" && el.ContainsKey("lat"))
        {
            var p = RdNew.WorldCm((double)el["lat"]!, (double)el["lon"]!);
            result.Add(new Feature("trees", Tree: new Tree(p[0], p[1], null, TagsOfTree(tags))));
            return result;
        }
        if (type == "node" && el.ContainsKey("lat"))
        {
            if (MappedFurniture.FromOsm(el, null, false) is { } f) result.Add(Feature.Of("furniture", f));
            if (ctx.Signs && MappedFurniture.SignFromOsm(el) is { } s) result.Add(Feature.Of("furniture", s));
            return result;
        }
        if (g is null || g.Count < 2) return result;
        if ((Js.Truthy(tags.Get("barrier")) || Js.Truthy(tags.Get("traffic_calming"))) && !tags.ContainsKey("building") && !Js.Truthy(tags.Get("highway")))
        {
            if (MappedFurniture.FromOsm(el, g, true) is { } f) result.Add(Feature.Of("furniture", f));
            if (tags.Str("barrier") != "hedge") return result;
        }
        var line = g.Select(q => RdNew.WorldCm(q.Lat, q.Lon)).ToArray();
        if (tags.Str("natural") == "tree_row")
        {
            var rowSeed = Hash2(line[0][0], line[0][1]);
            var tt = TagsOfTree(tags);
            foreach (var (x, y) in SampleAlong(line, TreeRowSpacing))
                result.Add(new Feature("trees", Tree: new Tree(JsMath.Round(x * 10) / 10, JsMath.Round(y * 10) / 10, rowSeed, tt)));
            return result;
        }
        if (tags.ContainsKey("building"))
        {
            if (!Closed(line) || Hidden(tags)) return result;
            var lv = Roads.Num(tags.Str("building:levels"));
            var h = Comma(tags.Str("height"));
            double cx = 0, cy = 0;
            foreach (var p in line) { cx += p[0] / line.Length; cy += p[1] / line.Length; }
            var row = Buildings.Build(new BuildingSource(line, Tag: tags.Str("building") ?? "",
                Levels: lv is { } l && l != 0 ? Math.Max(1, l) : 0,
                Height: double.IsFinite(h) && h > 0 ? h : null,
                RoofLevels: Roads.Num(tags.Str("roof:levels")) ?? 0,
                RoofShape: tags.Str("roof:shape"),
                Name: Js.Truthy(tags.Get("name")) ? tags.Str("name") : null,
                Urban: ctx.UrbanAt?.Invoke(cx, cy) ?? 1,
                Bag3d: ctx.Bag3d?.Invoke(line, tags),
                Monument: ctx.Monument?.Invoke(line) ?? 0,
                Colour: Js.Truthy(tags.Get("building:colour")) ? tags.Str("building:colour") : tags.Str("colour"),
                RoofColour: tags.Str("roof:colour"),
                Material: tags.Str("building:material"),
                Heritage: Js.Truthy(tags.Get("heritage")) || tags.Str("historic") is "building" or "monument",
                Dk: ctx.Dakkleur?.Invoke(line) ?? 0));
            if (row is not null)
            {
                if (el.ContainsKey("id")) row["osm"] = el["id"];
                result.Add(Feature.Of("buildings", row));
            }
            return result;
        }
        var highway = tags.Str("highway");
        if (!string.IsNullOrEmpty(highway) && Roads.Spec.ContainsKey(highway))
        {
            var mid = line[line.Length / 2];
            var road = Roads.Build(new RoadSource(line, highway, tags, Osm: el.Get("id")), ctx.Village?.Invoke(mid[0], mid[1]) ?? false);
            if (road is not null) result.Add(new Feature("roads", road.Row, road));
            return result;
        }
        if (tags.Str("railway") == "rail" && tags.Str("usage") is not ("abandoned" or "disused"))
        {
            result.Add(Feature.Of("rails", new Row { ["pts"] = line, ["service"] = Js.Truthy(tags.Get("service")) ? tags.Str("service") : null }));
            return result;
        }
        if ((tags.Str("natural") == "water" || tags.Str("waterway") == "riverbank") && Closed(line))
        {
            if (Roads.IntTag(tags, "layer") < 0 || tags.Str("covered") == "yes" || DryWater(tags)) return result;
            result.Add(Feature.Of("water", new Row { ["pts"] = line, ["name"] = Js.Truthy(tags.Get("name")) ? tags.Str("name") : null }));
            return result;
        }
        var waterway = tags.Str("waterway");
        var name = Js.Truthy(tags.Get("name")) ? tags.Str("name") : null;
        if (waterway is "canal" or "river")
        {
            var w = Comma(tags.Str("width"));
            var mapped = double.IsFinite(w) && w > 0;
            result.Add(Feature.Of("waterways", new Row { ["pts"] = line, ["hw"] = (mapped ? w : waterway == "canal" ? 14 : 10) / 2, ["name"] = name, ["fixed"] = mapped }));
            return result;
        }
        if (waterway is not null && DitchWidth.TryGetValue(waterway, out var ditch) && !Js.Truthy(tags.Get("tunnel")) && tags.Str("covered") != "yes" && ctx.Ditches)
        {
            var w = Comma(tags.Str("width"));
            result.Add(Feature.Of("waterways", new Row { ["pts"] = line, ["hw"] = (double.IsFinite(w) && w > 0 ? Math.Min(w, 12) : ditch) / 2, ["name"] = name, ["fixed"] = true, ["ditch"] = true }));
            return result;
        }
        var closed = Closed(line);
        var landuse = tags.Str("landuse");
        var leisure = tags.Str("leisure");
        if (closed)
        {
            if (GroveOf(tags, line) is { } grove) result.Add(Feature.Of("groves", grove));
            if (tags.Str("natural") == "wood" && string.IsNullOrEmpty(landuse) && string.IsNullOrEmpty(leisure) && line.Length >= 4)
                result.Add(Feature.Of("green", new Row { ["pts"] = line, ["kind"] = "forest" }));
        }
        if (landuse is not null && ParcelUse.TryGetValue(landuse, out var use) && closed && ctx.Parcels)
        {
            if (ShoeArea(line) >= 2000) result.Add(Feature.Of("parcels", new Row { ["pts"] = line, ["use"] = use }));
        }
        else if (landuse == "grass" && ctx.Grassland is not null && closed && ctx.Parcels)
        {
            if (ShoeArea(line) >= GrasslandMinM2 && ctx.Grassland(line)) result.Add(Feature.Of("parcels", new Row { ["pts"] = line, ["use"] = "grasland" }));
        }
        var gk = string.IsNullOrEmpty(leisure) ? landuse : leisure;
        if (!string.IsNullOrEmpty(gk) && closed && line.Length >= 4 && Green.Contains(gk))
            result.Add(Feature.Of("green", new Row { ["pts"] = line, ["kind"] = gk }));
        return result;
    }
}

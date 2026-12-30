namespace Gde.WorldBuilder;

internal sealed record RoadSpec(double Width, double Speed, double Lanes, string Cat);

internal sealed record RoadSource(double[][] Pts, string? Highway, Row? Tags = null, double? Width = null, bool? Oneway = null,
    string? Name = null, bool? Bridge = null, double? Layer = null, object? Osm = null);

/// <summary>The roads of game/js/worldbuilder.js. A row keeps its tags beside it for the dual carriageways.</summary>
internal sealed class Road(Row row, Row? tags)
{
    public readonly Row Row = row;
    public readonly Row? Tags = tags;
}

internal static class Roads
{
    public static readonly Dictionary<string, RoadSpec> Spec = new(StringComparer.Ordinal)
    {
        ["motorway"] = new(12, 25, 2, "major"), ["motorway_link"] = new(9, 16, 1, "major"), ["trunk"] = new(12, 22, 2, "major"),
        ["trunk_link"] = new(9, 16, 1, "major"), ["primary"] = new(10, 18, 2, "major"), ["primary_link"] = new(7, 13, 1, "major"),
        ["secondary"] = new(9, 16, 2, "major"), ["secondary_link"] = new(7, 13, 1, "major"), ["tertiary"] = new(8, 14, 2, "normal"),
        ["tertiary_link"] = new(6, 11, 1, "normal"), ["residential"] = new(6.5, 11, 2, "normal"), ["unclassified"] = new(6, 11, 2, "normal"),
        ["living_street"] = new(5, 7, 1, "minor"), ["service"] = new(4, 6, 1, "minor"), ["pedestrian"] = new(4, 0, 0, "foot"),
        ["footway"] = new(1.8, 0, 0, "foot"), ["steps"] = new(1.8, 0, 0, "foot"), ["track"] = new(3, 4, 1, "minor"),
        ["cycleway"] = new(2, 0, 0, "cycle"),
    };

    private static readonly Dictionary<string, double> VillageSpeed = new(StringComparer.Ordinal)
    {
        ["trunk"] = 14, ["primary"] = 14, ["secondary"] = 14, ["tertiary"] = 13, ["unclassified"] = 11, ["residential"] = 8.5,
        ["living_street"] = 8.5, ["cycleway"] = 5,
    };

    private static readonly Dictionary<string, double> LaneW = new(StringComparer.Ordinal)
    {
        ["motorway"] = 3.5, ["motorway_link"] = 3.5, ["trunk"] = 3.25, ["trunk_link"] = 3.25, ["primary"] = 3.25, ["primary_link"] = 3.0,
        ["secondary"] = 3.0, ["secondary_link"] = 3.0, ["tertiary"] = 3.0, ["tertiary_link"] = 2.75, ["unclassified"] = 2.75,
        ["residential"] = 2.75, ["living_street"] = 2.75, ["service"] = 2.75, ["track"] = 2.75, ["busway"] = 3.25,
    };

    private static readonly Dictionary<string, double> OnewayExtra = new(StringComparer.Ordinal)
    {
        ["motorway"] = 3.5, ["motorway_link"] = 3.0, ["trunk"] = 1.0, ["trunk_link"] = 1.5, ["primary"] = 1.0, ["primary_link"] = 1.5,
        ["secondary"] = 2.0, ["secondary_link"] = 1.6, ["tertiary"] = 2.0, ["tertiary_link"] = 1.6,
    };

    private static readonly Dictionary<string, double> OnewayLanes = new(StringComparer.Ordinal) { ["motorway"] = 2, ["trunk"] = 2, ["primary"] = 2 };

    private static readonly HashSet<string> DualAlways = new(StringComparer.Ordinal)
        { "motorway", "motorway_link", "trunk", "trunk_link", "primary", "primary_link", "secondary_link", "tertiary_link" };

    private static bool Yes(string? v) => v is "yes" or "1" or "true";
    private static bool No(string? v) => v is "no" or "private" or "customers" or "delivery";
    private static bool Allowed(string? v) => v is "yes" or "designated" or "permissive";

    public static double? Num(string? v)
    {
        if (v is null) return null;
        var n = Js.ParseInt(Js.Num(Js.ParseFloat(v.Split(';')[0])));
        return double.IsFinite(n) ? n : null;
    }

    private static List<object?>? TurnList(string? v) =>
        string.IsNullOrEmpty(v) ? null : v.Split('|').Select(s => (object?)(Js.Trim(s) is { Length: > 0 } t ? t : "none")).ToList();

    private static string? Or(string? a, string? b) => string.IsNullOrEmpty(a) ? b : a;

    public static bool IsOneway(string hw, Row tags) =>
        tags.Str("junction") == "roundabout" || Yes(tags.Str("oneway")) || (hw is "motorway" or "motorway_link" && tags.Str("oneway") != "no");

    public static double? TagWidth(Row tags)
    {
        var tw = Or(tags.Str("width"), tags.Str("est_width"));
        if (string.IsNullOrEmpty(tw)) return null;
        var end = 0;
        while (end < tw.Length && !Js.IsSpace(tw[end])) end++;
        var head = tw[..end];
        var comma = head.IndexOf(',');
        if (comma >= 0) head = head[..comma] + "." + head[(comma + 1)..];
        var v = Js.ParseFloat(head);
        return double.IsFinite(v) ? Math.Max(2.5, v) : null;
    }

    public static Row LaneFields(string hw, Row tags, double defaultWidth, bool dual = true)
    {
        var oneway = IsOneway(hw, tags);
        var total = Num(tags.Str("lanes"));
        double? fwd = Num(tags.Str("lanes:forward")), bwd = Num(tags.Str("lanes:backward")), both = Num(tags.Str("lanes:both_ways"));
        var lw = LaneW.GetValueOrDefault(hw, 3.0);
        bool T(double? v) => v is not null and not 0;
        var o = new Row { ["laneW"] = lw };
        if (oneway)
        {
            o["lanesFwd"] = T(fwd) ? fwd!.Value : T(total) ? total!.Value : OnewayLanes.GetValueOrDefault(hw, 1);
            o["lanesBwd"] = 0.0;
            var t = TurnList(Or(tags.Str("turn:lanes"), tags.Str("turn:lanes:forward")));
            if (t is not null) o["turnFwd"] = t;
        }
        else
        {
            double f, b;
            if (T(fwd) || T(bwd)) { f = T(fwd) ? fwd!.Value : 1; b = T(bwd) ? bwd!.Value : 1; }
            else if (T(total))
            {
                var rest = total!.Value - (T(both) ? both!.Value : 0);
                f = Math.Max(1, Math.Floor((rest + 1) / 2));
                b = Math.Max(1, Math.Floor(rest / 2));
            }
            else { f = 1; b = 1; }
            o["lanesFwd"] = f;
            o["lanesBwd"] = b;
            if (T(both)) o["lanesBoth"] = both!.Value;
            foreach (var (key, k) in new[] { ("turn:lanes:forward", "turnFwd"), ("turn:lanes:backward", "turnBwd") })
                if (TurnList(tags.Str(key)) is { } t) o[k] = t;
        }
        foreach (var (k, nk) in new[] { ("turnFwd", "lanesFwd"), ("turnBwd", "lanesBwd") })
            if (o.TryGetValue(k, out var v) && v is List<object?> list && list.Count != (double)o[nk]!)
            {
                if (oneway && !(T(fwd) || T(total)) && k == "turnFwd") o[nk] = (double)list.Count;
                else o.Remove(k);
            }
        o["lanes"] = (double)o["lanesFwd"]! + (double)o["lanesBwd"]! + (T(both) ? both!.Value : 0);
        if (!string.IsNullOrEmpty(tags.Str("placement"))) o["placement"] = tags.Str("placement");
        var tw = TagWidth(tags);
        if (T(tw)) { o["width"] = tw!.Value; o["widthSrc"] = "tag"; }
        else if (oneway && OnewayExtra.TryGetValue(hw, out var extra) && (DualAlways.Contains(hw) || dual))
        {
            o["width"] = Js.R2((double)o["lanesFwd"]! * lw + extra);
            o["widthSrc"] = "lanes";
        }
        else if (T(total)) { o["width"] = Math.Max(defaultWidth, Js.R2((double)o["lanes"]! * 3.1 + 0.6)); o["widthSrc"] = "lanes"; }
        else { o["width"] = defaultWidth; o["widthSrc"] = "class"; }
        return o;
    }

    public static int? AccessMask(string hw, string cat, Row tags)
    {
        const int foot = 1, bike = 2, car = 4, bus = 8;
        int def;
        if (hw is "motorway" or "motorway_link" or "trunk" or "trunk_link") def = car | bus;
        else if (cat == "cycle") def = bike;
        else if (cat == "foot") def = hw == "pedestrian" ? foot | bike : foot;
        else def = foot | bike | car | bus;
        var mask = def;
        if (tags.Str("motorroad") == "yes") mask &= ~(foot | bike);
        foreach (var (key, bit) in new[] { ("access", foot | bike | car | bus), ("vehicle", bike | car | bus) })
            if (No(tags.Str(key))) mask &= ~bit;
        foreach (var (key, bit) in new[] { ("foot", foot), ("bicycle", bike), ("motor_vehicle", car | bus), ("motorcar", car) })
        {
            var v = tags.Str(key);
            if (No(v)) mask &= ~bit;
            else if (Allowed(v) && hw != "motorway" && hw != "motorway_link") mask |= bit;
        }
        if (Allowed(tags.Str("bus")) || Allowed(tags.Str("psv"))) mask |= bus;
        return mask == def ? null : mask;
    }

    public static Row RuleFields(string hw, Row? tags)
    {
        var o = new Row();
        if (tags is null) return o;
        if (RoadRules.ParseMaxspeed(tags.Str("maxspeed")) is { } v && v != 0) o["vmax"] = v;
        if (RoadRules.ParseMaxspeed(tags.Str("maxspeed:forward")) is { } f && f != 0) o["vmaxF"] = f;
        if (RoadRules.ParseMaxspeed(tags.Str("maxspeed:backward")) is { } b && b != 0) o["vmaxB"] = b;
        var c = tags.Str("maxspeed:conditional");
        if (!string.IsNullOrEmpty(c) && RoadRules.HasCondition(c)) o["vmaxC"] = c;
        var zt = (Or(Or(tags.Str("zone:maxspeed"), tags.Str("maxspeed:type")), tags.Str("maxspeed")) ?? "").ToLowerInvariant();
        if (tags.Str("bicycle_road") == "yes" || tags.Str("cyclestreet") == "yes") o["zone"] = "fietsstraat";
        else if (hw == "pedestrian") o["zone"] = "voetgangers";
        else if (hw != "living_street" && (zt == "nl:living_street" || tags.Str("maxspeed") == "walk")) o["zone"] = "woonerf";
        else if (zt is "nl:30" or "nl:zone30") o["zone"] = "zone30";
        foreach (var k in new[] { "motor_vehicle:conditional", "vehicle:conditional", "motorcar:conditional", "access:conditional" })
            if (!string.IsNullOrEmpty(tags.Str(k)) && RoadRules.HasCondition(tags.Str(k))) { o["dlv"] = tags.Str(k); break; }
        string Cw(string k) => tags.Str(k) ?? "";
        if (tags.Str("oneway:bicycle") == "no" || Cw("cycleway").StartsWith("opposite", StringComparison.Ordinal)) o["owb"] = 1.0;
        var cyc = 0;
        static int Bits(string val, bool right) => val switch
        {
            "lane" or "opposite_lane" => right ? RoadRules.CycLaneR : RoadRules.CycLaneL,
            "track" or "opposite_track" or "separate" => right ? RoadRules.CycTrackR : RoadRules.CycTrackL,
            "shared_lane" or "shoulder" => RoadRules.CycShared,
            _ => 0,
        };
        var both = Or(Cw("cycleway:both"), Cw("cycleway"))!;
        if (both.Length > 0 && both != "no" && both != "opposite")
        {
            if (both is "opposite_lane" or "opposite_track") cyc |= Bits(both, false);
            else cyc |= Bits(both, true) | Bits(both, false);
        }
        if (Cw("cycleway:right").Length > 0) cyc = (cyc & ~(RoadRules.CycLaneR | RoadRules.CycTrackR)) | Bits(Cw("cycleway:right"), true);
        if (Cw("cycleway:left").Length > 0) cyc = (cyc & ~(RoadRules.CycLaneL | RoadRules.CycTrackL)) | Bits(Cw("cycleway:left"), false);
        if (cyc != 0) o["cyc"] = (double)cyc;
        var swv = Or(Cw("sidewalk"), Cw("sidewalk:both"));
        var sw = swv switch
        {
            "both" or "yes" or "separate" => RoadRules.SwRight | RoadRules.SwLeft,
            "right" => RoadRules.SwRight,
            "left" => RoadRules.SwLeft,
            "no" or "none" => RoadRules.SwNone,
            _ => 0,
        };
        foreach (var (k, bit) in new[] { ("sidewalk:right", RoadRules.SwRight), ("sidewalk:left", RoadRules.SwLeft) })
        {
            var s = Cw(k);
            if (s is "yes" or "separate") sw = (sw | bit) & ~RoadRules.SwNone;
            else if (s == "no") sw &= ~bit;
        }
        if (sw == 0 && (Cw("sidewalk:right") == "no" || Cw("sidewalk:left") == "no")) sw = RoadRules.SwNone;
        if (sw != 0) o["sw"] = (double)sw;
        if (!string.IsNullOrEmpty(tags.Str("surface"))) o["surf"] = tags.Str("surface");
        if (hw == "service" && !string.IsNullOrEmpty(tags.Str("service"))) o["svc"] = tags.Str("service");
        if (tags.Str("lit") is "yes" or "24/7" or "automatic") o["lit"] = 1.0;
        var height = tags.Str("maxheight") ?? "";
        var comma = height.IndexOf(',');
        if (comma >= 0) height = height[..comma] + "." + height[(comma + 1)..];
        var mh = Js.ParseFloat(height);
        if (double.IsFinite(mh) && mh > 0 && mh < 10) o["maxheight"] = Js.R2(mh);
        if (!string.IsNullOrEmpty(tags.Str("bridge:name"))) o["bridgeName"] = tags.Str("bridge:name");
        return o;
    }

    public static double IntTag(Row? tags, string k)
    {
        var v = Js.ParseInt((tags.Str(k) ?? "0").Split(';')[0]);
        return double.IsFinite(v) ? v : 0;
    }

    private static bool Carriageway(string cat) => cat is "major" or "normal" or "minor";

    public static Road? Build(RoadSource src, bool village = false, bool dualContext = false)
    {
        var hw = src.Highway;
        if (hw is null || !Spec.TryGetValue(hw, out var spec) || src.Pts is null || src.Pts.Length < 2) return null;
        var tags = src.Tags;
        var speed = village && VillageSpeed.TryGetValue(hw, out var vs) ? vs : spec.Speed;
        var width = src.Width;
        Row? lane = null;
        if (tags is not null && Carriageway(spec.Cat))
        {
            lane = LaneFields(hw, tags, spec.Width, dualContext);
            width ??= (double)lane["width"]!;
            lane.Remove("width");
        }
        else width ??= (tags is not null ? TagWidth(tags) : null) ?? spec.Width;
        var roundabout = tags.Str("junction") == "roundabout";
        // the same rule as the lanes: a motorway without a oneway tag is one way too
        var oneway = src.Oneway ?? (tags is not null && IsOneway(hw, tags));
        var bridge = src.Bridge ?? false;
        if (tags is not null && src.Bridge is null)
        {
            bridge = tags.ContainsKey("bridge") && tags.Str("bridge") != "no";
            if (!bridge && tags.ContainsKey("layer")) bridge = IntTag(tags, "layer") > 0;
        }
        var row = new Row
        {
            ["pts"] = src.Pts, ["cat"] = spec.Cat, ["type"] = hw, ["width"] = width!.Value, ["speed"] = speed, ["oneway"] = oneway,
            ["roundabout"] = roundabout, ["name"] = src.Name ?? (string.IsNullOrEmpty(tags.Str("name")) ? null : tags.Str("name")),
            ["bridge"] = bridge,
        };
        if (src.Layer is { } l) row["layer"] = l;
        if (tags is not null)
        {
            var layer = IntTag(tags, "layer");
            if (layer != 0) row["layer"] = layer;
            if (tags.Str("tunnel") is "yes" or "culvert") row["tunnel"] = true;
            if (tags.Str("bridge") == "viaduct") row["viaduct"] = true;
            var movable = tags.Str("bridge:movable");
            if (bridge && !string.IsNullOrEmpty(movable) && movable != "no") row["movable"] = movable;
            foreach (var k in new[] { "cutting", "embankment" })
                if (tags.ContainsKey(k) && tags.Str(k) != "no") row[k] = true;
            if (!string.IsNullOrEmpty(tags.Str("ref"))) row["ref"] = tags.Str("ref");
            if (AccessMask(hw, spec.Cat, tags) is { } acc) row["acc"] = (double)acc;
            if (lane is not null)
                foreach (var (k, v) in lane) row[k] = v;
            foreach (var (k, v) in RuleFields(hw, tags)) row[k] = v;
            if (Carriageway(spec.Cat)) row["kom"] = village ? 1.0 : 0.0;
            if (src.Osm is not null) row["osm"] = src.Osm;
        }
        return new Road(row, tags);
    }

    /// <summary>The one-way rows that are one carriageway of a dual road.</summary>
    public static List<Road> DualCarriageways(IReadOnlyList<Road> roads)
    {
        const double cell = 50;
        static double[][] Pts(Road r) => (double[][])r.Row["pts"]!;
        var one = roads.Where(r => Js.Truthy(r.Row.Get("oneway")) && !Js.Truthy(r.Row.Get("roundabout")) && Carriageway((string)r.Row["cat"]!)
            && (Js.Truthy(r.Row.Get("name")) || Js.Truthy(r.Row.Get("ref")))).ToList();
        var grid = new Dictionary<(long, long), List<(Road R, double[] A, double[] B)>>();
        static long Cell(double v) => (long)Math.Floor(v / cell);
        foreach (var r in one)
        {
            var p = Pts(r);
            for (var i = 0; i < p.Length - 1; i++)
            {
                double[] a = p[i], b = p[i + 1];
                for (var gx = Cell(Math.Min(a[0], b[0])); gx <= Cell(Math.Max(a[0], b[0])); gx++)
                    for (var gy = Cell(Math.Min(a[1], b[1])); gy <= Cell(Math.Max(a[1], b[1])); gy++)
                    {
                        if (!grid.TryGetValue((gx, gy), out var list)) grid[(gx, gy)] = list = [];
                        list.Add((r, a, b));
                    }
            }
        }
        var found = new HashSet<Road>();
        var ordered = new List<Road>();
        foreach (var r in one)
        {
            var p = Pts(r);
            var i = p.Length / 2 - (p.Length % 2 == 0 ? 1 : 0);
            i = Math.Max(0, Math.Min(p.Length - 2, i));
            double[] a = p[i], b = p[i + 1];
            double mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
            var len = JsMath.Hypot(b[0] - a[0], b[1] - a[1]) is var h && h != 0 ? h : 1;
            double ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len;
            string? name = r.Row.Str("name"), reference = r.Row.Str("ref");
            for (var gx = Cell(mx - 40); gx <= Cell(mx + 40) && !found.Contains(r); gx++)
                for (var gy = Cell(my - 40); gy <= Cell(my + 40); gy++)
                {
                    if (!grid.TryGetValue((gx, gy), out var list)) continue;
                    foreach (var (o, c, d) in list)
                    {
                        if (o == r || !((!string.IsNullOrEmpty(reference) && o.Row.Str("ref") == reference) || (!string.IsNullOrEmpty(name) && o.Row.Str("name") == name))) continue;
                        var lo = JsMath.Hypot(d[0] - c[0], d[1] - c[1]) is var g && g != 0 ? g : 1;
                        if (((d[0] - c[0]) * ux + (d[1] - c[1]) * uy) / lo > -0.7 || Geometry.SegDist(mx, my, c[0], c[1], d[0], d[1]) > 40) continue;
                        if (found.Add(r)) ordered.Add(r);
                    }
                }
        }
        return ordered;
    }

    public static int ApplyDuals(IReadOnlyList<Road> roads)
    {
        var dual = DualCarriageways(roads);
        foreach (var r in dual)
        {
            if (r.Tags is null || r.Row.Str("widthSrc") == "tag") continue;
            var type = (string)r.Row["type"]!;
            var lf = LaneFields(type, r.Tags, Spec[type].Width);
            r.Row["width"] = lf["width"];
            r.Row["widthSrc"] = lf["widthSrc"];
        }
        return dual.Count;
    }
}

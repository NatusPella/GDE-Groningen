namespace Gde.WorldBuilder;

/// <summary>mappedFromOsm and mappedSignsFromOsm of game/js/streetfurniture.js: the mapped objects of a tile.</summary>
internal static class MappedFurniture
{
    private static readonly HashSet<string> Gates = ["gate", "lift_gate", "swing_gate", "block", "cycle_barrier", "cattle_grid"];

    private static double[] Point(Row e) => RdNew.WorldCm((double)e["lat"]!, (double)e["lon"]!);

    /// <summary>One element; <paramref name="way"/> is its line as (lat, lon), for a way.</summary>
    public static Row? FromOsm(Row e, IReadOnlyList<(double Lat, double Lon)>? way, bool hedges)
    {
        var t = e.Get("tags") as Row ?? new Row();
        var type = e.Str("type");
        var pts = way?.Select(g => RdNew.WorldCm(g.Lat, g.Lon)).ToArray();
        var pt = type == "node" ? Point(e) : null;
        string? k = null, v = null;
        double h = 0;
        var barrier = t.Str("barrier");
        var calming = t.Str("traffic_calming");
        double Height() => Js.ParseFloat(t.Str("height") ?? "") is var n && !double.IsNaN(n) ? n : 0;
        if (barrier == "guard_rail") k = "guard_rail";
        else if (barrier == "wall" && t.Str("wall") == "noise_barrier") { k = "noise_barrier"; h = Height(); }
        else if (barrier == "fence") k = "fence";
        else if (barrier == "hedge" && hedges) k = "hedge";
        else if (barrier == "bollard") k = "bollard";
        else if (calming is "bump" or "table" or "cushion" or "hump") { k = "speedbump"; v = calming; }
        else if (t.Str("amenity") == "bench" || t.Str("leisure") == "picnic_table") k = "bench";
        else if (t.Str("amenity") == "waste_basket") k = "bin";
        else if (t.Str("amenity") == "bicycle_parking" && type == "node") k = "bikerack";
        else if (t.Str("amenity") == "shelter" && (t.Str("shelter_type") is "public_transport" or null or "") && type == "node") k = "shelter";
        else if (t.Str("highway") == "street_lamp") k = "lamp";
        if (k is null) return null;
        var row = new Row { ["k"] = k };
        if (pt is not null)
        {
            row["pts"] = new[] { pt };
            if (v is not null) row["v"] = v;
            if (h != 0) row["h"] = h;
        }
        else if (pts is { Length: > 1 })
        {
            if (k == "speedbump") { row["pts"] = new[] { pts[pts.Length / 2] }; row["v"] = v; }
            else { row["pts"] = pts; if (h != 0) row["h"] = h; }
        }
        else return null;
        if (e.ContainsKey("id")) row["osm"] = e["id"];
        return row;
    }

    public static Row? SignFromOsm(Row e)
    {
        var t = e.Get("tags") as Row ?? new Row();
        if (e.Str("type") != "node" || !e.ContainsKey("lat")) return null;
        string? k = null, v = null;
        var highway = t.Str("highway");
        var crossing = t.Str("crossing");
        var barrier = t.Str("barrier");
        if (highway == "traffic_signals" || crossing == "traffic_signals") k = "signals";
        else if (highway == "stop") k = "stop";
        else if (highway == "give_way") k = "giveway";
        else if (highway == "crossing" && crossing is "zebra" or "marked" or "uncontrolled") { k = "crossing"; v = crossing; }
        else if (barrier is not null && Gates.Contains(barrier)) { k = "gate"; v = barrier; }
        else if (t.Str("amenity") == "post_box") k = "postbox";
        else if (highway == "speed_camera") k = "speedcam";
        if (k is null) return null;
        var row = new Row { ["k"] = k, ["pts"] = new[] { Point(e) } };
        if (v is not null) row["v"] = v;
        if (e.ContainsKey("id")) row["osm"] = e["id"];
        return row;
    }
}

using Gde.WorldBuilder.City;
using Gde.WorldBuilder.Derive;

namespace Gde.WorldBuilder.Province;

/// <summary>
/// The corner of the old Ommeland area that neither the province's extract nor the city reaches
/// (build_province.mjs oldExtentGaps and fillOldExtent), built from data/ommeland_raw.json.gz by the same builder.
/// </summary>
internal static class OldExtent
{
    // metres per degree, as build_corridor.mjs boxOutlines has them
    private const double MetresLat = 110574, MetresLon = 66652.97;

    /// <summary>The tiles of the old area's box (s, w, n, e) with nothing else.</summary>
    public static Dictionary<string, ProvinceTile> Gaps(double[] box, Dictionary<string, ProvinceTile> tiles, IReadOnlySet<string> cityKeys)
    {
        var result = new Dictionary<string, ProvinceTile>(StringComparer.Ordinal);
        int i0 = int.MaxValue, j0 = int.MaxValue, i1 = int.MinValue, j1 = int.MinValue;
        foreach (var (lat, lon) in new[] { (box[0], box[1]), (box[0], box[3]), (box[2], box[1]), (box[2], box[3]) })
        {
            var (x, y) = RdNew.WgsToWorld(lat, lon);
            var (i, j) = TileGrid.IndexOf(x, y);
            i0 = Math.Min(i0, i - 1);
            j0 = Math.Min(j0, j - 1);
            i1 = Math.Max(i1, i + 1);
            j1 = Math.Max(j1, j + 1);
        }
        // ways that cross the box's edge carry on beyond it: a margin of ~1 km
        const double padLat = 0.009, padLon = 0.015;
        bool InBox(int i, int j)
        {
            var (ox, oy) = TileGrid.Origin(i, j);
            double t = TileGrid.TileM;
            return new[] { (ox, oy), (ox + t, oy), (ox, oy + t), (ox + t, oy + t) }.Any(q =>
            {
                var (lat, lon) = RdNew.WorldToWgs(q.Item1, q.Item2);
                return lat >= box[0] - padLat && lat <= box[2] + padLat && lon >= box[1] - padLon && lon <= box[3] + padLon;
            });
        }
        for (var i = i0; i <= i1; i++)
            for (var j = j0; j <= j1; j++)
            {
                var key = TileGrid.Key(i, j);
                if (tiles.ContainsKey(key) || cityKeys.Contains(key) || !InBox(i, j)) continue;
                result[key] = new ProvinceTile(i, j, true);
            }
        return result;
    }

    // built-up weight from the old data's building boxes (build_corridor.mjs urbanField)
    private static Func<double, double, double> Urban(IEnumerable<double[]> boxes)
    {
        const double cell = 120;
        var count = new Dictionary<(double, double), int>();
        foreach (var b in boxes)
        {
            var (x, y) = RdNew.WgsToWorld(b[0], b[1]);
            var key = (Math.Floor(x / cell) + 0.0, Math.Floor(y / cell) + 0.0);
            count[key] = count.GetValueOrDefault(key) + 1;
        }
        return (x, y) =>
        {
            var s = 0.0;
            double cx = Math.Floor(x / cell), cy = Math.Floor(y / cell);
            for (var i = -1; i <= 1; i++)
                for (var j = -1; j <= 1; j++) s += count.GetValueOrDefault((cx + i + 0.0, cy + j + 0.0));
            return Math.Min(1, s / 45);
        };
    }

    private static List<double[][]> Outlines(object box)
    {
        var b = box as List<object?>;
        var numbers = b is null ? (double[])box : b.Take(7).Select(v => (double)v!).ToArray();
        double lat = numbers[0], lon = numbers[1], w = numbers[2], l = numbers[3], angle = numbers[4] * Math.PI / 180;
        double ux = FdLibm.Cos(angle), uy = FdLibm.Sin(angle);
        double[] ToWorld(double u, double v)
        {
            double dx = ux * u - uy * v, dy = uy * u + ux * v;
            var (x, y) = RdNew.WgsToWorld(lat - dy / MetresLat, lon + dx / MetresLon);
            return [Js.R2(x), Js.R2(y)];
        }
        double[][] Rectangle(double cu, double cv, double width, double length)
        {
            var p = new[] { (-1, -1), (1, -1), (1, 1), (-1, 1) }.Select(q => ToWorld(cu + q.Item1 * width / 2, cv + q.Item2 * length / 2)).ToList();
            p.Add(p[0]);
            return [.. p];
        }
        return b is { Count: > 8 } && b[8] is List<object?> parts
            ? parts.Select(part => Js.Numbers(part)!).Select(q => Rectangle(q[0] / 10, q[1] / 10, q[2] / 10, q[3] / 10)).ToList()
            : [Rectangle(0, 0, w, l)];
    }

    private static (double Lat, double Lon, double[] Numbers) Box(object box)
    {
        var numbers = box as double[] ?? ((List<object?>)box).Take(7).Select(v => (double)v!).ToArray();
        return (numbers[0], numbers[1], numbers);
    }

    /// <summary>Builds the gap tiles into <paramref name="built"/>. -> the water body count and the places in them.</summary>
    public static (double WaterBodies, List<Row> Places) Fill(Row old, Dictionary<string, ProvinceTile> fill, Ids ids, Built built,
        HashSet<(object?, double, double)> roadSeen, List<Row> railRows, double waterBodies, GreeneryContext greenery, int builder, int flags)
    {
        var elements = new[] { "roads", "rail", "water", "places" }.SelectMany(k => ((List<object?>)old[k]!).Cast<Row>()).ToList();
        // the cycle layer repeats car roads that carry a lane: only the paths
        elements.AddRange(((List<object?>)old["cycle"]!).Cast<Row>().Where(e => (e.Get("tags") as Row).Str("highway") == "cycleway"));
        var boxes = ((List<object?>)old["bld"]!).Select(b => b!).ToList();
        var urbanAt = Urban(boxes.Select(b => Box(b).Numbers));
        var context = new OsmContext { UrbanAt = urbanAt, Village = (x, y) => urbanAt(x, y) >= 0.5 };
        var roadTags = new Dictionary<Row, Road>(ReferenceEqualityComparer.Instance);
        var feats = Lines.Features(elements, context, roadTags);
        bool InFill(double x, double y)
        {
            var (i, j) = TileGrid.IndexOf(x, y);
            return fill.ContainsKey(TileGrid.Key(i, j));
        }
        foreach (var box in boxes)
        {
            var numbers = Box(box).Numbers;
            foreach (var outline in Outlines(box))
            {
                double x = 0, y = 0;
                var n = outline.Length - 1;
                for (var q = 0; q < n; q++) { x += outline[q][0]; y += outline[q][1]; }
                x /= n;
                y /= n;
                if (!InFill(x, y)) continue;
                var row = Buildings.Build(new BuildingSource(outline, Code: (int)numbers[5], Levels: numbers[6], Urban: urbanAt(x, y)));
                if (row is not null) feats.Add(new PackFeature("buildings", row));
            }
        }
        Roads.ApplyDuals(feats.Where(f => f.Kind == "roads").Select(f => roadTags[f.Row]).ToList());
        // the boxes of the old data are older than its streets: one a car road runs through goes
        built.Stats["staleBoxes"] = (double)WaterDerive.DropStaleBoxes(feats);
        var index = new Dictionary<string, List<PackFeature>>(StringComparer.Ordinal);
        foreach (var f in feats)
        {
            double[] bounds;
            if (f.Kind == "buildings")
            {
                var p = Js.Points(f.Row["pts"]);
                double x = 0, y = 0;
                var n = p.Length - 1;
                for (var q = 0; q < n; q++) { x += p[q][0]; y += p[q][1]; }
                bounds = [x / n, y / n, x / n, y / n];
            }
            else bounds = Geo2.Bounds(Js.Points(f.Row["pts"]));
            var (i0, j0) = TileGrid.IndexOf(bounds[0], bounds[1]);
            var (i1, j1) = TileGrid.IndexOf(bounds[2], bounds[3]);
            for (var i = i0; i <= i1; i++)
                for (var j = j0; j <= j1; j++)
                {
                    var key = TileGrid.Key(i, j);
                    if (!fill.ContainsKey(key)) continue;
                    if (!index.TryGetValue(key, out var list)) index[key] = list = [];
                    list.Add(f);
                }
        }
        var water = feats.Where(f => f.Kind == "water").Select(f => f.Row).ToList();
        foreach (var w in water) w["flat"] = true;
        waterBodies += WaterLevels.AnnotateProvinceWater(water, waterBodies, context.Village, []);
        // the old track only for the tiles that are filled from it (#506)
        double fx0 = double.PositiveInfinity, fy0 = double.PositiveInfinity, fx1 = double.NegativeInfinity, fy1 = double.NegativeInfinity;
        foreach (var t in fill.Values)
        {
            var (ox, oy) = TileGrid.Origin(t.I, t.J);
            fx0 = Math.Min(fx0, ox);
            fy0 = Math.Min(fy0, oy);
            fx1 = Math.Max(fx1, ox + TileGrid.TileM);
            fy1 = Math.Max(fy1, oy + TileGrid.TileM);
        }
        foreach (var f in feats)
        {
            if (f.Kind != "rails" || !Js.Points(f.Row["pts"]).Any(p => p[0] >= fx0 && p[0] <= fx1 && p[1] >= fy0 && p[1] <= fy1)) continue;
            foreach (var piece in Lines.ClipLine(Js.Points(f.Row["pts"]), fx0, fy0, fx1, fy1))
            {
                var row = new Row();
                foreach (var (k, v) in f.Row) row[k] = v;
                row["pts"] = piece;
                railRows.Add(row);
            }
        }
        foreach (var k in fill.Keys.Order(StringComparer.Ordinal))
        {
            var t = fill[k];
            var (ox, oy) = TileGrid.Origin(t.I, t.J);
            double x1 = ox + TileGrid.TileM, y1 = oy + TileGrid.TileM;
            var list = index.GetValueOrDefault(k) ?? [];
            // the route graph's road net: the pieces inside the filled tiles only
            foreach (var f in list)
            {
                if (f.Kind != "roads") continue;
                foreach (var piece in Lines.ClipLine(Js.Points(f.Row["pts"]), ox, oy, x1, y1))
                {
                    if (f.Row.ContainsKey("osm") && !roadSeen.Add((f.Row.Get("osm"), piece[0][0], piece[0][1]))) continue;
                    var row = new Row();
                    foreach (var (key, v) in f.Row) row[key] = v;
                    row["pts"] = piece;
                    built.RoadNet.Add(row);
                }
            }
            var blob = TileBuild.Build(t.I, t.J, list, ids, flags, builder, built.Stats, greenery);
            if (blob is not null)
            {
                blob.Source = "ommeland";
                built.Blobs[k] = blob;
            }
            if (built.Map is not null) ProvinceMap.Paint(built.Map, list, [ox, oy, x1, y1]);
        }
        var places = new List<Row>();
        foreach (var e in elements)
        {
            var tags = e.Get("tags") as Row;
            if (e.Str("type") != "node" || tags.Str("name") is not { Length: > 0 } name
                || tags.Str("place") is not ("town" or "village" or "hamlet" or "suburb" or "quarter" or "neighbourhood")) continue;
            var (x, y) = RdNew.WgsToWorld((double)e["lat"]!, (double)e["lon"]!);
            if (InFill(x, y)) places.Add(new Row { ["name"] = name, ["kind"] = tags.Str("place"), ["x"] = Js.R2(x), ["y"] = Js.R2(y), ["pop"] = 0.0 });
        }
        return (waterBodies, places);
    }
}

using System.IO.Compression;
using System.Text.Json;
using Gde.World;

namespace Gde.Baker;

/// <summary>
/// The ground colour of one tile from the aerial photo (BLOB 'gk1', per 8 m cell; format: game/js/groundcolor.js), and
/// from the BGT cache the paving per road and the fences. The same rules and the same bytes as
/// scripts/world/groundcolor_bake.mjs and roadsurface_bgt.mjs, which the build of the JavaScript game runs on its other
/// tiles. Only for the pinned tiles, which that build leaves without the colour.
/// </summary>
internal sealed class GroundColourBake(string aerialDirectory, string bgtDirectory)
{
    public const string Layer = "2025_ortho25";
    public const string Name = "gk1";
    public const int Version = 2;
    private const int Cells = 125, CellMetres = 8, MaxPalette = 32, MinPixels = 8;
    private const byte None = 255;

    // the fourth byte of a palette colour; the numbers are in the tiles
    private const byte Arable = 1, Grassland = 2, Sand = 3, Peat = 4, Clay = 5, Saltmarsh = 6, Mudflat = 7, Forest = 8,
        Built = 9, Water = 10, Paved = 11;

    private static readonly Dictionary<string, byte> Kinds = Classes(
        (Forest, "forest wood scrub"),
        (Grassland, "grass meadow park pitch garden playground village_green recreation_ground cemetery orchard allotments golf_course grassland weide boomgaard"),
        (Arable, "farmland akker"),
        (Sand, "sand beach dune heath"),
        (Saltmarsh, "wetland salt_marsh saltmarsh marsh"),
        (Mudflat, "mud tidalflat"));

    // in this order: roads last, so a pavement over a verge wins
    private static readonly string[] BgtLand = ["begroeidterreindeel", "onbegroeidterreindeel", "ondersteunendwaterdeel", "ondersteunendwegdeel", "wegdeel"];

    private sealed record Feature(string Function, string Surface, string PlusSurface, bool IsLine, Point[][] Rings, double[] Box);

    private readonly Dictionary<string, List<Feature>?> _roadParts = [];
    private readonly Dictionary<double, string?> _roadMemo = [];

    private static Dictionary<string, byte> Classes(params (byte Class, string Words)[] groups) =>
        groups.SelectMany(g => g.Words.Split(' ').Select(w => (w, g.Class))).ToDictionary(x => x.w, x => x.Class, StringComparer.Ordinal);

    private string PhotoPath(string key) => Path.Combine(aerialDirectory, Layer, "1m", key + ".jpg");
    private string BgtPath(string collection, string key) => Path.Combine(bgtDirectory, collection, key + ".json.gz");

    private static string TileKey(double x, double y) => $"{234 + (int)Math.Floor((x - 330) / 1000)}_{581 - (int)Math.Floor((y - 75) / 1000)}";

    private List<Feature>? Read(string collection, string key)
    {
        var path = BgtPath(collection, key);
        if (!File.Exists(path)) return null;
        using var stream = new GZipStream(File.OpenRead(path), CompressionMode.Decompress);
        using var json = JsonDocument.Parse(stream);
        var list = new List<Feature>();
        foreach (var f in json.RootElement.GetProperty("features").EnumerateArray())
        {
            string Text(string name) => f.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString()! : "";
            var rings = f.GetProperty("p").EnumerateArray()
                .Select(r => r.EnumerateArray().Select(p => new Point(p[0].GetDouble(), p[1].GetDouble())).ToArray()).ToArray();
            double[] box = [double.PositiveInfinity, double.PositiveInfinity, double.NegativeInfinity, double.NegativeInfinity];
            foreach (var ring in rings)
                foreach (var p in ring)
                {
                    box[0] = Math.Min(box[0], p.X);
                    box[1] = Math.Min(box[1], p.Y);
                    box[2] = Math.Max(box[2], p.X);
                    box[3] = Math.Max(box[3], p.Y);
                }
            list.Add(new Feature(Text("f"), Text("v"), Text("pv"), Text("g") != "", rings, box));
        }
        return list;
    }

    /// <summary>The tile with its colour, paving and fences, or null when the caches have nothing for it.</summary>
    public byte[]? Bake(string key, int flags, byte[] raw, bool photo = true)
    {
        var hasPhoto = photo && (flags & 1) != 0 && File.Exists(PhotoPath(key));
        var hasBgt = File.Exists(BgtPath("wegdeel", key));
        var hasFences = File.Exists(BgtPath("scheiding", key));
        if (!hasPhoto && !hasBgt && !hasFences) return null;
        var tile = new TileBlob(raw);
        var body = hasPhoto ? Colour(tile, key) : null;
        var tables = new Dictionary<int, List<Row>>();
        var roads = tile.Table(TileBlob.Roads);
        if (hasBgt && roads is not null)
        {
            var changed = false;
            foreach (var road in roads)
            {
                var gid = road["gid"].Number;
                if (!_roadMemo.TryGetValue(gid, out var paving)) _roadMemo[gid] = paving = Paving(road);
                var old = road["srf"];
                if (paving is null ? old.Kind == Kind.Absent : old.Kind == Kind.Str && old.Text == paving) continue;
                changed = true;
                if (paving is null) road.Remove("srf");
                else road.Set("srf", new Cell(Kind.Str, paving));
            }
            if (changed) tables[TileBlob.Roads] = roads;
        }
        if (hasFences)
        {
            var furniture = tile.Table(TileBlob.Furniture) ?? [];
            var own = furniture.Where(r => r["bgt"].Kind == Kind.Absent).ToList();
            var existing = own.Where(r => r["k"].Text == "fence" && r["pts"].Kind == Kind.Pts).Select(r => r["pts"].Points).ToList();
            var fences = Fences(Read("scheiding", key)!, key, existing, Blocked(tile));
            if (fences.Count > 0 || own.Count < furniture.Count) tables[TileBlob.Furniture] = [.. own, .. fences];
        }
        if (body is null && tables.Count == 0) return null;
        return tile.Rebuild(tables, body is null ? null : (Name, body));
    }

    // ---------------------------------------------------------------- fences and paving

    private static double SegmentDistance(double x, double y, Point a, Point b)
    {
        double dx = b.X - a.X, dy = b.Y - a.Y, l2 = dx * dx + dy * dy;
        var t = l2 != 0 ? Math.Max(0, Math.Min(1, ((x - a.X) * dx + (y - a.Y) * dy) / l2)) : 0;
        return JsMath.Hypot(x - a.X - t * dx, y - a.Y - t * dy);
    }

    private static bool Near(Point[] line, double x, double y, double reach)
    {
        for (var k = 0; k + 1 < line.Length; k++)
            if (SegmentDistance(x, y, line[k], line[k + 1]) < reach) return true;
        return false;
    }

    private static bool Inside(double px, double py, Point[] ring)
    {
        var inside = false;
        for (int i = 0, j = ring.Length - 1; i < ring.Length; j = i++)
        {
            double xi = ring[i].X, yi = ring[i].Y, xj = ring[j].X, yj = ring[j].Y;
            if (yi > py != yj > py && px < (xj - xi) * (py - yi) / (yj - yi) + xi) inside = !inside;
        }
        return inside;
    }

    // buildings (0.5 m margin by their box first) and railway (3 m) of a tile as a test on a point
    private static Func<double, double, bool> Blocked(TileBlob tile)
    {
        var boxes = (tile.Table(TileBlob.Buildings) ?? []).Select(r => r["pts"].Points).Where(p => p.Length > 2)
            .Select(p => (Ring: p, X0: p.Min(q => q.X) - 0.5, Y0: p.Min(q => q.Y) - 0.5, X1: p.Max(q => q.X) + 0.5, Y1: p.Max(q => q.Y) + 0.5)).ToList();
        var rails = (tile.Table(TileBlob.Rails) ?? []).Select(r => r["pts"].Points).Where(p => p.Length > 1).ToList();
        return (x, y) => boxes.Any(q => x >= q.X0 && x <= q.X1 && y >= q.Y0 && y <= q.Y1 && Inside(x, y, q.Ring)) || rails.Any(r => Near(r, x, y, 3));
    }

    private static List<Row> Fences(List<Feature> features, string key, List<Point[]> existing, Func<double, double, bool> blocked)
    {
        var result = new List<Row>();
        foreach (var f in features)
        {
            if (f.Function != "hek" || !f.IsLine) continue;
            var line = f.Rings[0];
            double length = 0;
            for (var k = 1; k < line.Length; k++) length += JsMath.Hypot(line[k].X - line[k - 1].X, line[k].Y - line[k - 1].Y);
            if (length < 4) continue;
            var middle = line[line.Length >> 1];
            if (TileKey(middle.X, middle.Y) != key || existing.Any(o => Near(o, middle.X, middle.Y, 2))) continue;
            var bad = false;
            for (var k = 0; k + 1 < line.Length && !bad; k++)
            {
                Point a = line[k], b = line[k + 1];
                var l = JsMath.Hypot(b.X - a.X, b.Y - a.Y);
                var divisor = l != 0 ? l : 1;
                for (double s = 0; s <= l && !bad; s += 1.5) bad = blocked(a.X + (b.X - a.X) * s / divisor, a.Y + (b.Y - a.Y) * s / divisor);
            }
            if (bad) continue;
            var row = new Row();
            row.Set("k", new Cell(Kind.Str, "fence"));
            row.Set("pts", new Cell(line.Length > 0 ? Kind.Pts : Kind.Nums, line));
            row.Set("bgt", new Cell(Kind.Num, 1.0));
            result.Add(row);
        }
        return result;
    }

    // the road part on a point: null without one, and unknown is true when its tile has no extract
    private Feature? RoadPart(double x, double y, out bool unknown)
    {
        var key = TileKey(x, y);
        if (!_roadParts.TryGetValue(key, out var list)) _roadParts[key] = list = Read("wegdeel", key);
        unknown = list is null;
        return list?.Find(f => !(x < f.Box[0] || x > f.Box[2] || y < f.Box[1] || y > f.Box[3]) && f.Rings.Any(r => Inside(x, y, r)));
    }

    private static string? PavingOf(string v) =>
        v.StartsWith("gesloten verharding", StringComparison.Ordinal) ? "closed"
        : v.StartsWith("open verharding", StringComparison.Ordinal) ? "open"
        : v.StartsWith("half verhard", StringComparison.Ordinal) || v.StartsWith("onverhard", StringComparison.Ordinal) ? "loose"
        : null;

    private static string? Tone(string v)
    {
        if (v.StartsWith("gebakken klinkers", StringComparison.Ordinal)) return "red";
        string[] grey = ["betonstraatstenen", "betonelement", "sierbestrating"];
        return grey.Any(g => v.StartsWith(g, StringComparison.Ordinal)) ? "grey" : null;
    }

    private string? Paving(Row road)
    {
        var category = road["cat"].Text;
        var line = road["pts"].Points;
        static bool Set(Cell c) => c.Kind is not (Kind.Absent or Kind.Null or Kind.False) && !(c.Kind == Kind.Num && c.Number == 0) && !(c.Kind == Kind.Str && c.Text == "");
        if (road["pts"].Kind != Kind.Pts || category == "major" || Set(road["bridge"]) || Set(road["tunnel"])) return null;
        var votes = new Dictionary<string, int>(StringComparer.Ordinal);
        var tones = new Dictionary<string, int>(StringComparer.Ordinal);
        var n = 0;
        for (var k = 0; k + 1 < line.Length; k++)
        {
            Point a = line[k], b = line[k + 1];
            var l = JsMath.Hypot(b.X - a.X, b.Y - a.Y);
            for (var s = 1.0; s < l; s += 2)
            {
                var f = RoadPart(a.X + (b.X - a.X) * s / l, a.Y + (b.Y - a.Y) * s / l, out var unknown);
                if (unknown) return null;
                var p = f is null ? null : PavingOf(f.Surface);
                if (p is null) continue;
                votes[p] = votes.GetValueOrDefault(p) + 1;
                n++;
                if (p == "open" && Tone(f!.PlusSurface) is { } t) tones[t] = tones.GetValueOrDefault(t) + 1;
            }
        }
        if (n < 5) return null;
        var (best, count) = votes.OrderByDescending(v => v.Value).ThenBy(v => v.Key, StringComparer.Ordinal).First();
        if (count / (double)n < 0.6) return null;
        var tone = tones.OrderByDescending(v => v.Value).ThenBy(v => v.Key, StringComparer.Ordinal).FirstOrDefault();
        var colour = tone.Key is not null && tone.Value / (double)count >= 0.6 ? tone.Key : null;
        if (best == "loose") return "gravel";
        if (best == "open") return category is "foot" or "cycle" ? "tiles" : colour == "red" ? "klinker_red" : colour == "grey" ? "klinker_grey" : "klinker";
        // a closed cycle path keeps the red asphalt of the game
        return category == "cycle" ? null : "asphalt";
    }

    // ---------------------------------------------------------------- colour

    private static byte BgtClass(string collection, string v)
    {
        switch (collection)
        {
            case "begroeidterreindeel":
                if (v.StartsWith("grasland", StringComparison.Ordinal) || v is "groenvoorziening" or "fruitteelt" or "boomteelt" or "bloembollenteelt") return Grassland;
                if (v == "bouwland") return Arable;
                if (v.Contains("bos", StringComparison.Ordinal) || v is "houtwal" or "struiken") return Forest;
                if (v is "heide" or "zand" or "duin") return Sand;
                return v is "kwelder" or "rietland" or "moeras" ? Saltmarsh : (byte)0;
            case "onbegroeidterreindeel":
                if (v == "zand") return Sand;
                return v.Contains("verhard", StringComparison.Ordinal) ? Paved : (byte)0;
            case "wegdeel" or "ondersteunendwegdeel":
                if (v == "groenvoorziening") return Grassland;
                return v.Contains("verhard", StringComparison.Ordinal) ? Paved : (byte)0;
            default:
                return v == "slik" ? Mudflat : Grassland; // ondersteunendwaterdeel: a bank
        }
    }

    // every cell of the grid whose middle lies in the polygon
    private static void Polygon(byte[] grid, int size, double cell, double x0, double y0, Point[] ring, byte value)
    {
        if (ring.Length < 3) return;
        double ya = double.PositiveInfinity, yb = double.NegativeInfinity;
        foreach (var p in ring)
        {
            if (p.Y < ya) ya = p.Y;
            if (p.Y > yb) yb = p.Y;
        }
        int r0 = (int)Math.Max(0, Math.Ceiling((ya - y0) / cell - 0.5)), r1 = (int)Math.Min(size - 1, Math.Floor((yb - y0) / cell - 0.5));
        var xs = new List<double>();
        for (var r = r0; r <= r1; r++)
        {
            var y = y0 + (r + 0.5) * cell;
            xs.Clear();
            for (var k = 0; k < ring.Length; k++)
            {
                Point p = ring[k], q = ring[(k + 1) % ring.Length];
                if (p.Y <= y != q.Y <= y) xs.Add(p.X + (y - p.Y) / (q.Y - p.Y) * (q.X - p.X));
            }
            xs.Sort();
            for (var k = 0; k + 1 < xs.Count; k += 2)
            {
                int c0 = (int)Math.Max(0, Math.Ceiling((xs[k] - x0) / cell - 0.5)), c1 = (int)Math.Min(size - 1, Math.Floor((xs[k + 1] - x0) / cell - 0.5));
                for (var c = c0; c <= c1; c++) grid[r * size + c] = value;
            }
        }
    }

    // a ribbon (line with width) in the same grid
    private static void Ribbon(byte[] grid, int size, double cell, double x0, double y0, Point[] line, double width, byte value)
    {
        var half = Math.Max(cell * 0.5, width / 2);
        for (var k = 0; k + 1 < line.Length; k++)
        {
            Point a = line[k], b = line[k + 1];
            double dx = b.X - a.X, dy = b.Y - a.Y, l2 = dx * dx + dy * dy;
            if (l2 == 0) l2 = 1;
            int c0 = (int)Math.Max(0, Math.Floor((Math.Min(a.X, b.X) - half - x0) / cell)), c1 = (int)Math.Min(size - 1, Math.Ceiling((Math.Max(a.X, b.X) + half - x0) / cell));
            int r0 = (int)Math.Max(0, Math.Floor((Math.Min(a.Y, b.Y) - half - y0) / cell)), r1 = (int)Math.Min(size - 1, Math.Ceiling((Math.Max(a.Y, b.Y) + half - y0) / cell));
            for (var r = r0; r <= r1; r++)
            for (var c = c0; c <= c1; c++)
            {
                double x = x0 + (c + 0.5) * cell, y = y0 + (r + 0.5) * cell;
                var t = Math.Max(0, Math.Min(1, ((x - a.X) * dx + (y - a.Y) * dy) / l2));
                double ex = a.X + t * dx - x, ey = a.Y + t * dy - y;
                if (ex * ex + ey * ey <= half * half) grid[r * size + c] = value;
            }
        }
    }

    private static (double H, double S, double V) Hsv(double r, double g, double b)
    {
        double max = Math.Max(r, Math.Max(g, b)), min = Math.Min(r, Math.Min(g, b)), d = max - min;
        double h = 0;
        if (d > 0) h = max == r ? ((g - b) / d + 6) % 6 : max == g ? (b - r) / d + 2 : (r - g) / d + 4;
        return (h * 60, max != 0 ? d / max : 0, max / 255);
    }

    private static byte ClassFromColour(double r, double g, double b)
    {
        var (h, s, v) = Hsv(r, g, b);
        if (h >= 65 && h <= 170 && s > 0.1) return v < 0.3 ? Forest : Grassland;
        if (s < 0.12) return v > 0.42 ? Paved : Clay;
        if (h < 65 || h > 330)
        {
            if (v > 0.62 && s < 0.45) return Sand;
            return v < 0.3 ? Peat : Arable;
        }
        return Clay;
    }

    // always summer: grey or brown grass and wood move to summer green; near white outside paving and sand is a cloud
    private static double[]? Summer(double[] rgb, byte cls)
    {
        var (h, s, v) = Hsv(rgb[0], rgb[1], rgb[2]);
        if (v > 0.9 && s < 0.1 && cls != Paved && cls != Sand) return null;
        var greenish = h >= 65 && h <= 170 && s >= 0.18;
        if ((cls != Grassland && cls != Forest) || greenish) return rgb;
        double[] target = cls == Forest ? [56, 80, 46] : [92, 124, 62];
        var targetLight = 0.299 * target[0] + 0.587 * target[1] + 0.114 * target[2];
        var light = 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2];
        var k = Math.Max(0.7, Math.Min(1.35, light / targetLight));
        return [.. rgb.Select((c, i) => c + (target[i] * k - c) * 0.45)];
    }

    private byte[] Colour(TileBlob tile, string key)
    {
        var (n, _, rgb) = Jpeg.Decode(File.ReadAllBytes(PhotoPath(key)));
        var res = 1000.0 / n;
        double ox = 330 + 1000.0 * tile.I, oy = 75 + 1000.0 * tile.J;
        List<Row> Rows(int type) => tile.Table(type) ?? [];
        // 1) mask at the resolution of the photo: 1 building, 2 water, 3 road or rail, 4 tree crown
        var mask = new byte[n * n];
        foreach (var t in Rows(TileBlob.Trees))
        {
            var p = t["p"].Points;
            if (p.Length == 0 || ((int)t["f"].Number & 1) != 0) continue; // flag 1: a filler tree of a wood
            var h = t["h"].Number;
            Ribbon(mask, n, res, ox, oy, [p[0], p[0]], Math.Max(3, Math.Min(10, (h != 0 ? h : 80) / 10 * 0.5)), 4);
        }
        foreach (var r in Rows(TileBlob.Roads))
        {
            var width = r["width"].Number;
            Ribbon(mask, n, res, ox, oy, r["pts"].Points, (width != 0 ? width : 4) + 1, 3);
        }
        foreach (var r in Rows(TileBlob.Rails)) Ribbon(mask, n, res, ox, oy, r["pts"].Points, 3, 3);
        foreach (var w in Rows(TileBlob.Water)) Polygon(mask, n, res, ox, oy, w["pts"].Points, 2);
        foreach (var b in Rows(TileBlob.Buildings)) Polygon(mask, n, res, ox, oy, b["pts"].Points, 1);
        // 2) land cover at the resolution of the cells; what is written later wins
        var land = new byte[Cells * Cells];
        foreach (var g in Rows(TileBlob.Green))
            if (Kinds.TryGetValue(g["kind"].Text, out var c)) Polygon(land, Cells, CellMetres, ox, oy, g["pts"].Points, c);
        foreach (var p in Rows(TileBlob.Parcels))
            if (Kinds.TryGetValue(p["use"].Text, out var c)) Polygon(land, Cells, CellMetres, ox, oy, p["pts"].Points, c);
        foreach (var collection in BgtLand)
            foreach (var f in Read(collection, key) ?? [])
            {
                var c = f.IsLine ? (byte)0 : BgtClass(collection, f.Surface);
                if (c == 0) continue;
                foreach (var ring in f.Rings) Polygon(land, Cells, CellMetres, ox, oy, ring, c);
            }
        foreach (var w in Rows(TileBlob.Water)) Polygon(land, Cells, CellMetres, ox, oy, w["pts"].Points, Water);
        // 3) the filtered mean per cell
        var k = (int)JsMath.Round(CellMetres / res);
        var colours = new double[]?[Cells * Cells];
        var classes = new byte[Cells * Cells];
        var usable = new List<(double Light, int At)>();
        for (var row = 0; row < Cells; row++)
        for (var column = 0; column < Cells; column++)
        {
            var cell = row * Cells + column;
            if (land[cell] == Water) { classes[cell] = Water; continue; }
            int built = 0, photo = 0;
            usable.Clear();
            for (var y = 0; y < k; y++)
            for (var x = 0; x < k; x++)
            {
                int px = (row * k + y) * n + column * k + x, o = px * 3;
                int r = rgb[o], g = rgb[o + 1], b = rgb[o + 2];
                if ((r > 250 && g > 250 && b > 250) || (r < 3 && g < 3 && b < 3)) continue; // no photo (outside the Netherlands)
                photo++;
                var m = mask[px];
                if (m == 1) { built++; continue; }
                if (m is 2 or 3 or 4) continue;
                var light = 0.299 * r + 0.587 * g + 0.114 * b;
                if (light < 30 || (r > 235 && g > 235 && b > 235)) continue; // shadow, cloud or glare
                usable.Add((light, o));
            }
            if (photo == 0) continue;
            if (built * 2 > k * k) { classes[cell] = Built; continue; }
            if (usable.Count < MinPixels) continue;
            usable.Sort((a, b) => a.Light != b.Light ? a.Light.CompareTo(b.Light) : a.At.CompareTo(b.At));
            int low = (int)Math.Floor(usable.Count * 0.2), high = Math.Max(low + 1, (int)Math.Ceiling(usable.Count * 0.85));
            double sr = 0, sg = 0, sb = 0;
            for (var q = low; q < high; q++)
            {
                var o = usable[q].At;
                sr += rgb[o];
                sg += rgb[o + 1];
                sb += rgb[o + 2];
            }
            var count = high - low;
            double[] mean = [sr / count, sg / count, sb / count];
            var cls = land[cell] != 0 ? land[cell] : ClassFromColour(mean[0], mean[1], mean[2]);
            if (Summer(mean, cls) is not { } summer) continue;
            colours[cell] = summer;
            classes[cell] = cls;
        }
        Smooth(colours, classes);
        return Encode(colours, classes);
    }

    // every cell the mean of itself and its neighbours of the same class (3 x 3)
    private static void Smooth(double[]?[] colours, byte[] classes)
    {
        var source = (double[]?[])colours.Clone();
        for (var row = 0; row < Cells; row++)
        for (var column = 0; column < Cells; column++)
        {
            var k = row * Cells + column;
            if (source[k] is null) continue;
            double r = 0, g = 0, b = 0;
            var count = 0;
            for (var dy = -1; dy <= 1; dy++)
            for (var dx = -1; dx <= 1; dx++)
            {
                int x = column + dx, y = row + dy;
                if (x < 0 || y < 0 || x >= Cells || y >= Cells) continue;
                var q = y * Cells + x;
                if (source[q] is not { } s || classes[q] != classes[k]) continue;
                r += s[0];
                g += s[1];
                b += s[2];
                count++;
            }
            colours[k] = [r / count, g / count, b / count];
        }
    }

    // a palette by median cut per class, places in proportion to the root of the number of cells; then the bytes of 'gk1'
    private static byte[] Encode(double[]?[] colours, byte[] classes)
    {
        var groups = new SortedDictionary<byte, List<int>>();
        for (var q = 0; q < colours.Length; q++)
        {
            if (colours[q] is null) continue;
            if (!groups.TryGetValue(classes[q], out var list)) groups[classes[q]] = list = [];
            list.Add(q);
        }
        var weights = groups.Values.Select(g => Math.Sqrt(g.Count)).ToList();
        var sum = weights.Sum();
        if (sum == 0) sum = 1;
        var budget = weights.Select(w => (int)Math.Max(1, Math.Floor(MaxPalette * w / sum))).ToList();
        while (budget.Sum() > MaxPalette) budget[budget.IndexOf(budget.Max())]--;
        var cells = new byte[colours.Length];
        Array.Fill(cells, None);
        var palette = new List<byte[]>();
        foreach (var ((cls, members), allowed) in groups.Zip(budget))
        {
            var boxes = new List<List<int>> { members };
            while (boxes.Count < allowed)
            {
                // split the box with the widest spread of one channel at its median
                int best = -1, channel = 0;
                double range = 0;
                for (var at = 0; at < boxes.Count; at++)
                {
                    if (boxes[at].Count < 2) continue;
                    for (var ch = 0; ch < 3; ch++)
                    {
                        double low = 255, high = 0;
                        foreach (var c in boxes[at])
                        {
                            var v = colours[c]![ch];
                            if (v < low) low = v;
                            if (v > high) high = v;
                        }
                        if (high - low > range) { range = high - low; best = at; channel = ch; }
                    }
                }
                if (best < 0 || range < 2) break;
                var box = boxes[best].ToList();
                box.Sort((p, r) => colours[p]![channel] != colours[r]![channel] ? colours[p]![channel].CompareTo(colours[r]![channel]) : p.CompareTo(r));
                var half = box.Count >> 1;
                boxes[best] = box[..half];
                boxes.Insert(best + 1, box[half..]);
            }
            foreach (var box in boxes)
            {
                double r = 0, g = 0, b = 0;
                foreach (var c in box)
                {
                    r += colours[c]![0];
                    g += colours[c]![1];
                    b += colours[c]![2];
                }
                var id = (byte)palette.Count;
                static byte Byte(double v) => (byte)Math.Max(0, Math.Min(255, JsMath.Round(v)));
                palette.Add([Byte(r / box.Count), Byte(g / box.Count), Byte(b / box.Count), cls]);
                foreach (var c in box) cells[c] = id;
            }
        }
        return [1, (byte)palette.Count, .. palette.SelectMany(p => p), .. cells];
    }
}

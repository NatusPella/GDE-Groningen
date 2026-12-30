using Gde.WorldBuilder.Derive;
using Gde.WorldBuilder.Nets;
using Gde.WorldBuilder.Profile;

namespace Gde.WorldBuilder.Province;

/// <summary>One built tile: the uncompressed blob and what the index says about it.</summary>
internal sealed record TileBlob(int I, int J, double Flags, byte[] Bytes, Row Counts, double MaxH)
{
    public string Source = "pbf";
    public bool Overlay;
}

/// <summary>The running ids per kind.</summary>
internal sealed class Ids
{
    private readonly Dictionary<string, double> _next = new(StringComparer.Ordinal);
    private const double Base = 20_000_000;

    public double Next(string kind)
    {
        var value = _next.GetValueOrDefault(kind, Base);
        _next[kind] = value + 1;
        return value;
    }

    /// <summary>One id for a piece of furniture, whatever number of tiles hold it.</summary>
    public readonly Dictionary<PackFeature, double> Furniture = new(ReferenceEqualityComparer.Instance);
}

/// <summary>What a tile gets besides its features.</summary>
internal sealed record TileExtras(List<Gde.WorldBuilder.Nets.Junctions.Node>? Junctions, Raster? Terrain);

/// <summary>tileBlob of scripts/world/build_corridor.mjs.</summary>
internal static class TileBuild
{
    private const double GreenWetFrac = 0.8;
    private const int HeightsType = 10, JunctionsType = 9, FurnitureType = 12, NavType = 13;

    private static readonly string[] PerTile = ["buildings", "roads", "water", "green", "trees", "rails", "canopies", "parcels"];

    private static readonly Dictionary<string, int> SectionOf = new(StringComparer.Ordinal)
    {
        ["buildings"] = 1, ["roads"] = 2, ["water"] = 3, ["green"] = 4, ["trees"] = 5, ["rails"] = 6, ["canopies"] = 7, ["parcels"] = 16,
    };

    private static readonly string[] Rules = ["free", "signal", "priority", "yield", "exit", "right"];

    private static Row Copy(Row row, double gid)
    {
        var copy = new Row { ["gid"] = gid };
        foreach (var (k, v) in row) copy[k] = v;
        return copy;
    }

    private static Row Clean(Row row)
    {
        var copy = new Row();
        foreach (var (k, v) in row)
            if (k != "bounds" && !k.StartsWith('_')) copy[k] = v;
        return copy;
    }

    /// <summary>-> null when the tile holds nothing.</summary>
    public static TileBlob? Build(int i, int j, IReadOnlyList<PackFeature> list, Ids ids, int flags, int builder, Row? stats,
        GreeneryContext greenery, TileExtras? extras = null)
    {
        var (ox, oy) = TileGrid.Origin(i, j);
        double x1 = ox + TileGrid.TileM, y1 = oy + TileGrid.TileM;
        var rows = PerTile.ToDictionary(k => k, _ => new List<Row>(), StringComparer.Ordinal);
        var trees = new List<TreeRow>();
        var groves = new List<Row>();
        var edgeBuildings = new List<Row>();
        var mapped = new List<object?>();
        var heights = new List<object?>();
        var pieces = extras?.Junctions is not null ? new Dictionary<Row, List<Row>>(ReferenceEqualityComparer.Instance) : null;
        foreach (var f in list)
        {
            switch (f.Kind)
            {
                case "furniture":
                {
                    if (!Js.Points(f.Row["pts"]).Any(p => p[0] >= ox && p[0] < x1 && p[1] >= oy && p[1] < y1)) continue;
                    if (!ids.Furniture.TryGetValue(f, out var id)) ids.Furniture[f] = id = ids.Next("furniture");
                    mapped.Add(Copy(f.Row, id));
                    continue;
                }
                case "buildings" or "canopies":
                    rows[f.Kind].Add(Copy(f.Row, ids.Next(f.Kind)));
                    continue;
                case "trees":
                    trees.Add(new TreeRow(f.Row.Dbl("x")!.Value, f.Row.Dbl("y")!.Value)
                    {
                        Gid = ids.Next("trees"), Species = f.Row.Dbl("species"), Height = f.Row.Dbl("height"), Flags = f.Row.Dbl("flags"),
                        RowSeed = f.Row.Dbl("rowSeed"), Tags = f.Row.Get("tags") as Row,
                    });
                    continue;
                case "water" or "green" or "parcels":
                {
                    if (Lines.ClipPolygon(Js.Points(f.Row["pts"]), ox, oy, x1, y1) is { Length: >= 4 } clipped)
                    {
                        var row = Copy(f.Row, ids.Next(f.Kind));
                        row["pts"] = clipped;
                        rows[f.Kind].Add(row);
                    }
                    continue;
                }
                case "edgeBuildings":
                    edgeBuildings.Add(f.Row);
                    continue;
                case "groves":
                {
                    if (Lines.ClipPolygon(Js.Points(f.Row["pts"]), ox, oy, x1, y1) is { Length: >= 4 } clipped)
                    {
                        var row = new Row();
                        foreach (var (k, v) in f.Row) row[k] = v;
                        row["pts"] = clipped;
                        groves.Add(row);
                    }
                    continue;
                }
            }
            var wayZ = f.Row.Get("z");
            foreach (var piece in Lines.ClipLine(Js.Points(f.Row["pts"]), ox, oy, x1, y1))
            {
                // a road's height profile goes into the heights section, cut to the piece
                var row = Copy(f.Row, ids.Next(f.Kind));
                row.Remove("z");
                row["pts"] = piece;
                rows[f.Kind].Add(row);
                if (wayZ is not null && f.Kind == "roads")
                {
                    var z = ProvinceProfile.CutZ(f.Row, piece);
                    double order = RoadNet.GradeOrder(new Way(row));
                    if (z is not null && !ProvinceProfile.IsFlat(z))
                    {
                        var st = RoadNet.SegmentStructures(Js.Truthy(row.Get("tunnel")), Js.Truthy(row.Get("bridge")), z, piece.Length);
                        heights.Add(new Row { ["gid"] = row["gid"], ["pnet"] = 0.0, ["z"] = z, ["st"] = st, ["ly"] = st.Select(_ => order).ToArray() });
                    }
                }
                if (pieces is not null && f.Kind == "roads")
                {
                    if (!pieces.TryGetValue(f.Row, out var own)) pieces[f.Row] = own = [];
                    own.Add(row);
                }
            }
        }
        // an outline cut at the tile edge can end up wholly in the water of this tile (issue #185)
        if (rows["green"].Count > 0 && rows["water"].Count > 0)
        {
            var wet = Placement.WaterIndex(rows["water"]);
            rows["green"] = rows["green"].Where(g => Js.Points(g["pts"]) is var p && (p.Length < 4 || Placement.WetFraction(p, wet) < GreenWetFrac)).ToList();
        }
        var junctions = new List<(string Key, Row Row)>();
        if (pieces is not null)
        {
            foreach (var node in extras!.Junctions!)
            {
                if (!(node.X >= ox && node.X < x1 && node.Y >= oy && node.Y < y1)) continue;
                var arms = new List<object?>();
                foreach (var arm in node.Arms)
                {
                    var v = arm.Road.Points[arm.Index];
                    foreach (var piece in pieces.GetValueOrDefault(arm.Road.Row) ?? [])
                    {
                        var q = Array.FindIndex(Js.Points(piece["pts"]), u => u[0] == v[0] && u[1] == v[1]);
                        if (q < 0) continue;
                        arms.Add(new List<object?>
                        {
                            piece["gid"], (double)q, (double)arm.Direction, (double)Array.IndexOf(Rules, arm.Rule), Js.R2(arm.Stop), arm.Enter ? 1.0 : 0.0,
                        });
                        break;
                    }
                }
                if (arms.Count >= 2)
                    junctions.Add((node.Key, new Row { ["k"] = node.Key, ["p"] = new[] { new[] { node.X, node.Y } }, ["c"] = node.Control, ["a"] = arms }));
            }
        }
        // what OSM maps, then the greenery hook, which adds the trees of the areas
        GreeneryHook.Run(new GreeneryTile
        {
            I = i, J = j, X0 = ox, Y0 = oy, Flags = flags, Water = rows["water"], Green = rows["green"], Roads = rows["roads"], Rails = rows["rails"],
            Buildings = rows["buildings"], EdgeBuildings = edgeBuildings, Groves = groves, Trees = trees,
        }, greenery);
        var nav = NavRows.Edges(rows["roads"], (r, _) => r["gid"]).Select(e =>
        {
            var (a, b) = (e["a"], e["b"]);
            e.Remove("a");
            e.Remove("b");
            e["p"] = new List<object?> { a, b };
            return (object?)e;
        }).ToList();

        var sections = new List<Section>();
        foreach (var kind in PerTile)
        {
            var table = kind == "trees"
                ? trees.Select(t =>
                {
                    var row = new Row { ["g"] = t.Gid, ["p"] = new[] { new[] { t.X, t.Y } } };
                    if (t.Species is { } species)
                    {
                        row["s"] = species;
                        if (t.Height is { } height) row["h"] = height;
                        if (t.Flags is { } treeFlags && treeFlags != 0) row["f"] = treeFlags;
                    }
                    return (object?)row;
                }).ToList()
                : rows[kind].Select(r => (object?)Clean(r)).ToList();
            if (table.Count > 0) sections.Add(new Section { Type = SectionOf[kind], Rows = table });
        }
        if (heights.Count > 0) sections.Add(new Section { Type = HeightsType, Rows = heights });
        if (junctions.Count > 0)
            sections.Add(new Section { Type = JunctionsType, Rows = junctions.OrderBy(q => q.Key, StringComparer.Ordinal).Select(q => (object?)q.Row).ToList() });
        if (nav.Count > 0) sections.Add(new Section { Type = NavType, Rows = nav });
        if (mapped.Count > 0) sections.Add(new Section { Type = FurnitureType, Rows = mapped });
        if (sections.Count == 0) return null;
        if (extras?.Terrain is { } terrain) sections.Add(new Section { Type = Gdt.RasterType, Raster = terrain });

        var counts = new Row();
        foreach (var kind in PerTile)
        {
            var count = kind == "trees" ? trees.Count : rows[kind].Count;
            if (count > 0) counts[kind] = (double)count;
        }
        if (mapped.Count > 0) counts["furniture"] = (double)mapped.Count;
        if (junctions.Count > 0) counts["junctions"] = (double)junctions.Count;
        if (stats is not null)
        {
            void Add(string key, double value) => stats[key] = (stats.Dbl(key) ?? 0) + value;
            foreach (var (k, v) in counts) Add(k, (double)v!);
            if (heights.Count > 0) Add("heights", heights.Count);
            var sources = (Row)stats["hsrc"]!;
            foreach (var b in rows["buildings"])
            {
                var source = b.Str("hsrc") ?? "undefined";
                sources[source] = (sources.Dbl(source) ?? 0) + 1;
            }
            Add("tiles", 1);
        }
        var maxH = 0.0;
        foreach (var b in rows["buildings"])
            if ((b.Dbl("h") ?? 0) > maxH) maxH = b.Dbl("h")!.Value;
        return new TileBlob(i, j, flags, Gdt.Encode(new Blob(i, j, (uint)flags, builder, sections)), counts, maxH);
    }
}

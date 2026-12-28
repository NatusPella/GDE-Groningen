namespace Gde.WorldBuilder;

/// <summary>A tree row of a tile: [x, y, species, height in dm, flags] with what the builder keeps beside it.</summary>
internal sealed class TreeRow(double x, double y)
{
    public double X = x, Y = y;
    public double? Species, Height, Flags, RowSeed, Gid;
    public Row? Tags;
}

/// <summary>The rows of one tile by kind, as the greenery hook sees them.</summary>
internal sealed class GreeneryTile
{
    public int I, J, Flags;
    public double X0, Y0, Size = TileGrid.TileM;
    public List<Row> Water = [], Green = [], Roads = [], Rails = [], Buildings = [], EdgeBuildings = [], Groves = [];
    public List<TreeRow> Trees = [];
}

/// <summary>What the build gives the hook besides the tile's rows (setGreeneryContext).</summary>
internal sealed class GreeneryContext
{
    public Func<int, int, List<Crown>?>? CrownsFor;
    public Func<double, double, bool>? CoverAt;
    public bool City;
    public Clearings? Clearings;
}

/// <summary>
/// greeneryHook of game/js/builderhooks.js: a species for every mapped tree and new trees in the areas OSM maps without
/// single trees. Its `legacy` variant (--bomen-oud, only a before/after measurement) is not ported; the furniture hook
/// stores nothing.
/// </summary>
internal static class GreeneryHook
{
    public const double FillGid0 = 20_000_000;
    private const int RuralMax = 18, OverlayFlag = 64;

    private static double[][] Pts(Row r) => (double[][])r["pts"]!;

    private static (double X, double Y) Middle(double[][] p)
    {
        double x = 0, y = 0;
        foreach (var q in p) { x += q[0] / p.Length; y += q[1] / p.Length; }
        return (x, y);
    }

    private static double Hash2(double a, double b) => OsmAdapter.Hash2(a, b);

    public static void Run(GreeneryTile tile, GreeneryContext context)
    {
        List<Row> water = tile.Water, green = tile.Green, roads = tile.Roads, groves = tile.Groves;
        var trees = tile.Trees;
        var w = new SegmentIndex(water, closed: true);
        var r = new SegmentIndex(roads);
        var rl = new SegmentIndex(tile.Rails);
        var b = new SegmentIndex([.. tile.Buildings, .. tile.EdgeBuildings], closed: true);
        double Width(int n) => roads[n].Dbl("width") is { } v && v != 0 ? v : 4;
        double RoadPad(int n) => Width(n) / 2 + (roads[n].Str("cat") == "foot" ? 1.2 : 2);
        double RoadHalf(int n) => Width(n) / 2;
        double RoadKerb(int n) => roads[n].Str("cat") == "foot" ? 0.6 : Width(n) / 2 + 0.8;
        double WaterDist(double x, double y) => w.Inside(x, y) ? 0 : w.Dist(x, y, 40);
        var areas = new SegmentIndex(green.Where(g => g.Str("kind") is "forest" or "park" or "cemetery" or "garden").ToList(), closed: true);
        string PlaceAt(double x, double y)
        {
            var g = areas.Which(x, y);
            return g is null ? "street" : g.Str("kind") == "garden" ? "park" : g.Str("kind")!;
        }
        string? RoadAt(double x, double y)
        {
            var k = r.Nearest(x, y, 12, RoadHalf);
            return k < 0 ? null : roads[k].Str("cat");
        }
        // open country: few building middles round the spot
        var built = new Dictionary<double, int>();
        foreach (var building in tile.Buildings)
        {
            var (x, y) = Middle(Pts(building));
            var k = Math.Floor(x / 80) * 100003 + Math.Floor(y / 80);
            built[k] = built.GetValueOrDefault(k) + 1;
        }
        bool RuralAt(double x, double y)
        {
            var n = 0;
            for (var i = -1; i <= 1; i++)
                for (var j = -1; j <= 1; j++) n += built.GetValueOrDefault((Math.Floor(x / 80) + i) * 100003 + Math.Floor(y / 80) + j);
            return n < RuralMax;
        }
        var yards = new SegmentIndex(groves.Where(g => g.Str("cls") == "farmyard").ToList(), closed: true);
        bool FarmAt(double x, double y) => yards.Inside(x, y) || yards.Dist(x, y, 40) < 40;
        var leafy = new SegmentIndex(groves.Where(g => g.Str("cls") == "forest" && Js.Truthy(g.Get("leaf"))).ToList(), closed: true);
        string? LeafAt(double x, double y) => leafy.Which(x, y)?.Str("leaf");
        TreeSpot SpotAt(double x, double y, string? place = null)
        {
            place ??= PlaceAt(x, y);
            return new TreeSpot { Water = WaterDist(x, y), Place = place, Rural = RuralAt(x, y), Farm = FarmAt(x, y), Leaf = LeafAt(x, y) };
        }

        // the mapped trees: a row of five or more in a near straight line is one species
        var mapped = trees.Where(t => ((int)(t.Flags ?? 0) & Greenery.Fill) == 0).ToList();
        var at = mapped.Select(t => (t.X, t.Y)).ToList();
        var inRow = Greenery.FindRows(at);
        var churches = tile.Buildings.Where(q => q.Str("type") is "church" or "chapel" or "cathedral").Select(q => Middle(Pts(q))).ToList();
        var cityTile = context.City || (tile.Flags & OverlayFlag) != 0;
        var crowns = context.CrownsFor?.Invoke(tile.I, tile.J);
        (Dictionary<int, double> HeightOf, List<Crown> Extra)? merged = crowns is null ? null : TreePlacement.MergeCrowns(at, crowns);
        for (var i = 0; i < mapped.Count; i++)
        {
            var t = mapped[i];
            if (t.Species >= 0) continue;
            double x = t.X, y = t.Y;
            var tags = t.Tags;
            var species = Greenery.SpeciesFromTags(tags);
            if (species < 0)
            {
                var spot = SpotAt(x, y) with
                {
                    Church = churches.Any(c => JsMath.Hypot(c.X - x, c.Y - y) < 60), Road = RoadAt(x, y), Needle = tags.Str("leaf_type") == "needleleaved",
                };
                if (t.RowSeed is { } seed) spot.RowSeed = seed;
                else if (inRow[i] >= 0) spot.RowSeed = Hash2(at[inRow[i]].X, at[inRow[i]].Y);
                species = Greenery.SpeciesFor(spot, Hash2(x, y));
            }
            t.Species = species;
            t.Height = Greenery.HeightFor(species, Hash2(y * 0.5, x * 0.5));
            var flags = (int)(t.Flags ?? 0) | (inRow[i] >= 0 || t.RowSeed is not null ? Greenery.InRow : 0);
            // the height: OSM's tag, else the canopy model's measured crown over the tree, else the species'
            var tag = tags.Str("height") ?? "";
            var comma = tag.IndexOf(',');
            var height = Js.ParseFloat(comma >= 0 ? tag[..comma] + "." + tag[(comma + 1)..] : tag);
            if (height > 2 && height < 45) t.Height = JsMath.Round(height * 10);
            else if (merged is { } m && m.HeightOf.TryGetValue(i, out var dm))
            {
                t.Height = TreePlacement.CrownHeightDm(dm / 10);
                flags |= Greenery.Ahn;
            }
            t.Flags = flags;
        }

        // where a new tree may stand
        var near = new Dictionary<double, List<(double X, double Y)>>();
        void AddNear(double x, double y)
        {
            var k = Math.Floor(x / 8) * 100003 + Math.Floor(y / 8);
            if (!near.TryGetValue(k, out var l)) near[k] = l = [];
            l.Add((x, y));
        }
        foreach (var t in trees) AddNear(t.X, t.Y);
        bool NearTree(double x, double y, double reach)
        {
            for (var i = -1; i <= 1; i++)
                for (var j = -1; j <= 1; j++)
                {
                    if (!near.TryGetValue((Math.Floor(x / 8) + i) * 100003 + Math.Floor(y / 8) + j, out var l)) continue;
                    foreach (var p in l)
                        if (JsMath.Hypot(p.X - x, p.Y - y) < reach) return true;
                }
            return false;
        }
        bool Keep(double x, double y, double gap = 4, bool measured = false)
        {
            if (w.Inside(x, y) || w.Dist(x, y, 2) < 1.5) return false;
            if (r.Dist(x, y, 12, measured ? RoadKerb : RoadPad) < 0) return false;
            if (rl.Dist(x, y, 5) < 4) return false;
            if (b.Inside(x, y) || b.Dist(x, y, 3) < 2.5) return false;
            if (context.CoverAt is not null && context.CoverAt(x, y)) return false;
            if (context.Clearings is not null && context.Clearings.Contains(x, y)) return false;
            return !NearTree(x, y, gap);
        }
        var added = 0;
        var gid0 = FillGid0 + ((tile.I + 2000.0) * 4000 + (tile.J + 2000)) * 4096;
        bool Add(double x, double y, int species, double height, int flags)
        {
            if (added >= TreePlacement.TileTreeCap) return false;
            trees.Add(new TreeRow(x, y) { Species = species, Height = height, Flags = flags, Gid = gid0 + added++ });
            AddNear(x, y);
            return true;
        }

        // the canopy model's crowns OSM does not have
        if (merged is { } canopy && !cityTile)
        {
            foreach (var c in canopy.Extra)
            {
                double x = JsMath.Round(c.X * 10) / 10, y = JsMath.Round(c.Y * 10) / 10;
                if (!Keep(x, y, 2.5, true)) continue;
                var place = PlaceAt(x, y);
                var species = TreePlacement.SpeciesHintFromCrown(c.H, c.R) is { } hint
                    ? Greenery.IndexOf(hint)
                    : Greenery.SpeciesFor(SpotAt(x, y, place) with { Road = RoadAt(x, y) }, Hash2(x * 0.7, y * 1.3));
                if (!Add(x, y, species, TreePlacement.CrownHeightDm(c.H), Greenery.Ahn | (place != "street" ? Greenery.Fill : 0))) break;
            }
            return;
        }

        // no canopy model: the area rules, in the order of how sure the area is of its trees
        void FillArea(double[][] ring, GroveRule rule, string place, double salt = 0, List<double[]>? points = null, bool farm = false)
        {
            var pick = points ?? Greenery.FillPolygon(ring, rule.Spacing, rule.Open, (x, y) => Keep(x, y), rule.Salt ?? salt);
            foreach (var p in pick)
            {
                double x = p[0], y = p[1];
                if (points is not null && !Keep(x, y)) continue;
                var spot = SpotAt(x, y, place);
                if (farm) { spot.Farm = true; spot.Rural = true; }
                var species = Greenery.SpeciesFor(spot, Hash2(x * 0.7, y * 1.3));
                var height = TreePlacement.RuleHeight(rule, Hash2(y, x * 0.9)) ?? Greenery.HeightFor(species, Hash2(y, x * 0.9));
                if (!Add(x, y, species, height, Greenery.Fill)) return;
            }
        }
        for (var gi = 0; gi < green.Count; gi++)
        {
            var kind = green[gi].Str("kind");
            if (kind is "forest" or "cemetery") FillArea(Pts(green[gi]), kind == "forest" ? TreePlacement.Forest : TreePlacement.Cemetery, kind, gi % 97);
        }
        if (cityTile) return;
        foreach (var g in groves)
            if (g.Str("cls") == "orchard") FillArea(Pts(g), TreePlacement.Orchard, "orchard", points: TreePlacement.OrchardRows(Pts(g), g.Get("axis") as double[]));
        // a tile edge cut the yard: no belt along the cut
        bool OnEdge(double[] a, double[] c)
        {
            double x0 = tile.X0, y0 = tile.Y0, s = tile.Size;
            bool On(double v, double o) => Math.Abs(v - o) < 0.05 || Math.Abs(v - o - s) < 0.05;
            return (On(a[0], x0) && On(c[0], x0) && Math.Abs(a[0] - c[0]) < 0.05) || (On(a[1], y0) && On(c[1], y0) && Math.Abs(a[1] - c[1]) < 0.05);
        }
        foreach (var g in groves)
            if (g.Str("cls") == "farmyard")
                FillArea(Pts(g), TreePlacement.Belt, "belt", farm: true, points: TreePlacement.BeltAlong(Pts(g), (x, y) => r.Dist(x, y, 14, RoadHalf) < 10, OnEdge));
        for (var gi = 0; gi < green.Count; gi++)
        {
            var kind = green[gi].Str("kind");
            if (kind is "park" or "garden") FillArea(Pts(green[gi]), kind == "park" ? TreePlacement.Park : TreePlacement.Garden, kind == "garden" ? "garden" : "park", gi % 97);
        }
        foreach (var g in groves)
            if (g.Str("cls") == "scrub") FillArea(Pts(g), TreePlacement.Scrub, "scrub");
        foreach (var g in groves)
            if (g.Str("cls") == "residential")
                FillArea(Pts(g), TreePlacement.Yard, "yard", points: TreePlacement.YardTrees(Pts(g), (x, y) => r.Dist(x, y, TreePlacement.YardBack + 1, RoadHalf)));
    }
}

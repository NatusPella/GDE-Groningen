namespace Gde.WorldBuilder.Derive;

/// <summary>The pass over the pack edges (collect) and the pack itself (shared), see road_facades.mjs.</summary>
internal sealed record Share(OrderedDictionary<string, List<Span>>? Collect = null, IReadOnlyDictionary<string, List<Span>>? Shared = null);

/// <summary>deriveFeatures of scripts/world/derive_tiles.mjs: what the city's map derives from the raw rows, per pack.</summary>
internal static class Derivation
{
    /// <summary>-> the features (buildings derived, canopies, cut ways) and the counts under the JavaScript names.</summary>
    public static (List<PackFeature> Features, Row Stats) Run(List<PackFeature> feats, Share? share = null, bool clear = true, bool clip = true, bool facades = true)
    {
        var bFeats = feats.Where(f => f.Kind == "buildings").ToList();
        var rFeats = feats.Where(f => f.Kind == "roads").ToList();
        var buildings = bFeats.Select(f => f.Row).ToList();
        var roads = rFeats.Select(f => f.Row).ToList();
        var stats = new Row
        {
            ["buildings"] = (double)buildings.Count, ["moved"] = 0.0, ["merged"] = 0.0, ["canopies"] = 0.0, ["lifted"] = 0.0, ["clipped"] = 0.0, ["trimmed"] = 0.0,
            ["afloat"] = 0.0, ["floated"] = 0.0, ["wetRescued"] = 0.0, ["wetDropped"] = 0.0, ["narrowed"] = 0.0, ["narrowPieces"] = 0.0,
        };
        void Again()
        {
            bFeats = feats.Where(f => f.Kind == "buildings").ToList();
            buildings = bFeats.Select(f => f.Row).ToList();
        }
        stats["trimmed"] = (double)WaterDerive.TrimWaterways(feats);
        var (cut, joined, dropped) = WaterDerive.CutDitches(feats);
        stats["ditchCut"] = (double)cut;
        stats["ditchJoined"] = (double)joined;
        stats["ditchDropped"] = (double)dropped;
        stats["afloat"] = (double)WaterDerive.SlideOutOfWater(feats);
        stats["floated"] = (double)WaterDerive.FloatStuckSheds(feats);
        var rescue = WaterDerive.RescueStuckWaterBuildings(feats);
        stats["wetRescued"] = (double)rescue.Rescued;
        stats["wetDropped"] = (double)rescue.Dropped;
        if (rescue.Dropped > 0) Again();
        if (clear && buildings.Count > 0 && roads.Count > 0)
        {
            var was = buildings.Select(b => b["pts"]).ToList();
            Clearance.ClearFootprints(roads, buildings);
            stats["moved"] = (double)buildings.Where((b, i) => !ReferenceEquals(b["pts"], was[i])).Count();
            var extra = WaterDerive.DropStillWetBuildings(feats);
            if (extra > 0)
            {
                stats["wetDropped"] = (double)(rescue.Dropped + extra);
                Again();
            }
        }
        var rowFeat = new Dictionary<Row, PackFeature>(ReferenceEqualityComparer.Instance);
        foreach (var f in bFeats) rowFeat[f.Row] = f;
        var ringRoads = roads.Where(r => !r.Has("bridge") && !r.Has("tunnel") && !(r.N("layer") > 0)).ToList();
        var water = feats.Where(f => f.Kind == "water").Select(f => f.Row).ToList();
        var rails = feats.Where(f => f.Kind == "rails").Select(f => f.Row).ToList();
        var (kept, canopies) = BuildingDerive.Derive(buildings, roads, ringRoads, water, rails);
        stats["canopies"] = (double)canopies.Count;
        stats["merged"] = (double)(buildings.Count - kept.Count - canopies.Count);
        var grid = new SpatialGrid<Row>(80);
        foreach (var b in kept)
        {
            var box = Geo2.Bounds(b.Pts());
            b["bounds"] = box;
            grid.Insert(b, box);
        }
        BuildingDerive.LiftNestedRoofs(kept, grid);
        stats["lifted"] = (double)kept.Count(b => b.Has("lift"));
        var baseFeats = rFeats;
        if (facades && kept.Count > 0 && roads.Count > 0)
        {
            var fit = StreetSpace.Fit(roads, kept);
            stats["streetSpace"] = (double)fit.Fitted;
            stats["streetWidened"] = (double)fit.Widened;
            stats["streetMoved"] = (double)fit.Moved;
            var n = Facades.Narrow(roads, kept, share?.Collect, share?.Shared);
            stats["narrowed"] = (double)n.Narrowed;
            stats["narrowPieces"] = (double)n.Pieces;
            if (n.Narrowed > 0)
            {
                var featOf = new Dictionary<Row, PackFeature>(ReferenceEqualityComparer.Instance);
                foreach (var f in rFeats) featOf[f.Row] = f;
                baseFeats = roads.Select(r => featOf.GetValueOrDefault(r) ?? new PackFeature("roads", r)).ToList();
            }
        }
        if (share?.Collect is not null) return (feats, stats);
        var roadFeats = baseFeats;
        if (clip && kept.Count > 0 && roads.Count > 0)
        {
            var roadGrid = new SpatialGrid<Row>(80);
            foreach (var r in roads)
            {
                var box = Geo2.Bounds(r.Pts());
                r["bounds"] = box;
                roadGrid.Insert(r, box);
            }
            var (after, cuts) = new Passages(roadGrid).Clip(roads, kept, grid);
            stats["clipped"] = (double)cuts;
            if (cuts > 0)
            {
                var was = new Dictionary<Row, PackFeature>(ReferenceEqualityComparer.Instance);
                foreach (var f in baseFeats) was[f.Row] = f;
                roadFeats = after.Select(r => was.GetValueOrDefault(r) ?? new PackFeature("roads", r)).ToList();
            }
            foreach (var f in roadFeats) f.Row.Remove("bounds");
        }
        foreach (var b in kept)
        {
            b.Remove("bounds");
            b["passages"] = null;
            b["_doors"] = null;
        }
        var result = feats.Where(f => f.Kind != "buildings" && f.Kind != "roads").ToList();
        foreach (var b in kept) result.Add(rowFeat[b]);
        foreach (var c in canopies)
        {
            c.Remove("bounds");
            result.Add(new PackFeature("canopies", c));
        }
        result.AddRange(roadFeats);
        return (result, stats);
    }
}

using System.Text.Json;

namespace Gde.Baker.Models.Kits;

/// <summary>
/// A building of the map tiles one of the everyday kits fits (kitBuilder of landmarks3d.js): the kit's geometry turned
/// onto the footprint, about the middle of its ring, with the end windows of the story's flat (hero_export.mjs).
/// </summary>
internal sealed partial class RegionKits
{
    // Only kinds whose frozen models come out the same are listed.
    private static readonly string[] TileKinds = ["school", "factory", "silo", "flat", "farm", "museum", "pub", "gemaal", "sporthal", "church", "chapel"];

    private static void RegisterTiles(ModelRegistry registry)
    {
        foreach (var kind in TileKinds) registry.Add("landmark3d:kit:" + kind, OnTiles);
    }

    private static Framing.Model OnTiles(JsonElement input)
    {
        var b = input.GetProperty("b");
        var item = b.GetProperty("_kitItem");
        var record = LandmarkParams.Of(item) ?? throw new InvalidDataException("no parameters for " + item);
        var p = new KitParams(record);
        var church = p.Str("kit") == "church";
        // a church of the tiles: the tower to the west and no mound (kitBuilder, p.kit === 'church')
        if (church)
        {
            var node = System.Text.Json.Nodes.JsonObject.Create(record)!;
            node["wierde"] = false;
            if (Jm.Cos(p.Num("angle")) < 0) node["angle"] = p.Num("angle") + Math.PI;
            p = new KitParams(JsonSerializer.SerializeToElement(node));
        }
        var parts = Geometry(p, true);
        double px = p.Num("x"), py = p.Num("y"), angle = p.Num("angle");
        double ca = Jm.Cos(angle), sa = Jm.Sin(angle);
        // five centimetres a wall inwards, so a neighbour of the tiles does not show through
        double fx = church ? 1 : 1 - 0.1 / p.Or("len", 20), fz = church ? 1 : 1 - 0.1 / p.Or("wid", 10);
        var ring = input.GetProperty("ring").EnumerateArray().Select(q => (X: q[0].GetDouble(), Y: q[1].GetDouble())).ToList();
        double cx = ring.Aggregate(0.0, (s, q) => s + q.X) / ring.Count, cy = ring.Aggregate(0.0, (s, q) => s + q.Y) / ring.Count;
        var model = new Framing.Model();
        void Vertex(double x, double h, double y)
        {
            model.Pos.Add((float)((float)x - cx));
            model.Pos.Add((float)h);
            model.Pos.Add((float)((float)y - cy));
        }
        // body and glow are plain, glass is its own group; the sails of a mill are not drawn on the tiles
        for (var group = 0; group < 3; group++)
            foreach (var t in parts.Body.Triangles(group))
            {
                foreach (var corner in (ReadOnlySpan<V3>)[t.A, t.B, t.C])
                {
                    double x = (float)corner.X * fx, z = (float)corner.Z * fz;
                    Vertex(px + x * ca - z * sa, (float)corner.Y - 0.05, py + x * sa + z * ca);
                }
                model.Col.Add(Colour.Pack(Colour.Stored(t.Colour), group == KitBuilder.Glass ? 2 : 0));
            }
        if (b.TryGetProperty("_homeTower", out var home) && home.ValueKind is not (JsonValueKind.False or JsonValueKind.Null)) EndWindows(model, p, cx, cy);
        return model;
    }

    /// <summary>endWindows of hero_export.mjs: windows on both end walls, from the first floor up.</summary>
    private static void EndWindows(Framing.Model model, KitParams p, double cx, double cy)
    {
        double angle = p.Num("angle"), len = p.Len, wid = p.Wid, ca = Jm.Cos(angle), sa = Jm.Sin(angle);
        var face = (len / 2 + 0.09) * (1 - 0.1 / len);
        var bays = (int)Math.Max(2, Math.Floor(wid / 3.2));
        const uint glass = 0x28221c | (15u << 24);
        foreach (var s in (ReadOnlySpan<double>)[-1, 1])
            for (var f = 1; f < p.Num("levels"); f++)
                for (var i = 0; i < bays; i++)
                {
                    var middle = -wid / 2 + wid * (i + 0.5) / bays;
                    (double, double, double) Corner(double u, double h)
                    {
                        double lx = s * face, lz = middle - s * u;
                        return (p.Num("x") + lx * ca - lz * sa - cx, h - 0.05, p.Num("y") + lx * sa + lz * ca - cy);
                    }
                    var a = Corner(-0.7, f * 3 + 1.05);
                    var b = Corner(0.7, f * 3 + 1.05);
                    var c = Corner(0.7, f * 3 + 2.55);
                    var d = Corner(-0.7, f * 3 + 2.55);
                    foreach (var (x, h, y) in new[] { a, b, c, a, c, d })
                    {
                        model.Pos.Add((float)x);
                        model.Pos.Add((float)h);
                        model.Pos.Add((float)y);
                    }
                    model.Col.Add(glass);
                    model.Col.Add(glass);
                }
    }
}

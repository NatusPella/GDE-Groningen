using System.Numerics;
using Gde.World;

namespace Gde.Baker;

/// <summary>
/// The coarsest level of detail, seen from kilometres away: fields, woods, large water, main roads, rails and per
/// hectare one block for the buildings. Positions relative to the tile origin.
/// </summary>
internal sealed partial class TileBaker
{
    private const float MinimumField = 1500, MinimumWater = 300, BlockSize = 100;

    public (BakedMesh Land, BakedMesh Water) Horizon(Dictionary<int, Table> tables)
    {
        const int rails = 6, parcels = 16;
        var land = new BakedMesh { Kind = MeshKind.Ground };
        var water = new BakedMesh { Kind = MeshKind.Water };
        Coarse(land, Vector2.Zero, new(1000, 0), new(1000, 1000), -0.6f, Land);
        Coarse(land, Vector2.Zero, new(1000, 1000), new(0, 1000), -0.6f, Land);

        void Fields(int section, string key, Func<string, (uint Color, float Lift)?> look, float height)
        {
            if (!tables.TryGetValue(section, out var t)) return;
            for (var row = 0; row < t.Rows; row++)
            {
                if (look(t.Text(key, row)) is not var (color, _)) continue;
                var ring = Ring(t.Points("pts", row));
                if (ring.Count < 3 || MathF.Abs(Polygons.Area(ring)) < MinimumField) continue;
                foreach (var (a, b, c) in Polygons.Triangulate(ring)) Coarse(land, a, b, c, height, color);
            }
        }
        Fields(parcels, "use", Parcel, -0.5f);
        Fields(Gdt.Green, "kind", kind => kind is "forest" or "park" ? Green(kind) : null, -0.45f);

        foreach (var w in _waters)
            if (Polygons.Area(w.Ring) >= MinimumWater)
                foreach (var (a, b, c) in w.Triangles) Coarse(water, a, b, c, -0.35f, Wet);

        foreach (var road in _roads)
        {
            if (!road.Draw || road.Tunnel || road.Category is not ("major" or "normal")) continue;
            var from = 0;
            for (var i = 1; i < road.Points.Length; i++)
            {
                // bends shorter than this are not seen from the horizon
                if (i < road.Points.Length - 1 && Vector2.Distance(road.Points[from], road.Points[i]) < 40) continue;
                Vector2 a = road.Points[from], b = road.Points[i];
                if (a != b)
                {
                    var side = Vector2.Normalize(new Vector2(a.Y - b.Y, b.X - a.X));
                    Ribbon(land, a, b, side, side, road.Z[from], road.Z[i], road.Half, Asphalt);
                }
                from = i;
            }
        }

        if (tables.TryGetValue(rails, out var rail))
            for (var row = 0; row < rail.Rows; row++)
            {
                var source = rail.Points("pts", row);
                if (source.Length < 2 || !Inside(source[0]) || rail.Text("service", row).Length > 0) continue;
                Vector2 a = Local(source[0]), b = Local(source[^1]);
                for (var i = 1; i < source.Length; i++)
                {
                    b = Local(source[i]);
                    if (i < source.Length - 1 && Vector2.Distance(a, b) < 40) continue;
                    if (a != b)
                    {
                        var side = Vector2.Normalize(new Vector2(a.Y - b.Y, b.X - a.X));
                        Ribbon(land, a, b, side, side, 0.05f, 0.05f, 2, Gravel);
                    }
                    a = b;
                }
            }

        if (tables.TryGetValue(Gdt.Buildings, out var buildings)) Blocks(land, buildings);
        return (land, water);
    }

    private void Blocks(BakedMesh mesh, Table t)
    {
        var blocks = new SortedDictionary<(int, int), (float Area, float Height, Vector2 Centre, uint Roof)>();
        for (var row = 0; row < t.Rows; row++)
        {
            if (t.Points("pts", row) is not [var first, ..] points || !Inside(first)) continue;
            var ring = Ring(points);
            if (ring.Count < 3) continue;
            var area = MathF.Abs(Polygons.Area(ring));
            var height = (float)t.Number("hm", row, 7);
            var centre = Centre(ring);
            var type = t.Text("type", row);
            var roof = Style.Rgb(rules.Of(t, row, originX + centre.X, originY + centre.Y, (float)t.Number("h", row, 2), BuildingRules.ArchetypeOf(type, (float)t.Number("h", row, 2))).Roof);
            // towers, churches and silos stay recognisable on their own
            if (height > 22)
            {
                var side = MathF.Max(3, MathF.Sqrt(area) / 2);
                Geometry.Box(mesh, centre, 0, height, side, side, 0, roof);
                continue;
            }
            var key = ((int)MathF.Floor(centre.X / BlockSize), (int)MathF.Floor(centre.Y / BlockSize));
            var block = blocks.GetValueOrDefault(key);
            blocks[key] = (block.Area + area, block.Height + height * area, block.Centre + centre * area, block.Area > area ? block.Roof : roof);
        }
        foreach (var block in blocks.Values)
        {
            if (block.Area < 80) continue;
            var half = MathF.Min(BlockSize * 0.45f, MathF.Sqrt(block.Area) / 2);
            Geometry.Box(mesh, block.Centre / block.Area, 0, block.Height / block.Area * 0.8f, half, half, 0, block.Roof);
        }
    }
}

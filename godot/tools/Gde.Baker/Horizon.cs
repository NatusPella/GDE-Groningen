using System.Numerics;
using Gde.World;

namespace Gde.Baker;

/// <summary>
/// The coarsest level of detail, seen from kilometres away: fields, woods, large water, main roads, rails and per
/// hectare one block for the buildings and one crown for the trees, plus the models of the tall landmarks.
/// Positions relative to the tile origin.
/// </summary>
internal sealed partial class TileBaker
{
    private const float MinimumField = 1500, MinimumWater = 300, BlockSize = 100;
    // landmark models from this height on stand in the skyline, and a cell of BlockSize needs this many tree clumps
    private const float SkylineHeight = 18;
    private const int CrownClumps = 3;
    /// <summary>Texture coordinate that tells horizon.gdshader a face is foliage: it shows from closer by than the rest.</summary>
    private static readonly Vector2 Foliage = new(-1, 0);

    /// <summary>Only what <see cref="Horizon"/> needs from a tile, so it can be baked again without the rest.</summary>
    public void ReadForHorizon(Dictionary<int, Table> tables)
    {
        if (tables.TryGetValue(Gdt.Water, out var water)) ReadWater(water, tables.GetValueOrDefault(Gdt.Roads));
        ReadSea();
        ReadPatches();
        if (tables.TryGetValue(Gdt.Roads, out var roads)) ReadRoads(roads);
        if (tables.TryGetValue(Gdt.Trees, out var trees)) Trees(trees);
    }

    public (BakedMesh Land, BakedMesh Water) Horizon(Dictionary<int, Table> tables)
    {
        const int rails = 6, parcels = 16;
        var land = new BakedMesh { Kind = MeshKind.Ground };
        var water = new BakedMesh { Kind = MeshKind.Water };
        CoarseGround(land, 4, -0.6f);

        void Fields(int section, string key, Func<string, (uint Color, float Lift)?> look, float height)
        {
            if (!tables.TryGetValue(section, out var t)) return;
            for (var row = 0; row < t.Rows; row++)
            {
                if (look(t.Text(key, row)) is not var (color, _)) continue;
                var ring = Ring(t.Points("pts", row));
                if (ring.Count < 3 || MathF.Abs(Polygons.Area(ring)) < MinimumField) continue;
                foreach (var (a, b, c) in Polygons.Triangulate(ring)) Coarse(land, a, b, c, height, Photographed(color, (a + b + c) / 3, 60));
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

        var landmarks = SkylineModels(land);
        if (tables.TryGetValue(Gdt.Buildings, out var buildings)) Blocks(land, buildings, landmarks);
        Crowns(land);
        return (land, water);
    }

    // the tall landmarks with their own far model, so that the skyline reads from the countryside
    private List<Vector2> SkylineModels(BakedMesh mesh)
    {
        var stamped = new List<Vector2>();
        var (i, j) = Heroes.Tile(originX, originY);
        foreach (var place in heroes.In(i, j))
        {
            if (place.Far < 0) continue;
            var model = heroes.Models[place.Far];
            if (!model.Any(t => MathF.Max(t.A.Y, MathF.Max(t.B.Y, t.C.Y)) >= SkylineHeight)) continue;
            var at = Local(new Point(place.X, place.Y));
            Stamp(mesh, model, at, place.Y0, place.Angle);
            stamped.Add(at);
        }
        return stamped;
    }

    // woods and lanes as low crowns, one per cell of BlockSize with enough trees in it
    private void Crowns(BakedMesh mesh)
    {
        const uint leaves = 0xff2c5138, lighter = 0xff33603f;
        var cells = new SortedDictionary<(int, int), (Vector2 Sum, float Scale, int Count)>();
        foreach (var clump in _farTrees)
        {
            var at = new Vector2(clump.X, clump.Z);
            var key = ((int)MathF.Floor(at.X / BlockSize), (int)MathF.Floor(at.Y / BlockSize));
            var cell = cells.GetValueOrDefault(key);
            cells[key] = (cell.Sum + at, cell.Scale + clump.Scale, cell.Count + 1);
        }
        foreach (var (key, cell) in cells)
        {
            if (cell.Count < CrownClumps) continue;
            var centre = cell.Sum / cell.Count;
            var half = MathF.Min(BlockSize * 0.55f, MathF.Sqrt(cell.Count * 500f) / 2);
            var height = Math.Clamp(cell.Scale / cell.Count * 12, 7, 17);
            var yaw = Style.Unit(originX + key.Item1, originY + key.Item2, 1) * MathF.Tau;
            var colour = Style.Unit(originX + key.Item1, originY + key.Item2, 2) < 0.5f ? leaves : lighter;
            Frustum(mesh, centre, 0, height, half, half * 0.55f, yaw, colour, Foliage);
        }
    }

    // four sides that lean in and a top
    private static void Frustum(BakedMesh mesh, Vector2 centre, float bottom, float top, float halfBottom, float halfTop, float yaw, uint color, Vector2 mark)
    {
        var x = new Vector2(MathF.Cos(yaw), MathF.Sin(yaw));
        var y = new Vector2(-MathF.Sin(yaw), MathF.Cos(yaw));
        Span<Vector2> ring = [-x - y, x - y, x + y, -x + y];
        for (var i = 0; i < 4; i++)
        {
            Vector2 a = ring[i], b = ring[(i + 1) % 4], out2 = Vector2.Normalize(a + b);
            var normal = Vector3.Normalize(new Vector3(out2.X * (top - bottom), halfBottom - halfTop, out2.Y * (top - bottom)));
            Geometry.Quad(mesh, Geometry.At(centre + a * halfBottom, bottom), Geometry.At(centre + b * halfBottom, bottom),
                Geometry.At(centre + b * halfTop, top), Geometry.At(centre + a * halfTop, top), normal, color, mark, mark, mark, mark);
        }
        Geometry.Quad(mesh, Geometry.At(centre + ring[0] * halfTop, top), Geometry.At(centre + ring[1] * halfTop, top),
            Geometry.At(centre + ring[2] * halfTop, top), Geometry.At(centre + ring[3] * halfTop, top), Vector3.UnitY, color, mark, mark, mark, mark);
    }

    private void Blocks(BakedMesh mesh, Table t, List<Vector2> landmarks)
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
                // the model of the landmark stands there already
                if (landmarks.Exists(at => Vector2.Distance(at, centre) < 30)) continue;
                var side = MathF.Max(3, MathF.Sqrt(area) / 2);
                if (type is "church" or "chapel" or "tower" or "cathedral")
                {
                    Geometry.Box(mesh, centre, 0, height * 0.65f, side, side, 0, roof);
                    Frustum(mesh, centre, height * 0.65f, height, side, 0.4f, 0, roof, default);
                }
                else Geometry.Box(mesh, centre, 0, height, side, side, 0, roof);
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

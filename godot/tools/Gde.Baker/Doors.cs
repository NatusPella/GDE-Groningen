using System.Numerics;
using Gde.Baker.Interiors;
using Gde.World;

namespace Gde.Baker;

/// <summary>
/// Where the front door goes. Decided here and drawn here, and written to doors/&lt;tile&gt;.bin for the interior bake: a door of
/// the game is always the door on the wall. It follows the ground in front of it and keeps clear of passages and neighbours.
/// </summary>
internal sealed partial class TileBaker
{
    /// <summary>A door on a wall of a house: C along the edge, Base the sill above the ground of the building.</summary>
    private sealed record Front(Edge E, float C, float W, float H, float Base, bool Shop = false);

    public List<(ulong Id, DrawnDoor? Door)> Doors { get; } = [];
    /// <summary>Places a spot of the map in a building, for the kind of a building with a model; null draws no model doors.</summary>
    public Spots? Spots { get; init; }

    private readonly List<(House H, Table T, int Row, ulong Id)> _modelDoors = [];
    private const float DoorMargin = 0.08f, DropLimit = 1.5f;

    // the sill: the ground just outside the door against the ground the building stands on
    // (a door over water keeps the floor of its building)
    private float Sill(House h, Edge e, float c, float height) => _water.Contains(e.At(c, 0.3f)) ? 0
        : Math.Clamp(Terrain(e.At(c, 0.05f)) - h.Ground, -DropLimit, MathF.Max(0, h.Depth - height - 0.15f));

    // wide enough, on the wall, not in a passage and with nothing built against it
    private static bool Free(Edge e, float c, float w, Dictionary<(int, int), List<Neighbour>> grid, int row)
    {
        if (c - w / 2 < 0.03f || c + w / 2 > e.Length - 0.03f) return false;
        float from = c - w / 2 - DoorMargin, to = c + w / 2 + DoorMargin;
        if (e.Gaps is not null && e.Gaps.Exists(g => g.From < to && g.To > from)) return false;
        foreach (var s in (ReadOnlySpan<float>)[c - w / 2, c, c + w / 2])
        foreach (var d in (ReadOnlySpan<float>)[0.2f, 0.4f, 0.9f])
            if (BuildingAt(grid, e.At(s, d), row) is not null) return false;
        return true;
    }

    // a building whose ordinary door does not fit still gets one: on the best wall that takes it, never a room without a door
    private Front? Fallback(House h, IEnumerable<Edge> order, Dictionary<(int, int), List<Neighbour>> grid, int row)
    {
        var height = MathF.Min(2.1f, h.Depth - 0.15f);
        if (height < 1.6f) return null;
        foreach (var e in order)
        {
            var w = MathF.Min(1, e.Length - 0.2f);
            if (e.Party || w < 0.7f) continue;
            foreach (var c in (ReadOnlySpan<float>)[e.Length / 2, e.Length / 4, e.Length * 3 / 4, w / 2 + 0.1f, e.Length - w / 2 - 0.1f])
                if (Free(e, c, w, grid, row)) return new Front(e, c, w, height, Sill(h, e, c, height));
        }
        return null;
    }

    private void Record(House h, Front? f, double floorHeight, int floors, int doorColour, int frameColour, IReadOnlyList<FacadeWindow> windows, string? shopKind)
    {
        if (h.Hidden) return;
        if (f is null)
        {
            Doors.Add((h.Id, null));
            return;
        }
        var e = f.E;
        var edge = new Interiors.Edge(originX + e.A.X, originY + e.A.Y, e.T.X, e.T.Y, e.N.X, e.N.Y, e.Length);
        Doors.Add((h.Id, new DrawnDoor(edge, f.C, f.W, f.H, f.Shop, f.Base, floorHeight, floors, h.Depth, doorColour, frameColour, windows, shopKind)));
    }

    // the door a planner would choose for a building without facades (church, houseboat, mill, massing), on a real wall
    private Front? PlannedDoor(House h, Table t, int row, Dictionary<(int, int), List<Neighbour>>? grid)
    {
        var b = FacadeDoor.Cap(InteriorBake.Read(t, row));
        var (minW, minD) = Kinds.HallMin("kerk", null);
        var synth = h.Archetype == Archetype.Church
            ? HallFinder.SynthEntranceBest(b, minW, minD) ?? HallFinder.SynthEntrance(b, true)
            : HallFinder.SynthEntrance(b) ?? HallFinder.SynthEntrance(b, false, 1.4);
        if (synth is null) return grid is null ? null : Fallback(h, h.Edges.OrderByDescending(e => e.Length), grid, row);
        var s = synth.Edge;
        var at = new Vector2((float)(s.Ax + s.Tx * synth.C - originX), (float)(s.Ay + s.Ty * synth.C - originY));
        var normal = new Vector2((float)s.Nx, (float)s.Ny);
        // the planner may take the edge of a simplified ring: move onto the wall that is there
        Edge? wall = null;
        var best = float.MaxValue;
        foreach (var e in h.Edges)
        {
            var d = DistanceTo(e, at);
            if (e.Length >= 1 && Vector2.Dot(e.N, normal) > 0.8f && d < best) (wall, best) = (e, d);
        }
        wall ??= h.Edges.OrderBy(e => DistanceTo(e, at)).First();
        var w = MathF.Min((float)synth.W, wall.Length - 0.2f);
        var height = MathF.Min((float)synth.H, h.Depth - 0.15f);
        if (w < 0.7f || height < 1.6f) return grid is null ? null : Fallback(h, h.Edges.OrderByDescending(e => e.Length), grid, row);
        var c = Math.Clamp(Vector2.Dot(at - wall.A, wall.T), w / 2 + 0.05f, wall.Length - w / 2 - 0.05f);
        if (grid is not null && !Free(wall, c, w, grid, row))
            return Fallback(h, h.Edges.OrderByDescending(e => e.Length), grid, row) ?? new Front(wall, c, w, height, Sill(h, wall, c, height));
        return new Front(wall, c, w, height, Sill(h, wall, c, height));
    }

    private void Hang(House h, Front f, int colour) => Door(h, f.E, f.C, f.W, f.H, false, false, colour, f.Base);

    /// <summary>
    /// Doors on the buildings a model stands on: the surface of the model is where the door hangs, not the footprint under it.
    /// Only the kinds the planner gives a door without a facade.
    /// </summary>
    private void ModelDoors()
    {
        foreach (var (h, t, row, id) in _modelDoors)
        {
            var b = FacadeDoor.Cap(InteriorBake.Read(t, row));
            h.Hidden = false;
            if (PlannedDoor(h, t, row, null) is not { } f)
            {
                Record(h, null, 0, 0, 0, 0, [], null);
                continue;
            }
            var e = f.E;
            var edge = new Interiors.Edge(originX + e.A.X, originY + e.A.Y, e.T.X, e.T.Y, e.N.X, e.N.Y, e.Length);
            // nothing to go into: no door either
            if (Kinds.Of(b, Spots?.SpotFor(b.Pts, edge)) is null)
            {
                Record(h, null, 0, 0, 0, 0, [], null);
                continue;
            }
            var meshes = _cells.Values.SelectMany(c => c.Meshes).Where(m => m.Kind == MeshKind.BuildingNear).ToList();
            var y = h.Ground + f.Base + 1.1f;
            float? offset = null;
            var side = e.T * (f.W / 2 - 0.05f);
            var at = e.At(f.C);
            var normal = new Vector3(e.N.X, 0, e.N.Y);
            foreach (var p in (ReadOnlySpan<Vector2>)[at - side, at, at + side])
                if (RayHit(meshes, Geometry.At(p, y) + normal * 6, -normal, 9) is { } hit)
                    offset = MathF.Max(offset ?? float.MinValue, 6 - hit);
            var move = offset ?? 0;
            var moved = new Edge { A = e.A + e.N * move, B = e.B + e.N * move, T = e.T, N = e.N, Length = e.Length };
            h.Near = Mesh(h.Cell, MeshKind.BuildingNear);
            h.Detail = Mesh(h.Cell, MeshKind.BuildingDetail);
            var hung = f with { E = moved };
            Hang(h, hung, 0x4a3322);
            Record(h, hung, h.Depth, 1, 0x4a3322, 0x3a2a1c, [], null);
        }
        _modelDoors.Clear();
    }

    // the distance along a ray to the first triangle it meets, within reach
    private static float? RayHit(List<BakedMesh> meshes, Vector3 from, Vector3 direction, float reach)
    {
        float? best = null;
        foreach (var m in meshes)
        {
            var p = m.Positions;
            var indexed = m.Indices.Count > 0;
            var count = indexed ? m.Indices.Count : p.Count;
            for (var i = 0; i + 2 < count; i += 3)
            {
                Vector3 a = p[indexed ? m.Indices[i] : i], b = p[indexed ? m.Indices[i + 1] : i + 1], c = p[indexed ? m.Indices[i + 2] : i + 2];
                if (MathF.Abs(a.X - from.X) > 60 || MathF.Abs(a.Z - from.Z) > 60) continue;
                Vector3 ab = b - a, ac = c - a, cross = Vector3.Cross(direction, ac);
                var det = Vector3.Dot(ab, cross);
                if (MathF.Abs(det) < 1e-8f) continue;
                var s = from - a;
                var u = Vector3.Dot(s, cross) / det;
                if (u is < 0 or > 1) continue;
                var q = Vector3.Cross(s, ab);
                var v = Vector3.Dot(direction, q) / det;
                if (v < 0 || u + v > 1) continue;
                var t = Vector3.Dot(ac, q) / det;
                if (t > 0 && t <= reach && (best is null || t < best)) best = t;
            }
        }
        return best;
    }
}

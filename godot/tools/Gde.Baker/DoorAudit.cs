using System.Collections.Concurrent;
using System.Globalization;
using System.IO.Compression;
using System.Numerics;
using System.Text;
using Gde.Baker.Interiors;
using Gde.World;

namespace Gde.Baker;

/// <summary>
/// `Gde.Baker door-audit &lt;baked world&gt; [--out=list.tsv] [--only=tile,tile]`: holds every door of the game against the meshes
/// on screen. A door comes from the interiors (what the game walks through and puts its signs on) and from doors/ (what the
/// tile bake hung). Checked: on the footprint, facing out, a door surface in the wall there and not behind something else,
/// its foot at the ground, and no facade window behind it.
/// </summary>
internal static class DoorAudit
{
    private const double GroundSlack = 0.3;
    // the rays start a metre out: what stands further in front, across an alley, does not cover the door
    private const float Out = 1;

    private sealed record Door(ulong Id, double X, double Y, double Nx, double Ny, double W, double H, bool Entered, bool Drawn);

    private readonly record struct Hit(float Depth, Vector2 Uv, ushort Trim, int Surface);

    public static int Run(string world, string? output, IReadOnlySet<string>? only)
    {
        var source = new Source(world);
        var (_, rasters) = source.Heights(source.Tiles);
        var tiles = source.Tiles.Where(t => (only is null || only.Contains(t.Key)) && File.Exists(Path.Combine(world, t.Key + ".gtl"))).ToList();
        var counts = new ConcurrentDictionary<string, long>(StringComparer.Ordinal);
        var rows = new ConcurrentBag<string>();
        var jobs = Math.Clamp((int)(GC.GetGCMemoryInfo().TotalAvailableMemoryBytes / (3L << 30)), 1, 4);
        Parallel.ForEach(tiles, new ParallelOptions { MaxDegreeOfParallelism = jobs }, tile => Tile(world, source, tile, rasters, counts, rows));
        Console.WriteLine($"tiles {tiles.Count}");
        foreach (var (key, n) in counts.OrderBy(c => c.Key, StringComparer.Ordinal)) Console.WriteLine($"{key}: {n}");
        if (output is not null) File.WriteAllLines(output, rows.Order(StringComparer.Ordinal).Prepend("fault\tkind\ttile\tx\ty\tnx\tny\twidth\tdetail"));
        return 0;
    }

    private static void Tile(string world, Source source, TileInfo tile, IReadOnlyDictionary<(int, int), TerrainRaster> rasters,
        ConcurrentDictionary<string, long> counts, ConcurrentBag<string> rows)
    {
        double originX = 330 + 1000.0 * tile.I, originY = 75 + 1000.0 * tile.J;
        if (!source.Read(tile, out _).TryGetValue(Gdt.Buildings, out var table)) return;
        var rings = new Dictionary<ulong, Point[]>();
        var types = new Dictionary<ulong, string>();
        for (var row = 0; row < table.Rows; row++)
        {
            var pts = table.Points("pts", row);
            // only the tile of the first point draws a building
            if (pts.Length < 3 || pts[0].X < originX || pts[0].X >= originX + 1000 || pts[0].Y < originY || pts[0].Y >= originY + 1000) continue;
            var key = DoorFile.IdOf(pts[0]);
            if (rings.TryAdd(key, pts)) types[key] = $"{table.Text("type", row)}/{table.Text("landmark", row)}";
        }

        var doors = new Dictionary<ulong, Door>();
        var interiors = Path.Combine(world, "interiors", tile.Key + ".gin");
        if (File.Exists(interiors))
            foreach (var door in Interiors_(interiors))
                if (rings.ContainsKey(door.Id)) doors[door.Id] = door;
        var hung = Path.Combine(world, "doors", tile.Key + ".bin");
        var seen_ = new HashSet<ulong>();
        if (File.Exists(hung))
            foreach (var (id, d) in DoorFile.Read(hung))
            {
                if (!seen_.Add(id) || d is null) continue;
                double x = d.Edge.Ax + d.Edge.Tx * d.C, y = d.Edge.Ay + d.Edge.Ty * d.C;
                if (!doors.TryGetValue(id, out var entered)) doors[id] = new Door(id, x, y, d.Edge.Nx, d.Edge.Ny, d.W, d.H, false, true);
                else
                {
                    if (Math.Abs(entered.X - x) > 0.02 || Math.Abs(entered.Y - y) > 0.02) Fault("interior door is not the drawn door", "drawn", entered, $"{x:F2} {y:F2}");
                    doors[id] = entered with { Drawn = true, W = d.W, H = d.H };
                }
            }
        if (doors.Count == 0) return;

        var mesh = new Triangles(BakedTileFile.Read(Path.Combine(world, tile.Key + ".gtl")));
        double Ground(double x, double y)
        {
            var at = ((int)Math.Floor((x - 330) / 1000), (int)Math.Floor((y - 75) / 1000));
            return rasters.GetValueOrDefault(at)?.Sample(x, y) ?? 0;
        }

        foreach (var door in doors.Values)
        {
            var kind = door.Entered ? door.Drawn ? "entered" : "interior only" : "not entered";
            counts.AddOrUpdate($"doors ({kind})", 1, (_, n) => n + 1);
            var ring = rings[door.Id];
            var ok = true;
            void Bad(string fault, string detail)
            {
                ok = false;
                Fault(fault, kind, door, detail);
            }
            var off = Distance(ring, door.X, door.Y);
            if (off > 0.4) Bad("off the footprint", $"{off:F2}");
            else if (Inside(ring, door.X + door.Nx * 0.45, door.Y + door.Ny * 0.45) && !Inside(ring, door.X - door.Nx * 0.45, door.Y - door.Ny * 0.45))
                Bad("faces inwards", "");

            var n = new Vector3((float)door.Nx, 0, (float)door.Ny);
            var t = new Vector3(-n.Z, 0, n.X);
            var at = new Vector3((float)(door.X - originX), 0, (float)(door.Y - originY));
            var ground = (float)Ground(door.X, door.Y);
            float half = (float)Math.Min(door.W / 2 - 0.12, 0.45);
            float high = MathF.Max(0.9f, (float)Math.Min(1.15, door.H - 0.4));

            // the surface in the wall at the middle and near both sides, out from 3 m
            var found = 0;
            var seen = new List<string>();
            foreach (var side in (ReadOnlySpan<float>)[-half, 0.02f, half])
            {
                var hit = mesh.First(at + t * side + new Vector3(0, ground + high, 0) + n * Out, -n, Out + 1);
                var depth = hit is { } h ? Out - h.Depth : float.NaN;
                if (depth is >= 0.04f and <= 0.135f) found++;
                seen.Add(float.IsNaN(depth) ? "none" : depth.ToString("F2", CultureInfo.InvariantCulture));
            }
            if (found < 2)
            {
                var middle = mesh.First(at + new Vector3(0, ground + high, 0) + n * Out, -n, Out + 1);
                var depth = middle is { } m ? Out - m.Depth : -99;
                var fault = depth > 0.135f ? "behind something" : depth is > -0.03f and < 0.04f ? "no opening in the wall" : "floats or sunk";
                Bad(fault, string.Join(' ', seen));
            }
            else
            {
                // the lowest height at which the door is seen
                float? foot = null;
                for (var y = -1.6f; y < 1.4f && foot is null; y += 0.05f)
                    if (mesh.First(at + new Vector3(0, ground + y, 0) + n * Out, -n, Out + 1) is { } h && Out - h.Depth is >= 0.045f and <= 0.135f) foot = y;
                if (foot is null || foot < -GroundSlack || foot > GroundSlack + 0.15f) Bad("wrong height against the ground", foot?.ToString("F2", CultureInfo.InvariantCulture) ?? "none");
                // facade windows that the door covers
                var covered = false;
                foreach (var side in (ReadOnlySpan<float>)[-half, 0.02f, half])
                foreach (var up in (ReadOnlySpan<float>)[0.6f, 1.1f, 1.6f, 1.95f])
                    covered |= mesh.Window(at + t * side + new Vector3(0, ground + up, 0) + n * Out, -n, Out + 1);
                if (covered) Bad("over a window", "");
            }
            if (ok) counts.AddOrUpdate($"good ({kind})", 1, (_, c) => c + 1);
        }

        void Fault(string fault, string kind, Door d, string detail)
        {
            counts.AddOrUpdate($"fault: {fault} ({kind})", 1, (_, c) => c + 1);
            rows.Add(FormattableString.Invariant($"{fault}\t{kind}\t{tile.Key}\t{d.X:F2}\t{d.Y:F2}\t{d.Nx:F3}\t{d.Ny:F3}\t{d.W:F2}\t{detail}\t{types.GetValueOrDefault(d.Id)}"));
        }
    }

    // the head of every record of a .gin (RecordWriter): the frame of the door and its size
    private static IEnumerable<Door> Interiors_(string path)
    {
        using var memory = new MemoryStream();
        using (var zip = new GZipStream(File.OpenRead(path), CompressionMode.Decompress)) zip.CopyTo(memory);
        var data = memory.ToArray();
        var count = BitConverter.ToInt32(data, 4);
        var start = 8 + count * 16;
        for (var i = 0; i < count; i++)
        {
            var id = BitConverter.ToUInt64(data, 8 + i * 16);
            var at = start + BitConverter.ToInt32(data, 16 + i * 16);
            for (var s = 0; s < 4; s++) at += 2 + BitConverter.ToUInt16(data, at);
            at += 4;
            double F(int k) => BitConverter.ToDouble(data, at + 8 * k);
            yield return new Door(id, F(0), F(1), F(4), F(5), BitConverter.ToInt16(data, at + 48) / 100.0, BitConverter.ToInt16(data, at + 50) / 100.0, true, false);
        }
    }

    private static double Distance(Point[] ring, double x, double y)
    {
        var best = double.MaxValue;
        for (var i = 0; i < ring.Length; i++)
        {
            Point a = ring[i], b = ring[(i + 1) % ring.Length];
            double dx = b.X - a.X, dy = b.Y - a.Y, len = dx * dx + dy * dy;
            var t = len > 0 ? Math.Clamp(((x - a.X) * dx + (y - a.Y) * dy) / len, 0, 1) : 0;
            best = Math.Min(best, Math.Sqrt(Math.Pow(x - a.X - dx * t, 2) + Math.Pow(y - a.Y - dy * t, 2)));
        }
        return best;
    }

    private static bool Inside(Point[] ring, double x, double y)
    {
        var inside = false;
        for (int i = 0, j = ring.Length - 1; i < ring.Length; j = i++)
        {
            Point a = ring[i], b = ring[j];
            if (a.Y > y != b.Y > y && x < (b.X - a.X) * (y - a.Y) / (b.Y - a.Y) + a.X) inside = !inside;
        }
        return inside;
    }

    /// <summary>The building triangles of a tile in a grid of 4 m, for rays along the ground.</summary>
    private sealed class Triangles
    {
        private const float Cell = 4;
        private readonly List<(BakedMesh Mesh, int A, int B, int C)> _all = [];
        private readonly Dictionary<(int, int), List<int>> _grid = [];

        public Triangles(List<BakedCell> cells)
        {
            foreach (var m in cells.SelectMany(c => c.Meshes).Where(m => m.Kind is MeshKind.BuildingNear or MeshKind.BuildingDetail))
                for (var i = 0; i + 2 < m.Indices.Count; i += 3)
                {
                    var (ia, ib, ic) = (m.Indices[i], m.Indices[i + 1], m.Indices[i + 2]);
                    Vector3 a = m.Positions[ia], b = m.Positions[ib], c = m.Positions[ic];
                    var index = _all.Count;
                    _all.Add((m, ia, ib, ic));
                    Vector3 min = Vector3.Min(a, Vector3.Min(b, c)), max = Vector3.Max(a, Vector3.Max(b, c));
                    for (var x = (int)MathF.Floor(min.X / Cell); x <= (int)MathF.Floor(max.X / Cell); x++)
                    for (var z = (int)MathF.Floor(min.Z / Cell); z <= (int)MathF.Floor(max.Z / Cell); z++)
                    {
                        if (!_grid.TryGetValue((x, z), out var list)) _grid[(x, z)] = list = [];
                        list.Add(index);
                    }
                }
        }

        private IEnumerable<(float T, float U, float V, int Index)> Hits(Vector3 from, Vector3 direction, float reach)
        {
            var end = from + direction * reach;
            var seen = new HashSet<int>();
            for (var x = (int)MathF.Floor(MathF.Min(from.X, end.X) / Cell); x <= (int)MathF.Floor(MathF.Max(from.X, end.X) / Cell); x++)
            for (var z = (int)MathF.Floor(MathF.Min(from.Z, end.Z) / Cell); z <= (int)MathF.Floor(MathF.Max(from.Z, end.Z) / Cell); z++)
            {
                if (!_grid.TryGetValue((x, z), out var list)) continue;
                foreach (var index in list)
                {
                    if (!seen.Add(index)) continue;
                    var (m, ia, ib, ic) = _all[index];
                    Vector3 a = m.Positions[ia], ab = m.Positions[ib] - a, ac = m.Positions[ic] - a;
                    // only faces that look at the ray: what the player would see
                    if (Vector3.Dot(m.Normals[ia], direction) >= 0) continue;
                    var cross = Vector3.Cross(direction, ac);
                    var det = Vector3.Dot(ab, cross);
                    if (MathF.Abs(det) < 1e-9f) continue;
                    var s = from - a;
                    var u = Vector3.Dot(s, cross) / det;
                    if (u < -1e-4f || u > 1.0001f) continue;
                    var q = Vector3.Cross(s, ab);
                    var v = Vector3.Dot(direction, q) / det;
                    if (v < -1e-4f || u + v > 1.0001f) continue;
                    var t = Vector3.Dot(ac, q) / det;
                    if (t > 0 && t <= reach) yield return (t, u, v, index);
                }
            }
        }

        public Hit? First(Vector3 from, Vector3 direction, float reach)
        {
            (float T, float U, float V, int Index)? best = null;
            foreach (var hit in Hits(from, direction, reach))
                if (best is null || hit.T < best.Value.T) best = hit;
            return best is { } b ? Read(b.U, b.V, b.Index, b.T) : null;
        }

        private Hit Read(float u, float v, int index, float t)
        {
            var (m, a, b, c) = _all[index];
            return new Hit(t, m.Uvs[a] * (1 - u - v) + m.Uvs[b] * u + m.Uvs[c] * v, m.Trims.Count > a ? m.Trims[a] : (ushort)0, (int)(m.Colors[a] >> 24) & 15);
        }

        /// <summary>A window of building.gdshader on a wall along this ray, whatever stands in front of it.</summary>
        public bool Window(Vector3 from, Vector3 direction, float reach)
        {
            foreach (var h in Hits(from, direction, reach))
            {
                var hit = Read(h.U, h.V, h.Index, h.T);
                // the wall itself, not another building behind
                if (hit.Trim == 0 || hit.Surface is not (Surface.Facade or Surface.Industrial) || MathF.Abs(h.T - reach + 1) > 0.02f) continue;
                if (hit.Uv.X <= 0.001f || hit.Uv.Y <= 0.001f) continue;
                float wide = (hit.Trim & 15) / 16f, tall = ((hit.Trim >> 4) & 15) / 16f;
                float low = MathF.Max(0.18f, (1 - tall) * 0.55f), top = MathF.Min(low + tall, 0.9f);
                float x = MathF.Abs(hit.Uv.X - MathF.Floor(hit.Uv.X) - 0.5f), y = hit.Uv.Y - MathF.Floor(hit.Uv.Y);
                if (x <= wide / 2 && y >= low && y <= top) return true;
            }
            return false;
        }
    }
}

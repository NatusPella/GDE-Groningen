using System.Collections.Concurrent;
using System.Numerics;
using Gde.World;

namespace Gde.Baker;

/// <summary>
/// `Gde.Baker surface-audit &lt;baked world&gt; [--baked=dir] [--scenery=file] [--only=tile,tile] [--out=list.tsv]`: holds
/// the roads of the built world against what is on screen. Grass: points over every carriageway where a grass triangle of the baked tile
/// lies above the paving. Banks: points over every road and path where the grass of a raised bank or verge hangs over it (the slopes
/// of a road or railway on a bank must stop beside what runs below). Signs (with the scenery export of the bake): boards of which a part stands over a carriageway.
/// </summary>
internal static class SurfaceAudit
{
    private const float Along = 2, Bucket = 4;
    // a grass level further above the paving than this is another storey: the field over a road below it
    private const float Storey = 1.5f;
    // the ragged painted shoulder lies a few millimetres over the outermost 14 cm of its own road: that is its design
    private const float Painted = 0.01f;
    // bank grass this far above a road or path hangs over it; higher than the second figure it is something else
    private const float Hangs = 0.5f, Highest = 12;

    public static int Run(string world, string? sceneryFile, IReadOnlySet<string>? only, string? output, string? baked = null)
    {
        baked ??= world;
        var source = new Source(world);
        var tiles = source.Tiles.Where(t => (only is null || only.Contains(t.Key)) && File.Exists(Path.Combine(baked, t.Key + ".gtl"))).ToList();
        var scenery = sceneryFile is null ? null : Scenery.Load(sceneryFile);
        var rows = new ConcurrentBag<string>();
        long posts = 0;
        var postsOnRoad = new ConcurrentDictionary<string, int>();
        long edges = 0;
        long hanging = 0;
        long samples = 0, grass = 0, grassTiles = 0, signs = 0, onRoad = 0, stillOnRoad = 0;
        var roads = new ConcurrentDictionary<long, byte>();
        var types = new ConcurrentDictionary<string, long>();
        var jobs = Math.Clamp((int)(GC.GetGCMemoryInfo().TotalAvailableMemoryBytes / (3L << 30)), 1, 4);
        Parallel.ForEach(tiles, new ParallelOptions { MaxDegreeOfParallelism = jobs }, tile =>
        {
            double originX = 330 + 1000.0 * tile.I, originY = 75 + 1000.0 * tile.J;
            if (!source.Read(tile, out _).TryGetValue(Gdt.Roads, out var table)) return;
            var lanes = Lanes(table, originX, originY);

            var key = Heroes.Tile(originX + 500, originY + 500);
            if (scenery is not null)
                foreach (var (x, y, angle, half, id) in scenery.Signs[key].Select(s => (s.X, s.Y, s.Angle, Half: scenery.Types.TryGetValue(s.Id, out var type) ? type.Width / 2 : 0, s.Id))
                    .Concat(scenery.Places[key].Select(p => (p.X, p.Y, p.Angle, Half: TileBaker.BoardWidth / 2, Id: "plaatsnaam")))
                    .Concat(scenery.Posts[key].Select(p => (p.X, p.Y, p.Angle, Half: p.Width / 2, Id: "wegwijzer"))))
                {
                    Interlocked.Increment(ref signs);
                    var at = new Vector2((float)(x - originX), (float)(y - originY));
                    if (SignClearance.Footprint(at, angle, half, lanes) >= 0) continue;
                    Interlocked.Increment(ref onRoad);
                    // as the bake draws it
                    var stays = SignClearance.Footprint(SignClearance.Aside(at, angle, lanes, half), angle, half, lanes) < 0;
                    if (stays) Interlocked.Increment(ref stillOnRoad);
                    rows.Add(FormattableString.Invariant($"sign\t{tile.Key}\t{x:F1}\t{y:F1}\t{id}{(stays ? " stays" : "")}"));
                }

            var cells = BakedTileFile.Read(Path.Combine(baked, tile.Key + ".gtl"));
            foreach (var cell in cells)
            foreach (var (kind, instances) in cell.Instances)
            {
                if (!SignClearance.Posts.Contains(kind)) continue;
                foreach (var i in instances)
                {
                    Interlocked.Increment(ref posts);
                    // the edge itself is the kerb: only a post clearly on the lane counts
                    if (SignClearance.Off(new(i.X, i.Z), lanes) >= -0.1f) continue;
                    postsOnRoad.AddOrUpdate(kind.ToString(), 1, (_, n) => n + 1);
                    rows.Add(FormattableString.Invariant($"post\t{tile.Key}\t{originX + i.X:F1}\t{originY + i.Z:F1}\t{kind}"));
                }
            }
            var mesh = new Flat(cells);
            long here = 0;
            foreach (var lane in lanes)
            {
                var d = lane.B - lane.A;
                var length = d.Length();
                if (length < 0.1f) continue;
                var side = new Vector2(-d.Y, d.X) / length * lane.Half;
                for (var s = Along / 2; s < length; s += Along)
                    foreach (var across in (ReadOnlySpan<float>)[-0.9f, -0.5f, 0, 0.5f, 0.9f])
                    {
                        var p = lane.A + d * (s / length) + side * across;
                        if (p.X < 0 || p.Y < 0 || p.X >= 1000 || p.Y >= 1000) continue;
                        if (mesh.Poke(p) is not var (seen, poke, colour)) continue;
                        Interlocked.Increment(ref samples);
                        if (!seen) continue;
                        if (poke <= Painted)
                        {
                            Interlocked.Increment(ref edges);
                            continue;
                        }
                        Interlocked.Increment(ref grass);
                        here++;
                        roads[lane.Road] = 1;
                        types.AddOrUpdate(lane.Type, 1, (_, n) => n + 1);
                        rows.Add(FormattableString.Invariant($"grass\t{tile.Key}\t{originX + p.X:F1}\t{originY + p.Y:F1}\t{lane.Type} {poke:F3} {colour & 0xffffff:x6} {across}"));
                    }
            }
            if (here > 0) Interlocked.Increment(ref grassTiles);
            foreach (var lane in Lanes(table, originX, originY, paths: true))
            {
                var d = lane.B - lane.A;
                var length = d.Length();
                if (length < 0.1f) continue;
                var side = new Vector2(-d.Y, d.X) / length * lane.Half;
                for (var s = Along / 4; s < length; s += Along / 2)
                    foreach (var across in (ReadOnlySpan<float>)[-0.8f, 0, 0.8f])
                    {
                        var p = lane.A + d * (s / length) + side * across;
                        if (p.X < 0 || p.Y < 0 || p.X >= 1000 || p.Y >= 1000 || mesh.Hanging(p) is not { } gap) continue;
                        Interlocked.Increment(ref hanging);
                        rows.Add(FormattableString.Invariant($"bank\t{tile.Key}\t{originX + p.X:F1}\t{originY + p.Y:F1}\t{lane.Type} {gap:F1}"));
                    }
            }
        });
        Console.WriteLine($"tiles {tiles.Count}");
        Console.WriteLine($"carriageway points {samples}, with grass above the paving {grass} (roads {roads.Count}, tiles {grassTiles})");
        foreach (var (type, n) in types.OrderByDescending(t => t.Value)) Console.WriteLine($"  {type}: {n}");
        Console.WriteLine($"painted edge within {Painted * 100:F0} cm of the paving (not counted): {edges}");
        Console.WriteLine($"points on a road or path with bank grass hanging over them {hanging}");
        if (scenery is not null) Console.WriteLine($"signs {signs}, post on a carriageway {onRoad}, after the step aside of the bake {stillOnRoad}");
        Console.WriteLine($"street posts {posts}, on a carriageway {postsOnRoad.Values.Sum()}: {string.Join(", ", postsOnRoad.OrderByDescending(p => p.Value).Select(p => $"{p.Key} {p.Value}"))}");
        if (output is not null) File.WriteAllLines(output, rows.Order(StringComparer.Ordinal).Prepend("fault\ttile\tx\ty\tdetail"));
        return grass + hanging + stillOnRoad + postsOnRoad.Values.Sum() == 0 ? 0 : 1;
    }

    /// <summary>The segments that carry motor traffic (with <paramref name="paths"/> also foot and cycle paths) at street level or above, in the space of the tile.</summary>
    private static List<Lane> Lanes(Table t, double originX, double originY, bool paths = false)
    {
        var lanes = new List<Lane>();
        for (var row = 0; row < t.Rows; row++)
        {
            if (t.Text("cat", row) is not ("major" or "normal" or "minor" or "foot" or "cycle") || t.Get("tunnel", row) is true) continue;
            if (!paths && t.Text("cat", row) is "foot" or "cycle") continue;
            var points = t.Points("pts", row);
            var half = (float)MuseumDeck.Width(t.Text("name", row), t.Get("bridge", row) is true, t.Number("width", row, 4)) / 2;
            for (var i = 1; i < points.Length; i++)
                lanes.Add(new Lane(new((float)(points[i - 1].X - originX), (float)(points[i - 1].Y - originY)),
                    new((float)(points[i].X - originX), (float)(points[i].Y - originY)), half, (long)t.Number("gid", row, -1), t.Text("type", row)));
        }
        return lanes;
    }

    /// <summary>The paving and the grass of a baked tile, seen from above.</summary>
    private sealed class Flat
    {
        private readonly List<(Vector3 A, Vector3 B, Vector3 C, bool Grass, uint Colour)> _triangles = [];
        private readonly Dictionary<(int, int), List<int>> _grid = [];

        public Flat(List<BakedCell> cells)
        {
            foreach (var cell in cells)
            foreach (var mesh in cell.Meshes)
            {
                if (mesh.Kind is not (MeshKind.Ground or MeshKind.Detail)) continue;
                for (var t = 0; t + 2 < mesh.Indices.Count; t += 3)
                {
                    var first = mesh.Indices[t];
                    if (mesh.Normals[first].Y < 0.5f) continue;
                    var material = mesh.Colors[first] >> 24;
                    var (surface, style) = (material & 15, material >> 4);
                    // the ragged shoulder beside a country road is painted green: grass for the eye
                    var grass = surface == Gde.World.Surface.Grass || surface == Gde.World.Surface.Paving && style == 6;
                    var paving = surface == Gde.World.Surface.Asphalt || surface == Gde.World.Surface.Paving && style is >= 1 and <= 4;
                    if (!grass && !paving) continue;
                    Vector3 a = mesh.Positions[first], b = mesh.Positions[mesh.Indices[t + 1]], c = mesh.Positions[mesh.Indices[t + 2]];
                    var index = _triangles.Count;
                    _triangles.Add((a, b, c, grass, mesh.Colors[first]));
                    for (var x = (int)MathF.Floor(MathF.Min(a.X, MathF.Min(b.X, c.X)) / Bucket); x <= (int)MathF.Floor(MathF.Max(a.X, MathF.Max(b.X, c.X)) / Bucket); x++)
                    for (var y = (int)MathF.Floor(MathF.Min(a.Z, MathF.Min(b.Z, c.Z)) / Bucket); y <= (int)MathF.Floor(MathF.Max(a.Z, MathF.Max(b.Z, c.Z)) / Bucket); y++)
                    {
                        if (!_grid.TryGetValue((x, y), out var list)) _grid[(x, y)] = list = [];
                        list.Add(index);
                    }
                }
            }
        }

        private static readonly uint BankGrass = Style.Rgb(0x5f7a3c) & 0xffffff;

        /// <summary>How far the grass of a bank hangs over the paving at this spot, or null where it does not.</summary>
        public float? Hanging(Vector2 p)
        {
            if (!_grid.TryGetValue(((int)MathF.Floor(p.X / Bucket), (int)MathF.Floor(p.Y / Bucket)), out var list)) return null;
            Span<(float Y, bool Grass, uint Colour)> hits = stackalloc (float, bool, uint)[64];
            var n = Hits(list, p, hits);
            float? worst = null;
            for (var j = 0; j < n; j++)
            {
                if (!hits[j].Grass || (hits[j].Colour & 0xffffff) != BankGrass) continue;
                var below = float.NegativeInfinity;
                var covered = false;
                for (var i = 0; i < n; i++)
                {
                    if (hits[i].Grass) continue;
                    // a road at the height of the grass: the grass lies beside it, not over anything you see
                    covered |= MathF.Abs(hits[j].Y - hits[i].Y) <= Hangs;
                    if (hits[j].Y - hits[i].Y > Hangs) below = MathF.Max(below, hits[i].Y);
                }
                var gap = hits[j].Y - below;
                if (!covered && gap < Highest && gap > (worst ?? 0)) worst = gap;
            }
            return worst;
        }

        private int Hits(List<int> list, Vector2 p, Span<(float Y, bool Grass, uint Colour)> hits)
        {
            var n = 0;
            foreach (var i in list)
            {
                var (a, b, c, grass, colour) = _triangles[i];
                var det = (b.Z - c.Z) * (a.X - c.X) + (c.X - b.X) * (a.Z - c.Z);
                if (MathF.Abs(det) < 1e-7f) continue;
                var u = ((b.Z - c.Z) * (p.X - c.X) + (c.X - b.X) * (p.Y - c.Z)) / det;
                var v = ((c.Z - a.Z) * (p.X - c.X) + (a.X - c.X) * (p.Y - c.Z)) / det;
                if (u < -1e-4f || v < -1e-4f || u + v > 1 + 1e-4f || n == hits.Length) continue;
                hits[n++] = (u * a.Y + v * b.Y + (1 - u - v) * c.Y, grass, colour);
            }
            return n;
        }

        /// <summary>Whether grass shows above the paving at this spot and by how much; null where no paving was drawn.</summary>
        public (bool Seen, float By, uint Colour)? Poke(Vector2 p)
        {
            if (!_grid.TryGetValue(((int)MathF.Floor(p.X / Bucket), (int)MathF.Floor(p.Y / Bucket)), out var list)) return null;
            Span<(float Y, bool Grass, uint Colour)> hits = stackalloc (float, bool, uint)[64];
            var n = Hits(list, p, hits);
            var paved = false;
            float worst = 0;
            uint what = 0;
            for (var i = 0; i < n; i++)
            {
                if (hits[i].Grass) continue;
                paved = true;
                for (var j = 0; j < n; j++)
                {
                    if (!hits[j].Grass) continue;
                    var by = hits[j].Y - hits[i].Y;
                    if (by <= 0.001f || by >= Storey || by <= worst) continue;
                    var covered = false;
                    for (var k = 0; k < n && !covered; k++) covered = !hits[k].Grass && hits[k].Y >= hits[j].Y - 0.001f;
                    if (!covered) (worst, what) = (by, hits[j].Colour);
                }
            }
            return paved ? (worst > 0, worst, what) : null;
        }
    }
}

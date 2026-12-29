using System.IO.Compression;
using System.Text.Json;

namespace Gde.Baker.Models;

/// <summary>
/// The office buildings of stad 3 (stad3offices.js and stad3generic.js): the real outline, cut into slices along x or into
/// measured volumes, with punched windows or floor plates and glazing.
/// </summary>
internal sealed class OfficeModels : IModelPackage
{
    private const int Plain = HeroBuilder.Plain, Brick = HeroBuilder.Brick, Glass = HeroBuilder.Glass;

    private sealed record Level(double H, bool Open, double[][] Rects);

    private sealed record GlassRoof(double[] Rect, double Around);

    private sealed record Site(double[][] Ring, Level[]? Levels, GlassRoof[]? GlassRoofs);

    /// <summary>A building; Volumes uses the measured levels, Plates a glass body with floor plates instead of windows.</summary>
    private sealed record Office
    {
        public bool Volumes { get; init; }
        public bool Plates { get; init; }
        public double[] Cuts { get; init; } = [];
        public double[] Heights { get; init; } = [1];
        public double Fh { get; init; }
        public double MastH { get; init; }
        public int Wall { get; init; }
        public int WallGroup { get; init; }
        public int Roof { get; init; } = 0x6c7176;
        public int Parapet { get; init; } = HeroKit.Stone;
        public double Ground { get; init; }
        public Windows? Win { get; init; }
        public (double MinH, int Colour)? Strip { get; init; }
        public int Entrance { get; init; }
        public double EntranceW { get; init; } = 8;
        public int Sign { get; init; }
        public double PlantSeed { get; init; }
        public int PlateColour { get; init; } = 0xe9e8e3;
        public int GlassColour { get; init; } = 0x1f2f45;
    }

    private const double Inset = 0.45, Mullion = 1.7;

    private static readonly (string Id, Office Config)[] Offices =
    [
        ("zorgtoren", new()
        {
            Volumes = true, Plates = true, Heights = [50], Fh = 50.0 / 12, MastH = 5, PlateColour = 0xd8954f, GlassColour = 0x3a6a78,
            EntranceW = 12, Sign = 0x9a5f2a, PlantSeed = 41,
        }),
        ("cascade", new()
        {
            Cuts = [-35, 5, 35], Heights = [32, 22, 26, 16], Fh = 3.7, MastH = 4, Wall = 0xc0583c, WallGroup = Brick, Roof = 0x5c6066,
            Parapet = 0xd9d4c8, Ground = 4.2, Win = new(3.7, 1.7, 2.0, Pitch: 3.4, Margin: 1.6, Frame: 0xe4e4e0), Strip = (20, 0xe4e4e0),
            Entrance = 1, Sign = 0x3c4044, PlantSeed = 51,
        }),
        ("telecomhuis", new()
        {
            Cuts = [-35, 0, 33], Heights = [42, 30, 24, 19], Fh = 3.9, MastH = 5, Wall = 0xa4513a, WallGroup = Brick, Roof = 0x5a5f64,
            Parapet = 0xcfc7b8, Ground = 4.4, Win = new(3.9, 1.1, 2.3, Pitch: 2.5, Margin: 1.5, Frame: 0xcfc7b8), Entrance = 1,
            Sign = 0x3c4044, PlantSeed = 61,
        }),
        ("gasdienst", new()
        {
            Volumes = true, Fh = 3.8, MastH = 6.5, Wall = 0xdc9a6e, WallGroup = Plain, Roof = 0x7a6a5e, Parapet = 0xb98e6c, Ground = 4.3,
            Win = new(3.8, 1.2, 1.5, Pitch: 2.5, Margin: 1.4, Frame: 0xe9e5dc), Strip = (40, 0x2a4fa0), Sign = 0x3c4044, PlantSeed = 11,
        }),
        ("studiedienst", new()
        {
            Volumes = true, Plates = true, Fh = 3.6, MastH = 7, Sign = 0x2a4a7a, PlantSeed = 21,
        }),
    ];

    private static readonly Lazy<Dictionary<string, Site>> Sites = new(() =>
    {
        using var stream = typeof(OfficeModels).Assembly.GetManifestResourceStream("stad3.json.gz")
            ?? throw new InvalidDataException("stad3.json.gz is not embedded");
        using var gzip = new GZipStream(stream, CompressionMode.Decompress);
        using var document = JsonDocument.Parse(gzip);
        var options = new JsonSerializerOptions { PropertyNameCaseInsensitive = true };
        return document.RootElement.EnumerateObject().ToDictionary(e => e.Name, e => new Site(
            e.Value.GetProperty("ring").Deserialize<double[][]>(options)!,
            e.Value.TryGetProperty("levels", out var levels) ? levels.Deserialize<Level[]>(options) : null,
            e.Value.TryGetProperty("glass", out var glass) ? glass.Deserialize<GlassRoof[]>(options) : null));
    });

    public void Register(ModelRegistry models)
    {
        foreach (var (id, c) in Offices)
            models.Hero("hero:" + id,
                (b, _) =>
                {
                    if (c.Volumes) Volumes(b, Sites.Value[id], c);
                    else Slices(b, Sites.Value[id], c);
                },
                (b, _) => Far(b, Sites.Value[id], c));
    }

    private static List<V2> Outline(Site site) => Ring.Ccw(site.Ring.Select(p => new V2(p[0], p[1])).ToList());

    // --- slices along x with their own height

    private sealed class Slab(List<V2> ring, double x0, double x1, double h, double hl, double hr, int index)
    {
        public readonly List<V2> Ring = ring;
        public readonly double X0 = x0, X1 = x1, H = h, Hl = hl, Hr = hr;
        public readonly int Index = index;
        public List<List<V2>>? Left, Right;
    }

    private static List<Slab> Slabs(Site site, Office c)
    {
        var ring = Outline(site);
        double[] edges = [ring.Min(p => p.X) - 1, .. c.Cuts, ring.Max(p => p.X) + 1];
        var parts = new List<List<List<V2>>>();
        var result = new List<Slab>();
        var heights = c.Heights;
        for (var i = 0; i < heights.Length; i++)
        {
            parts.Add(Ring.SliceAxis(ring, 0, edges[i], edges[i + 1]).Where(r => Ring.Area(r) > 3).ToList());
            foreach (var r in parts[i])
                result.Add(new(r, edges[i], edges[i + 1], heights[i], i > 0 ? heights[i - 1] : 0, i < heights.Length - 1 ? heights[i + 1] : 0, i)
                {
                    Left = i > 0 && parts[i - 1].Count > 0 ? parts[i - 1] : null,
                });
        }
        foreach (var s in result) s.Right = s.Index + 1 < parts.Count && parts[s.Index + 1].Count > 0 ? parts[s.Index + 1] : null;
        return result;
    }

    // the exposed part of a slice's wall: above the neighbour's roof where the neighbour stands against it
    private static List<OfficeWall> Exposed(Slab s)
    {
        var result = new List<OfficeWall>();
        void Push(Frame f, double length, double lo, V2 a, V2 b)
        {
            if (length >= 0.8 && lo < s.H - 0.5) result.Add(new(f, length, lo, s.H, a, b));
        }
        foreach (var (f, a, b, length) in Ring.Edges(s.Ring))
        {
            var onLeft = Math.Abs(a.X - s.X0) < 1e-3 && Math.Abs(b.X - s.X0) < 1e-3;
            var onRight = Math.Abs(a.X - s.X1) < 1e-3 && Math.Abs(b.X - s.X1) < 1e-3;
            var neighbour = onLeft ? s.Left : onRight ? s.Right : null;
            var other = onLeft ? s.Hl : s.Hr;
            if (neighbour is null)
            {
                Push(f, length, 0, a, b);
                continue;
            }
            var n = (int)Math.Max(2, Math.Ceiling(length / 0.5));
            double dx = (b.X - a.X) / length, dz = (b.Y - a.Y) / length, side = onLeft ? -0.05 : 0.05;
            var start = 0;
            bool? current = null;
            bool Near(int k)
            {
                var t = (k + 0.5) / n * length;
                return neighbour.Any(q => Ring.Contains(a.X + dx * t + side, a.Y + dz * t, q));
            }
            void Flush(int k0, int k1, bool shared)
            {
                double t0 = (double)k0 / n * length, t1 = (double)k1 / n * length, u0 = length - t1;
                Push(Ring.Run(f, u0, t1 - t0), t1 - t0, shared ? Math.Max(0, other) : 0, a, b);
            }
            for (var k = 0; k < n; k++)
            {
                var shared = Near(k);
                if (current is null)
                {
                    current = shared;
                    start = k;
                }
                else if (shared != current)
                {
                    Flush(start, k, current.Value);
                    current = shared;
                    start = k;
                }
            }
            if (current is { } last) Flush(start, n, last);
        }
        return result;
    }

    private static V2 Middle(IReadOnlyList<V2> ring)
    {
        double x = 0, z = 0;
        foreach (var p in ring)
        {
            x += p.X / ring.Count;
            z += p.Y / ring.Count;
        }
        return new(x, z);
    }

    private static void Finish(HeroBuilder b, Office c, IEnumerable<OfficeWall> ground, List<V2> top, double topH)
    {
        if (ground.OrderByDescending(w => w.L).FirstOrDefault() is { } wall) OfficeKit.Entrance(b, wall.F, wall.L / 2, c.EntranceW, c.Sign);
        var middle = Middle(top);
        OfficeKit.Mast(b, middle.X, topH, middle.Y, c.MastH);
    }

    private static void Slices(HeroBuilder b, Site site, Office c)
    {
        var slabs = Slabs(site, c);
        var top = slabs.Aggregate((a, s) => s.H > a.H ? s : a);
        var win = c.Win!;
        var walls = slabs.SelectMany(s => Exposed(s).Select(w => (Wall: w, Slab: s))).ToList();
        var pitch = OfficeKit.FitPitch(walls.Select(w => (w.Wall.L, w.Wall.Lo > 0 ? w.Wall.Lo : c.Ground + 0.3, w.Wall.Hi)).ToList(), win, b.Hero ? 1000 : 220);
        for (var i = 0; i < slabs.Count; i++)
        {
            var s = slabs[i];
            OfficeKit.Prism(b, s.Ring, 0, s.H - 0.3, c.Wall, c.WallGroup, 0.05);
            OfficeKit.Prism(b, s.Ring, s.H - 0.3, s.H, c.Roof, Plain, 0.03);
            var mine = walls.Where(w => w.Slab == s).Select(w => w.Wall).ToList();
            foreach (var w in mine)
            {
                var lo = w.Lo > 0 ? w.Lo : c.Ground + 0.3;
                OfficeKit.PunchedSteps(b, w.F, w.L, w.Hi - 0.3, win, pitch, w.Lo > 0 ? w.Lo + 1.3 : c.Ground + 1.1);
                if (w.Lo == 0 && w.L > 6) OfficeKit.GroundGlass(b, w.F, w.L, c.Ground);
                if (c.Strip is { } strip && s.H >= strip.MinH && w.L > 6)
                    foreach (var a in (ReadOnlySpan<double>)[0, w.L - 1.2]) b.Fbox(w.F, a, a + 1.2, lo, w.Hi - 0.3, 0, 0.22, strip.Colour, Glass);
            }
            OfficeKit.Parapet(b, mine, s.H, c.Parapet);
            OfficeKit.Plant(b, s.Ring, s.H, s == top ? 4 : 2, i + c.PlantSeed, s == top ? 3 : 2.4);
        }
        var entry = slabs[Math.Min(c.Entrance, slabs.Count - 1)];
        Finish(b, c, Exposed(entry).Where(w => w.Lo == 0), top.Ring, top.H);
    }

    // --- measured volumes: one solid per rectangle of a roof level

    private sealed class Volume(List<V2> ring, double h)
    {
        public readonly List<V2> Ring = ring;
        public readonly double H = h;
        public readonly double X0 = ring.Min(p => p.X), Z0 = ring.Min(p => p.Y), X1 = ring.Max(p => p.X), Z1 = ring.Max(p => p.Y);
        public bool Flat;
    }

    // a slice must have some width: thinner is a sliver of the cutting
    private static bool Wide(List<V2> q)
    {
        double around = 0;
        for (var i = 0; i < q.Count; i++)
        {
            V2 a = q[i], c = q[(i + 1) % q.Count];
            around += Jm.Hypot(c.X - a.X, c.Y - a.Y);
        }
        return Math.Abs(Ring.Area(q)) >= 0.08 && 2 * Math.Abs(Ring.Area(q)) / around >= 0.08;
    }

    // the exposed walls of a volume: runs where the neighbour outside is lower, from its roof up
    private static IEnumerable<(OfficeWall Wall, Volume Volume)> ExposedAny(Volume s, List<Volume> all)
    {
        foreach (var (f, a, b, length) in Ring.Edges(s.Ring))
        {
            var n = (int)Math.Max(1, Math.Ceiling(length / 0.5));
            double dx = (b.X - a.X) / length, dz = (b.Y - a.Y) / length, nx = f.N.X, nz = f.N.Z;
            double LowAt(int k)
            {
                var t = (k + 0.5) / n * length;
                double px = a.X + dx * t + nx * 0.25, pz = a.Y + dz * t + nz * 0.25, other = 0;
                foreach (var o in all)
                {
                    if (o == s || o.X0 > px || o.X1 < px || o.Z0 > pz || o.Z1 < pz) continue;
                    if (o.H > other && Ring.Contains(px, pz, o.Ring)) other = o.H;
                }
                return other >= s.H - 0.2 ? -1 : Jm.Round(other * 4) / 4;
            }
            var start = 0;
            var current = LowAt(0);
            for (var k = 1; k <= n; k++)
            {
                var value = k < n ? LowAt(k) : double.NaN;
                if (value == current && k < n) continue;
                if (current >= 0)
                {
                    double t0 = (double)start / n * length, t1 = (double)k / n * length, u0 = length - t1;
                    if (t1 - t0 >= 0.8) yield return (new(Ring.Run(f, u0, t1 - t0), t1 - t0, current, s.H, a, b), s);
                }
                start = k;
                current = value;
            }
        }
    }

    private static void Volumes(HeroBuilder b, Site site, Office c)
    {
        var outline = Outline(site);
        var volumes = new List<Volume>();
        foreach (var level in site.Levels!.Where(l => !l.Open))
            foreach (var r in level.Rects)
                foreach (var part in Ring.SliceAxis(outline, 0, r[0], r[1]))
                    foreach (var q in Ring.SliceAxis(part, 1, r[2], r[3]))
                        if (Wide(q)) volumes.Add(new(q, level.H));
        var all = volumes.SelectMany(s => ExposedAny(s, volumes)).ToList();
        var exposed = all.Select(w => w.Volume).ToHashSet();
        var win = c.Win ?? new Windows(c.Fh);
        var pitch = OfficeKit.FitPitch(all.Select(w => (w.Wall.L, w.Wall.Lo > 0 ? w.Wall.Lo : c.Ground + 0.3, w.Wall.Hi)).ToList(), win, b.Hero ? 1000 : 0);
        var top = volumes.Aggregate((a, s) => s.H > a.H ? s : a);
        if (c.Plates)
        {
            foreach (var s in volumes)
            {
                var inner = exposed.Contains(s) ? Ring.SafeInset(s.Ring, Inset) : null;
                s.Flat = inner is null;
                if (inner is null)
                {
                    OfficeKit.Prism(b, s.Ring, 0, s.H, c.PlateColour, Plain, 0.02); // an enclosed or thin volume: a plain slab
                    continue;
                }
                OfficeKit.Prism(b, inner, 0, s.H - 0.03, c.GlassColour, Glass, 0.02);
                var k = 0;
                for (var y = 0.0; y + c.Fh <= s.H - 0.6; y += c.Fh, k++)
                    if (b.Hero || k % 4 == 3) OfficeKit.Prism(b, s.Ring, y + c.Fh - 0.5, y + c.Fh, c.PlateColour, Plain, 0.02);
                OfficeKit.Prism(b, s.Ring, s.H - 0.5, s.H, c.PlateColour, Plain, 0.02);
            }
            foreach (var (w, s) in all)
            {
                var lo = Math.Max(w.Lo, 0) + (w.Lo > 0 ? 0 : c.Fh);
                if (w.Hi - lo < 2.5 || s.Flat) continue;
                var shifted = w.F with { O = new(w.F.O.X - w.F.N.X * Inset, w.F.O.Y, w.F.O.Z - w.F.N.Z * Inset) };
                OfficeKit.Ribbon(b, shifted, w.L, lo, w.Hi - 0.5, c.Fh, b.Hero ? Mullion : 3.4, 0.5, b.Hero);
            }
        }
        else
            foreach (var s in volumes)
            {
                if (b.Hero)
                {
                    OfficeKit.Prism(b, s.Ring, 0, s.H - 0.3, c.Wall, c.WallGroup, 0.05);
                    OfficeKit.Prism(b, s.Ring, s.H - 0.3, s.H, c.Roof, Plain, 0.03);
                }
                else OfficeKit.Prism(b, s.Ring, 0, s.H, c.Wall, c.WallGroup, 0.04);
            }
        // glass roofs where the height data found no return
        foreach (var g in site.GlassRoofs ?? [])
        {
            double x0 = g.Rect[0], x1 = g.Rect[1], z0 = g.Rect[2], z1 = g.Rect[3], w = x1 - x0, d = z1 - z0;
            if (w < 3 || d < 3) continue;
            HeroKit.Hip(b, x0 + 0.3, x1 - 0.3, z0 + 0.3, z1 - 0.3, g.Around, Math.Min(3.5, 0.3 * Math.Min(w, d)), 0x3f8aa0, group: Glass);
        }
        if (b.Hero && !c.Plates)
        {
            foreach (var (w, _) in all)
            {
                var lo = w.Lo > 0 ? w.Lo : c.Ground + 0.3;
                if (w.Hi - lo > 3) OfficeKit.PunchedSteps(b, w.F, w.L, w.Hi - 0.3, win, pitch, w.Lo > 0 ? w.Lo + 1.3 : c.Ground + 1.1);
                if (w.Lo == 0 && w.L > 6) OfficeKit.GroundGlass(b, w.F, w.L, c.Ground);
                if (c.Strip is { } strip && w.Hi >= strip.MinH && w.L > 6)
                    foreach (var a in (ReadOnlySpan<double>)[0, w.L - 1.2]) b.Fbox(w.F, a, a + 1.2, lo, w.Hi - 0.3, 0, 0.22, strip.Colour, Glass);
            }
            for (var i = 0; i < volumes.Count; i++)
            {
                var s = volumes[i];
                if (s.H > 20 || i % 5 == 0) OfficeKit.Parapet(b, all.Where(w => w.Volume == s).Select(w => w.Wall), s.H, c.Parapet, 0);
            }
            for (var i = 0; i < volumes.Count; i++)
            {
                var s = volumes[i];
                if (Math.Abs(Ring.Area(s.Ring)) > 120) OfficeKit.Plant(b, s.Ring, s.H, s == top ? 4 : 1, i + c.PlantSeed, s == top ? 3 : 2.4);
            }
        }
        Finish(b, c, all.Where(w => w.Wall.Lo == 0).Select(w => w.Wall), top.Ring, top.H);
    }

    // the far silhouette: plain blocks
    private static void Far(HeroBuilder b, Site site, Office c)
    {
        if (c.Volumes)
        {
            var levels = site.Levels!;
            var mastTop = levels[^1].H + c.MastH;
            var colour = c.Wall != 0 ? c.Wall : c.PlateColour;
            foreach (var level in levels)
            {
                double x0 = level.Rects.Min(r => r[0]), x1 = level.Rects.Max(r => r[1]), z0 = level.Rects.Min(r => r[2]), z1 = level.Rects.Max(r => r[3]);
                b.Blk((x0 + x1) / 2, 0, (z0 + z1) / 2, x1 - x0, level.H == levels[^1].H ? mastTop : level.H, z1 - z0, 0, colour, Plain);
            }
            return;
        }
        var highest = c.Heights.Max();
        foreach (var s in Slabs(site, c with { Heights = c.Heights.Select(h => h == highest ? h + c.MastH : h).ToArray() }))
        {
            double x0 = s.Ring.Min(p => p.X), x1 = s.Ring.Max(p => p.X), z0 = s.Ring.Min(p => p.Y), z1 = s.Ring.Max(p => p.Y);
            b.Blk((x0 + x1) / 2, 0, (z0 + z1) / 2, x1 - x0, s.H, z1 - z0, 0, c.Wall != 0 ? c.Wall : 0xdfe0e0, Plain);
        }
    }
}

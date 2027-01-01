using System.IO.Compression;
using System.Text.Json;

namespace Gde.Baker.Models;

/// <summary>
/// The silhouette of a building of the top 5000 list (top5000.js, the layer "basis", which leaves out the small caps and
/// rings of the near level): towers and lanterns, projections
/// with their crown, and chimneys. What the building generator decided about the building (main edge, door, roof, floors,
/// height, colours) is not computed here: export.mjs records it from the game into top5000.json.gz.
/// </summary>
internal sealed class Top5000Models : IModelPackage
{
    private sealed record Projection(double W, double Out, double Rise, string Crown);

    private sealed record Crowning(string Kind, string? Pos, double Size, string? Spits);

    private sealed record Variant(Projection? Risaliet, Crowning? Kroning, int Schoorstenen);

    private sealed record Data(Dictionary<string, Variant[]> Variants, Dictionary<(double, double), JsonElement> Plans);

    private static readonly Lazy<Data> Loaded = new(() =>
    {
        using var stream = typeof(Top5000Models).Assembly.GetManifestResourceStream("top5000.json.gz")
            ?? throw new InvalidDataException("top5000.json.gz is not embedded");
        using var gzip = new GZipStream(stream, CompressionMode.Decompress);
        var root = JsonDocument.Parse(gzip).RootElement;
        var options = new JsonSerializerOptions { PropertyNameCaseInsensitive = true };
        return new(root.GetProperty("variants").Deserialize<Dictionary<string, Variant[]>>(options)!,
            root.GetProperty("plans").EnumerateArray().ToDictionary(p => (p[0].GetDouble(), p[1].GetDouble()), p => p));
    });

    public void Register(ModelRegistry models) => models.Family("top5000", input =>
    {
        double x = input.GetProperty("x").GetDouble(), y = input.GetProperty("y").GetDouble();
        var top = input.GetProperty("top");
        var variant = Loaded.Value.Variants[top.GetProperty("type").GetString()!][top.GetProperty("v").GetInt32()];
        var builder = new Silhouette(variant, top.GetProperty("id"), Loaded.Value.Plans[(x, y)]);
        builder.Build();
        return builder.Model(x, y);
    });

    // the colours of top5000.js
    private const int Stone = 0xcdc8bd, Dark = 0x3a3c3e, Metal = 0x8c9196, Concrete = 0x9a978f, Light = 0xe3ddd0, Lead = 0x5f6a70,
        Copper = 0x5f8a7a, Slate = 0x3e4449, Glass = 0x7f8f99;
    private const int Detail = 0, Glazing = 1;
    // the surface table of the hero builders (Colour.Pack) has brick as its group 1: glazing is packed as its glass
    private static readonly int[] Packed = [HeroBuilder.Plain, HeroBuilder.Glass];

    private readonly record struct Edge(double Ax, double Ay, double Tx, double Ty, double Nx, double Ny, double Len)
    {
        public V3 At(double s, double y, double d) => new(Ax + Tx * s + Nx * d, y, Ay + Ty * s + Ny * d);
    }

    private sealed record Roof(double A0, double A1, double TopY, double CMid, double Half, double Ax, double Az, double Cx, double Cz);

    private static int Shade(int hex, double f)
    {
        int Channel(int shift) => (int)Math.Min(255, Jm.Round(((hex >> shift) & 255) * f));
        return (Channel(16) << 16) | (Channel(8) << 8) | Channel(0);
    }

    private static bool IsBrick(int hex)
    {
        int r = (hex >> 16) & 255, g = (hex >> 8) & 255, b = hex & 255;
        return r > g + 25 && r > b + 35;
    }

    // idUnit of top5000types.js
    private static double Unit(string id, int channel)
    {
        uint h = 2166136261;
        foreach (var c in id + "#" + channel) h = unchecked((h ^ c) * 16777619);
        h ^= h >> 15;
        h = unchecked(h * 2246822519);
        h ^= h >> 13;
        return h / 4294967296.0;
    }

    private sealed class Silhouette
    {
        private readonly List<(V3 A, V3 B, V3 C, int Colour)>[] _groups = [[], []];
        private readonly Variant _spec;
        private readonly string _id;
        private readonly Edge? _main;
        private readonly double? _door;
        private readonly Roof? _roof;
        private readonly double _depth, _top, _hmax, _cx, _cy, _w, _d, _floorH;
        private readonly int _wallHex, _wallFlat, _roofHex, _floorCount, _cap;
        private readonly bool _flat;
        private bool _full;

        public Silhouette(Variant spec, JsonElement id, JsonElement plan)
        {
            _spec = spec;
            _id = id.ValueKind == JsonValueKind.String ? id.GetString()! : id.GetRawText();
            var g = plan[2].EnumerateArray().Select(v => v.GetDouble()).ToArray();
            _depth = g[0];
            _top = Math.Max(g[0], g[1] != 0 ? g[1] : g[0]);
            _hmax = Math.Max(Math.Max(g[2], g[1]), g[0]);
            _flat = g[3] != 0;
            (_cx, _cy, _w, _d) = (g[4], g[5], g[6], g[7]);
            (_wallHex, _roofHex) = ((int)g[8], (int)g[9]);
            (_floorH, _floorCount) = (g[10], (int)g[11]);
            _wallFlat = IsBrick(_wallHex) ? Shade(_wallHex, 0.86) : _wallHex;
            if (plan[3].ValueKind == JsonValueKind.Array)
            {
                var m = plan[3].EnumerateArray().Select(v => v.GetDouble()).ToArray();
                _main = new Edge(m[0], m[1], m[2], m[3], m[4], m[5], m[6]);
            }
            if (plan[4].ValueKind == JsonValueKind.Number) _door = plan[4].GetDouble();
            if (plan[5].ValueKind == JsonValueKind.Array)
            {
                var r = plan[5].EnumerateArray().Select(v => v.GetDouble()).ToArray();
                _roof = new Roof(r[0], r[1], r[2], r[3], r[4], r[5], r[6], r[7], r[8]);
            }
            // the ceiling of the level "basis" at the quality "hoog", smaller for a small building
            var size = Math.Max(0.5, Math.Min(1.6, Math.Sqrt(Math.Max(1, _w * _d)) / 14));
            _cap = (int)Jm.Round(220 * size);
        }

        public void Build()
        {
            Crown();
            Projecting();
            Chimneys();
        }

        public Framing.Model Model(double x, double y)
        {
            var model = new Framing.Model();
            for (var g = 0; g < _groups.Length; g++)
                foreach (var t in _groups[g])
                {
                    foreach (var p in (ReadOnlySpan<V3>)[t.A, t.B, t.C])
                    {
                        // the game keeps world positions as floats, and the export took the building's spot off those
                        model.Pos.Add((float)((double)(float)p.X - x));
                        model.Pos.Add((float)p.Y);
                        model.Pos.Add((float)((double)(float)p.Z - y));
                    }
                    model.Col.Add(Colour.Pack(Colour.Stored(Colour.Linear(t.Colour)), Packed[g]));
                }
            return model;
        }

        // --- closed volumes: a volume that does not fit under the ceiling is left out, and the layer is full

        private void Volume(Action fill)
        {
            if (_full) return;
            int b0 = _groups[0].Count, b1 = _groups[1].Count;
            fill();
            if (_cap == 0 || _groups[0].Count + _groups[1].Count <= _cap) return;
            _groups[0].RemoveRange(b0, _groups[0].Count - b0);
            _groups[1].RemoveRange(b1, _groups[1].Count - b1);
            _full = true;
        }

        private void Tri(V3 a, V3 b, V3 c, V3 outward, int colour, int group = Detail)
        {
            var front = V3.Dot(V3.Cross(b - a, c - a), outward) >= 0;
            _groups[group].Add(front ? (a, b, c, colour) : (a, c, b, colour));
        }

        private void Quad(V3 a, V3 b, V3 c, V3 d, V3 outward, int colour, int group = Detail)
        {
            if (V3.Dot(V3.Cross(b - a, c - a), outward) >= 0)
            {
                _groups[group].Add((a, b, c, colour));
                _groups[group].Add((a, c, d, colour));
            }
            else
            {
                _groups[group].Add((a, d, c, colour));
                _groups[group].Add((a, c, b, colour));
            }
        }

        // a box against a facade edge: s along the edge, d outward
        private void EdgeBox(Edge e, double s0, double s1, double y0, double y1, double d0, double d1, int colour, int group = Detail)
        {
            if (s1 - s0 < 1e-3 || y1 - y0 < 1e-3 || d1 - d0 < 1e-3) return;
            Volume(() =>
            {
                var k = new V3[8];
                for (var i = 0; i < 8; i++) k[i] = e.At((i & 1) != 0 ? s1 : s0, (i & 2) != 0 ? y1 : y0, (i & 4) != 0 ? d1 : d0);
                V3 n = new(e.Nx, 0, e.Ny), t = new(e.Tx, 0, e.Ty);
                Quad(k[4], k[5], k[7], k[6], n, colour, group);
                Quad(k[0], k[1], k[3], k[2], new(-e.Nx, 0, -e.Ny), colour, group);
                Quad(k[2], k[3], k[7], k[6], new(0, 1, 0), colour, group);
                Quad(k[0], k[1], k[5], k[4], new(0, -1, 0), colour, group);
                Quad(k[0], k[4], k[6], k[2], new(-e.Tx, 0, -e.Ty), colour, group);
                Quad(k[1], k[5], k[7], k[3], t, colour, group);
            });
        }

        // a triangular prism against the facade (pediment, gable)
        private void Gable(Edge e, double s0, double s1, double y, double h, double d0, double d1, int colour)
        {
            if (s1 - s0 < 0.05 || h < 0.05 || d1 - d0 < 1e-3) return;
            var sm = (s0 + s1) / 2;
            Volume(() =>
            {
                var n = new V3(e.Nx, 0, e.Ny);
                Tri(e.At(s0, y, d1), e.At(s1, y, d1), e.At(sm, y + h, d1), n, colour);
                Tri(e.At(s0, y, d0), e.At(s1, y, d0), e.At(sm, y + h, d0), new(-n.X, 0, -n.Z), colour);
                Quad(e.At(s0, y, d0), e.At(s1, y, d0), e.At(s1, y, d1), e.At(s0, y, d1), new(0, -1, 0), colour);
                V3 left = new(-e.Tx * h, sm - s0, -e.Ty * h), right = new(e.Tx * h, s1 - sm, e.Ty * h);
                Quad(e.At(s0, y, d0), e.At(s0, y, d1), e.At(sm, y + h, d1), e.At(sm, y + h, d0), left, colour);
                Quad(e.At(s1, y, d0), e.At(s1, y, d1), e.At(sm, y + h, d1), e.At(sm, y + h, d0), right, colour);
            });
        }

        // a box free in the world: centre, axis u, half sizes
        private void Box(double x, double z, double ux, double uz, double hu, double hv, double y0, double y1, int colour, int group = Detail)
        {
            double vx = -uz, vz = ux;
            V3 P(double a, double b, double y) => new(x + ux * a + vx * b, y, z + uz * a + vz * b);
            Volume(() =>
            {
                Quad(P(-hu, -hv, y0), P(hu, -hv, y0), P(hu, -hv, y1), P(-hu, -hv, y1), new(-vx, 0, -vz), colour, group);
                Quad(P(-hu, hv, y0), P(hu, hv, y0), P(hu, hv, y1), P(-hu, hv, y1), new(vx, 0, vz), colour, group);
                Quad(P(-hu, -hv, y0), P(-hu, hv, y0), P(-hu, hv, y1), P(-hu, -hv, y1), new(-ux, 0, -uz), colour, group);
                Quad(P(hu, -hv, y0), P(hu, hv, y0), P(hu, hv, y1), P(hu, -hv, y1), new(ux, 0, uz), colour, group);
                Quad(P(-hu, -hv, y1), P(hu, -hv, y1), P(hu, hv, y1), P(-hu, hv, y1), new(0, 1, 0), colour, group);
                Quad(P(-hu, -hv, y0), P(hu, -hv, y0), P(hu, hv, y0), P(-hu, hv, y0), new(0, -1, 0), colour, group);
            });
        }

        // a truncated cone or cylinder, with r1 = 0 a pyramid
        private void Frustum(double x, double z, double r0, double r1, double y0, double y1, int n, int colour, double turn = 0) => Volume(() =>
        {
            V3[] p0 = new V3[n], p1 = new V3[n];
            for (var i = 0; i < n; i++)
            {
                var a = turn + (double)i / n * Math.PI * 2;
                p0[i] = new(x + Jm.Cos(a) * r0, y0, z + Jm.Sin(a) * r0);
                p1[i] = new(x + Jm.Cos(a) * r1, y1, z + Jm.Sin(a) * r1);
            }
            V3 c0 = new(x, y0, z), c1 = new(x, y1, z);
            for (var i = 0; i < n; i++)
            {
                var j = (i + 1) % n;
                var middle = turn + (i + 0.5) / n * Math.PI * 2;
                var outward = new V3(Jm.Cos(middle), 0.3, Jm.Sin(middle));
                if (r1 > 1e-4)
                {
                    Quad(p0[i], p0[j], p1[j], p1[i], outward, colour);
                    Tri(c1, p1[i], p1[j], new(0, 1, 0), colour);
                }
                else Tri(p0[i], p0[j], c1, outward, colour);
                Tri(c0, p0[i], p0[j], new(0, -1, 0), colour);
            }
        });

        // a small gable roof free in the world (a turret with a saddle roof)
        private void Saddle(double x, double z, double ux, double uz, double hu, double hv, double y0, double y1, int colour)
        {
            double vx = -uz, vz = ux;
            V3 P(double a, double b, double y) => new(x + ux * a + vx * b, y, z + uz * a + vz * b);
            Volume(() =>
            {
                Tri(P(-hu, -hv, y0), P(-hu, hv, y0), P(-hu, 0, y1), new(-ux, 0, -uz), colour);
                Tri(P(hu, -hv, y0), P(hu, hv, y0), P(hu, 0, y1), new(ux, 0, uz), colour);
                Quad(P(-hu, -hv, y0), P(hu, -hv, y0), P(hu, 0, y1), P(-hu, 0, y1), new(-vx, 1, -vz), colour);
                Quad(P(-hu, hv, y0), P(hu, hv, y0), P(hu, 0, y1), P(-hu, 0, y1), new(vx, 1, vz), colour);
                Quad(P(-hu, -hv, y0), P(hu, -hv, y0), P(hu, hv, y0), P(-hu, hv, y0), new(0, -1, 0), colour);
            });
        }

        // --- the parts

        private void Crown()
        {
            if (_spec.Kroning is not { } k) return;
            var room = Math.Max(0, _hmax - _top); // what the data measures above the ridge (a tower or spire)
            var baseY = _flat ? _depth : _top;
            double x = _cx, z = _cy, ux = 1, uz = 0;
            if (_main is { } m) (ux, uz) = (m.Tx, m.Ty);
            var size = Math.Max(2.2, Math.Min(9, k.Size * Math.Min(_w, _d) * 2));
            if (_main is { } e && k.Pos is "voor" or "hoek")
            {
                var p = e.At(k.Pos == "voor" ? e.Len / 2 : Math.Min(e.Len - size * 0.6, size * 0.6), 0, -size * 0.6);
                (x, z) = (p.X, p.Z);
            }
            var hs = size / 2;
            if (k.Kind is "dakruiter" or "lantaarn" or "koepel" || k.Kind == "toren" && room < 4)
            {
                // something small on the roof only where the height data show something above it, or on the ridge of a church
                if (room < 1 && k.Pos != "voor" && !(k.Kind == "lantaarn" && _flat)) return;
                if (!_flat)
                {
                    // on the ridge, at the end by the front; without a known ridge it would float beside the roof
                    if (_roof is not { } rf) return;
                    double mid = (rf.A0 + rf.A1) / 2, a = mid;
                    if (_main is { } f && k.Pos is "voor" or "hoek")
                    {
                        var p = f.At(f.Len / 2, 0, 0);
                        var inset = Math.Min(2.5, (rf.A1 - rf.A0) * 0.25);
                        a = p.X * rf.Ax + p.Z * rf.Az < mid ? rf.A0 + inset : rf.A1 - inset;
                    }
                    (x, z, baseY) = (a * rf.Ax + rf.CMid * rf.Cx, a * rf.Az + rf.CMid * rf.Cz, rf.TopY - 0.4);
                }
            }
            if (k.Kind == "toren")
            {
                // a real tower only when something high was measured above the ridge; otherwise a ridge turret
                if (room >= 4) Tower(k, x, z, ux, uz, hs, baseY, room);
                else Turret(x, z, ux, uz, baseY);
            }
            else if (k.Kind == "dakruiter") Turret(x, z, ux, uz, baseY);
            else if (k.Kind is "lantaarn" or "koepel")
            {
                var r = Math.Max(1, Math.Min(4, size * 0.5));
                if (k.Kind == "lantaarn" && _flat)
                {
                    Box(_cx, _cy, ux, uz, r * 1.6, r, _depth, _depth + 1.4, Glass, Glazing);
                    Box(_cx, _cy, ux, uz, r * 1.6 + 0.2, r + 0.2, _depth + 1.4, _depth + 1.6, Metal);
                }
                else
                {
                    var b0 = _flat ? _depth : baseY - 0.4;
                    Frustum(x, z, r * 0.8, r * 0.8, b0, b0 + 1.6, 8, _wallFlat, Math.PI / 8);
                    Frustum(x, z, r * 0.95, 0.15, b0 + 1.6, b0 + 1.6 + r * 1.1, 8, Copper, Math.PI / 8);
                }
            }
            else if (k.Kind == "schoorsteen")
            {
                // a factory chimney only where height was measured, else a sturdy one above the roof
                var height = room >= 5 ? room + (_top - _depth) : 3.5;
                var p = _main is { } f ? f.At(Math.Min(f.Len - 1.2, 1.2), 0, -1.2) : new V3(_cx, 0, _cy);
                Frustum(p.X, p.Z, 0.9, 0.6, _flat ? _depth : _depth + 0.5, baseY + height, 10, 0x7a3e2c);
                Frustum(p.X, p.Z, 0.72, 0.72, baseY + height, baseY + height + 0.4, 10, Dark);
            }
            else if (k.Kind == "opbouw" && _flat)
            {
                var hu = Math.Max(1.5, Math.Min(8, _w * k.Size));
                var hv = Math.Max(1.5, Math.Min(6, _d * k.Size));
                Box(x, z, ux, uz, Math.Min(hu, _w * 0.4), Math.Min(hv, _d * 0.4), _depth, _depth + 2.6, Concrete);
            }
            else if (k.Kind == "kap")
                Frustum(_cx, _cy, Math.Min(_w, _d) * 0.45, Math.Min(_w, _d) * 0.2, _top, _top + 2.5, 8, 0x4a3426);
        }

        private void Tower(Crowning k, double x, double z, double ux, double uz, double hs, double baseY, double room)
        {
            var shaft = baseY + room * (k.Spits == "plat" ? 0.92 : 0.6);
            Box(x, z, ux, uz, hs, hs, _flat ? _depth - 0.5 : _depth * 0.5, shaft, _wallFlat);
            // the sound holes
            foreach (var (a, b) in (ReadOnlySpan<(int, int)>)[(1, 0), (-1, 0), (0, 1), (0, -1)])
            {
                double px = x + (ux * a - uz * b) * (hs + 0.01), pz = z + (uz * a + ux * b) * (hs + 0.01);
                Box(px, pz, a != 0 ? ux : -uz, a != 0 ? uz : ux, Math.Min(0.5, hs * 0.3), 0.04, shaft - 2.0, shaft - 0.7, Dark);
            }
            var height = _hmax - shaft;
            if (k.Spits == "naald") Frustum(x, z, hs * 1.15, 0, shaft, shaft + Math.Max(1, height), 8, Slate, Math.PI / 8);
            else if (k.Spits == "zadel") Saddle(x, z, ux, uz, hs + 0.1, hs + 0.1, shaft, shaft + Math.Max(1, height), _roofHex);
            else Box(x, z, ux, uz, hs + 0.15, hs + 0.15, shaft, shaft + Math.Max(0.4, Math.Min(height, 0.6)), Stone);
        }

        // a ridge turret: a small octagonal tower on the ridge or the flat roof, with a spire
        private void Turret(double x, double z, double ux, double uz, double baseY)
        {
            var r = Math.Max(0.6, Math.Min(1.4, Math.Min(_w, _d) * 0.08));
            var b0 = baseY - (_flat ? 0 : 0.6);
            Box(x, z, ux, uz, r * 1.1, r * 1.1, b0, b0 + 0.9, Shade(_roofHex, 0.9));
            Frustum(x, z, r, r, b0 + 0.9, b0 + 2.3, 8, Light, Math.PI / 8);
            Frustum(x, z, r * 1.15, 0, b0 + 2.3, b0 + 3.6, 8, Lead, Math.PI / 8);
        }

        private void Projecting()
        {
            if (_spec.Risaliet is not { } r || _main is not { } e || e.Len < 3) return;
            var width = r.W >= 1 ? e.Len : Math.Max(2.4, Math.Min(Math.Min(12, e.Len * r.W), e.Len - 0.6));
            var sc = _door is { } door ? Math.Max(width / 2, Math.Min(e.Len - width / 2, door)) : e.Len / 2;
            double s0 = sc - width / 2, s1 = sc + width / 2, out_ = r.Out, top = _depth + (_flat ? Math.Min(r.Rise, 2.5) : 0);
            var colour = _wallFlat;
            // the body only when it stands out; a whole front (w = 1) gets the crown alone
            if (out_ >= 0.05)
            {
                EdgeBox(e, s0, s1, 0, top, -0.02, out_, colour);
                for (var f = 0; f < _floorCount; f++)
                {
                    if (f == 0 && _door is { } d && Math.Abs(d - sc) < width / 2) continue;
                    double glazing = Math.Min(width * 0.5, 1.8), y0 = f * _floorH + _floorH * 0.25, y1 = Math.Min(top - 0.3, f * _floorH + _floorH * 0.85);
                    if (y1 - y0 > 0.5) EdgeBox(e, sc - glazing / 2, sc + glazing / 2, y0, y1, out_, out_ + 0.03, Glass, Glazing);
                }
            }
            var d1 = Math.Max(out_, 0.1);
            var lift = _flat ? top : _depth;
            var ch = _flat ? 0 : Math.Max(0, _top - _depth); // under a pitched roof the crown reaches the ridge
            if (r.Crown == "fronton") Gable(e, s0 - 0.1, s1 + 0.1, lift, Math.Max(0.8, Math.Min(width * 0.22, 3)), -0.02, d1 + 0.1, Light);
            else if (r.Crown == "topgevel")
                Gable(e, s0, s1, lift, Math.Max(1.2, Math.Min(Math.Min(ch != 0 ? ch : width * 0.45, width * 0.6), 6)), -0.02, d1, colour);
            else if (r.Crown == "trap")
            {
                var steps = width > 7 ? 5 : 4;
                var height = Math.Max(1.6, Math.Min(Math.Min(ch != 0 ? ch : width * 0.6, width * 0.8), 7));
                for (var i = 0; i < steps; i++)
                {
                    double inset = width / 2 * ((double)i / steps), y0 = lift + height * i / steps, y1 = lift + height * (i + 1) / steps;
                    EdgeBox(e, s0 + inset, s1 - inset, y0, y1, -0.02, d1, colour);
                }
            }
            else if (r.Crown is "attiek" or "plat")
            {
                EdgeBox(e, s0 - 0.05, s1 + 0.05, lift, lift + 0.6, -0.02, d1 + 0.05, Shade(colour, 0.95));
                EdgeBox(e, s0 - 0.12, s1 + 0.12, lift + 0.6, lift + 0.75, -0.02, d1 + 0.12, Stone);
            }
        }

        private void Chimneys()
        {
            var n = _spec.Schoorstenen;
            if (n == 0) return;
            var colour = IsBrick(_wallHex) ? Shade(_wallHex, 0.95) : 0x8a4a33;
            for (var i = 0; i < n; i++)
            {
                var share = n == 1 ? 0.5 : (double)i / (n - 1);
                double x, z, y0, y1;
                if (_roof is { } rf)
                {
                    var a = rf.A0 + (rf.A1 - rf.A0) * (0.18 + 0.64 * share);
                    var c = rf.CMid + (Unit(_id, 20 + i) < 0.5 ? -1 : 1) * Math.Min(0.9, rf.Half * 0.3);
                    (x, z, y0, y1) = (a * rf.Ax + c * rf.Cx, a * rf.Az + c * rf.Cz, rf.TopY - 1.6, rf.TopY + 0.9);
                }
                else if (_main is { } m)
                {
                    var p = m.At(m.Len * (0.2 + 0.6 * share), 0, -1.0);
                    (x, z, y0, y1) = (p.X, p.Z, _top - 0.4, _top + 1.3);
                }
                else continue;
                Box(x, z, 1, 0, 0.32, 0.45, y0, y1, colour);
            }
        }
    }
}

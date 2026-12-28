using System.Text.Json;

namespace Gde.Baker.Models;

/// <summary>
/// The shop blocks of winkelcentrum Paddepoel (paddepoelBlock of paddepoel3d.js) and the flat-pack store (eikea of
/// landmarks3d.js). Built in map coordinates, one model per footprint.
/// </summary>
internal sealed class CityShops : IModelPackage
{
    private const int PlainG = 0, BrickG = 1, GlassG = 2, MetalG = 3;

    public void Register(ModelRegistry models)
    {
        models.Add("landmark3d:Winkelcentrum Paddepoel", input => OnRing(input, Block));
        models.Add("landmark3d:Bouwpakhuis", input => OnRing(input, Store));
    }

    /// <summary>landmark() of hero_export.mjs: the float positions around the average of the ring.</summary>
    private static Framing.Model OnRing(JsonElement input, Action<GeoBuilder, List<V2>> build)
    {
        var ring = input.GetProperty("ring").EnumerateArray().Select(q => new V2(q[0].GetDouble(), q[1].GetDouble())).ToList();
        var b = new GeoBuilder(6);
        build(b, ring);
        double cx = ring.Aggregate(0.0, (s, q) => s + q.X) / ring.Count, cy = ring.Aggregate(0.0, (s, q) => s + q.Y) / ring.Count;
        var model = new Framing.Model();
        for (var group = 0; group < 6; group++)
            foreach (var t in b.Triangles(group))
            {
                foreach (var p in (ReadOnlySpan<V3>)[t.A, t.B, t.C])
                {
                    model.Pos.Add((float)((float)p.X - cx));
                    model.Pos.Add((float)p.Y);
                    model.Pos.Add((float)((float)p.Z - cy));
                }
                model.Col.Add(Colour.Pack(Colour.Stored(t.Colour), group));
            }
        return model;
    }

    // --- edges of a ring ---------------------------------------------------------------------------------------------------

    private readonly record struct Edge(V2 A, V2 B, double Len, double Tx, double Ty, double Nx, double Ny)
    {
        /// <summary>A point t metres along the edge, <paramref name="off"/> outside it, at height y.</summary>
        public V3 At(double t, double off, double y) => new(A.X + Tx * t + Nx * off, y, A.Y + Ty * t + Ny * off);

        public V3 Out => new(Nx, 0, Ny);
    }

    private static double Area(IReadOnlyList<V2> r)
    {
        double a = 0;
        for (var i = 0; i < r.Count; i++)
        {
            V2 p = r[i], q = r[(i + 1) % r.Count];
            a += p.X * q.Y - q.X * p.Y;
        }
        return a / 2;
    }

    private static List<Edge> Edges(IReadOnlyList<V2> ring)
    {
        var sign = Area(ring) >= 0 ? 1 : -1;
        var result = new List<Edge>();
        for (var i = 0; i < ring.Count; i++)
        {
            V2 a = ring[i], b = ring[(i + 1) % ring.Count];
            double dx = b.X - a.X, dy = b.Y - a.Y, len = Jm.Hypot(dx, dy);
            if (len < 0.05) continue;
            result.Add(new(a, b, len, dx / len, dy / len, sign * dy / len, -sign * dx / len));
        }
        return result;
    }

    // --- Bouwpakhuis -------------------------------------------------------------------------------------------------------

    private static readonly Dictionary<char, string[]> Letters = new()
    {
        ['A'] = [".###.", "#...#", "#####", "#...#", "#...#"],
        ['B'] = ["####.", "#...#", "####.", "#...#", "####."],
        ['H'] = ["#...#", "#...#", "#####", "#...#", "#...#"],
        ['I'] = ["###", ".#.", ".#.", ".#.", "###"],
        ['K'] = ["#...#", "#..#.", "###..", "#..#.", "#...#"],
        ['O'] = [".###.", "#...#", "#...#", "#...#", ".###."],
        ['P'] = ["####.", "#...#", "####.", "#....", "#...."],
        ['S'] = [".####", "#....", ".###.", "....#", "####."],
        ['U'] = ["#...#", "#...#", "#...#", "#...#", ".###."],
        ['W'] = ["#...#", "#...#", "#.#.#", "##.##", "#...#"],
    };

    private static void Store(GeoBuilder b, List<V2> ring)
    {
        const double h = 14;
        const int body = 0xb5523b, cream = 0xf1e6c8;
        for (var i = 0; i < ring.Count; i++)
        {
            V2 p = ring[i], q = ring[(i + 1) % ring.Count];
            b.Quad(new(p.X, 0, p.Y), new(q.X, 0, q.Y), new(q.X, h, q.Y), new(p.X, h, p.Y), body, PlainG);
        }
        var contour = ring.ToList();
        if (Area(contour) < 0) contour.Reverse();
        foreach (var (i, j, k) in Earcut(contour))
            b.Tri(new(contour[i].X, h, contour[i].Y), new(contour[j].X, h, contour[j].Y), new(contour[k].X, h, contour[k].Y), 0x6f7479, PlainG);
        var edges = Edges(ring);
        foreach (var e in edges)
            b.QuadOut(e.At(0, 0.06, h - 2.4), e.At(e.Len, 0.06, h - 2.4), e.At(e.Len, 0.06, h - 0.9), e.At(0, 0.06, h - 0.9), e.Out, cream, PlainG);
        foreach (var e in edges.Where(e => e.Len > 40).OrderByDescending(e => e.Len).Take(2))
        {
            V3 At(double t, double y) => e.At(t, 0.1, y);
            const string word = "BOUWPAKHUIS";
            // the letters fill at most 70% of the wall, never bigger than 1,25 m
            var cols = word.Aggregate(-1.12, (s, ch) => s + Letters[ch][0].Length + 1.12);
            double px = Math.Min(1.25, e.Len * 0.7 / cols), gap = px * 1.12;
            var width = cols * px;
            // letters read left to right for someone facing the wall from outside
            var dir = Area(ring) >= 0 ? -1 : 1;
            var t = e.Len / 2 - dir * width / 2;
            foreach (var ch in word)
            {
                var rows = Letters[ch];
                for (var r = 0; r < rows.Length; r++)
                    for (var k = 0; k < rows[r].Length; k++)
                    {
                        if (rows[r][k] != '#') continue;
                        double t0 = t + k * px * dir, y1 = h - 3.2 - r * px;
                        b.QuadOut(At(t0, y1 - px), At(t0 + px * dir, y1 - px), At(t0 + px * dir, y1), At(t0, y1), e.Out, cream, PlainG);
                    }
                t += (rows[0].Length * px + gap) * dir;
            }
            // entrance: glass doors in the middle
            b.QuadOut(At(e.Len / 2 - 4, 0.02), At(e.Len / 2 + 4, 0.02), At(e.Len / 2 + 4, 3.2), At(e.Len / 2 - 4, 3.2), e.Out, 0x2d3b44, GlassG);
        }
    }

    // --- Paddepoel ---------------------------------------------------------------------------------------------------------

    private const double Eave = 6.6, NewH = 10.8, Floor = 2.9, FlatsDepth = 11, FlatsStoreys = 3;

    private const int BrickDark = 0x56575b, Aubergine = 0x5d4a50, Panel = 0xd8d4cc, Fascia = 0xece9e2, Coping = 0xb9bab6,
        Roof = 0x5a5c5e, Glass = 0x2f3d46, RoofGlass = 0x8fb3c2, Steel = 0x3a3f44, White = 0xe9e7e1,
        Stone = 0xcfc6b4, Alu = 0xb3b6b6, Alu2 = 0xa1a5a6, FlatBrick = 0x7a5646, Teal = 0x2f97a6;

    private static readonly int[] ShopAccents = [0xb8322a, 0x2f6fb8, 0x3b8f3b, 0xd0652a, 0x7a4fb0, 0x23948a, 0xc98a16, 0xc23f78];

    // the covered streets: centre line and half width
    private static readonly (V2 A, V2 B, double W)[] Streets =
    [
        (new(-1463.92, -1229.24), new(-1421.89, -1108.11), 9.5),
        (new(-1451.44, -1201.25), new(-1345.79, -1236.17), 4),
        (new(-1344.86, -1241.22), new(-1336.11, -1195.05), 3.6),
        (new(-1407.57, -1215.04), new(-1395.97, -1178.99), 7),
        (new(-1498.62, -1081.71), new(-1423.86, -1106.06), 3.5),
        (new(-1416.83, -1105.17), new(-1395.58, -1092.42), 4),
        (new(-1395.58, -1092.42), new(-1377.36, -1080.64), 3.6),
    ];

    private static readonly V2 Plaza = new(-1423.89, -1108.07), NewBlockAt = new(-1437.43, -1077.66), FlatsAt = new(-1386.08, -1249.61);
    private const double PlazaR = 8.5;

    private static double Hash(double x, double y)
    {
        var s = Jm.Sin(x * 12.9898 + y * 78.233) * 43758.5453;
        return s - Math.Floor(s);
    }

    private static double StreetDistance(double x, double y)
    {
        var best = double.PositiveInfinity;
        foreach (var s in Streets)
        {
            double abx = s.B.X - s.A.X, aby = s.B.Y - s.A.Y, len2 = abx * abx + aby * aby;
            var t = len2 > 1e-9 ? ((x - s.A.X) * abx + (y - s.A.Y) * aby) / len2 : 0;
            t = t <= 0 ? 0 : t >= 1 ? 1 : t;
            double dx = x - (s.A.X + abx * t), dy = y - (s.A.Y + aby * t);
            best = Math.Min(best, Math.Sqrt(dx * dx + dy * dy) - s.W);
        }
        return Math.Min(best, Jm.Hypot(x - Plaza.X, y - Plaza.Y) - PlazaR);
    }

    // a wall whose outside is under the glass roof: a shop front on the street
    private static bool FacesStreet(Edge e)
    {
        var hits = 0;
        foreach (var t in (ReadOnlySpan<double>)[0.25, 0.5, 0.75])
            if (StreetDistance(e.A.X + e.Tx * e.Len * t + e.Nx * 1.5, e.A.Y + e.Ty * e.Len * t + e.Ny * 1.5) < 0.8) hits++;
        return hits >= 2;
    }

    // oriented box, bottom face omitted
    private static void OBox(GeoBuilder b, double cx, double cy, double y0, double sx, double sy, double h, double rot, int colour, int group)
    {
        double c = Jm.Cos(rot), s = Jm.Sin(rot), hx = sx / 2, hy = sy / 2, y1 = y0 + h;
        V3 P(double a, double d, double y) => new(cx + a * c - d * s, y, cy + a * s + d * c);
        V3[] p = [P(-hx, -hy, y0), P(hx, -hy, y0), P(hx, hy, y0), P(-hx, hy, y0)];
        V3[] q = [P(-hx, -hy, y1), P(hx, -hy, y1), P(hx, hy, y1), P(-hx, hy, y1)];
        for (var i = 0; i < 4; i++)
        {
            var j = (i + 1) % 4;
            b.Quad(p[i], p[j], q[j], q[i], colour, group);
        }
        b.Quad(q[0], q[1], q[2], q[3], colour, group);
    }

    // a box on an edge's outside: centred t metres along it, outward proud of the wall
    private static void EBox(GeoBuilder b, Edge e, double t, double y0, double w, double h, double d, int colour, int group, double outward = 0)
    {
        var off = outward + d / 2;
        OBox(b, e.A.X + e.Tx * t + e.Nx * off, e.A.Y + e.Ty * t + e.Ny * off, y0, w, d, h, Jm.Atan2(e.Ty, e.Tx), colour, group);
    }

    // a flat face on an edge's outside, from t0 to t1 along it
    private static void EFace(GeoBuilder b, Edge e, double t0, double t1, double y0, double y1, int colour, int group, double outward = 0.01) =>
        b.QuadOut(e.At(t0, outward, y0), e.At(t1, outward, y0), e.At(t1, outward, y1), e.At(t0, outward, y1), e.Out, colour, group);

    private static void Cap(GeoBuilder b, List<V2> ring, double y, int colour)
    {
        foreach (var (i, j, k) in Earcut(ring))
            b.TriOut(new(ring[i].X, y, ring[i].Y), new(ring[j].X, y, ring[j].Y), new(ring[k].X, y, ring[k].Y), new(0, 1, 0), colour, PlainG);
    }

    private static void ShopFront(GeoBuilder b, Edge e, double top)
    {
        EFace(b, e, 0, e.Len, 0, top, Panel, PlainG);
        if (e.Len < 2.5) return;
        EBox(b, e, e.Len / 2, 0.15, e.Len - 0.8, 3.45, 0.06, Glass, GlassG, 0.02);
        for (var t = 0.4; t <= e.Len - 0.3; t += 3.2) EBox(b, e, t, 0, 0.14, 3.7, 0.1, Steel, MetalG, 0.02);
        // the sign zone: a white fascia with a coloured board per shop unit
        EBox(b, e, e.Len / 2, 3.7, e.Len, 0.9, 0.16, Fascia, PlainG, 0.02);
        var units = Math.Max(1, Jm.Round(e.Len / 9));
        for (var k = 0; k < units; k++)
        {
            var t = (k + 0.5) * e.Len / units;
            var colour = ShopAccents[(int)Math.Floor(Hash(e.A.X + t, e.A.Y) * ShopAccents.Length)];
            EBox(b, e, t, 3.82, Math.Min(3.4, e.Len / units - 0.6), 0.66, 0.04, colour, PlainG, 0.18);
        }
    }

    private static void OuterWall(GeoBuilder b, Edge e, double top)
    {
        EFace(b, e, 0, e.Len, 0, 4.2, BrickDark, BrickG);
        EFace(b, e, 0, e.Len, 4.2, top, Aubergine, PlainG);
        if (e.Len < 9) return;
        // shop windows between piers, a glass luifel on brackets above them
        var n = Math.Max(1, Jm.Round(e.Len / 6.5));
        var step = e.Len / n;
        for (var k = 0; k < n; k++) EBox(b, e, (k + 0.5) * step, 0.35, step - 1.1, 2.9, 0.05, Glass, GlassG, 0.02);
        for (var k = 0; k <= n; k++) EBox(b, e, Math.Min(e.Len - 0.35, Math.Max(0.35, k * step)), 0, 0.7, top - 0.2, 0.2, Aubergine, PlainG, 0.01);
        V3 P(double t, double outward, double y) => e.At(t, outward, y);
        b.QuadOut(P(0.4, 0.2, 4.0), P(e.Len - 0.4, 0.2, 4.0), P(e.Len - 0.4, 2.4, 3.55), P(0.4, 2.4, 3.55), new(0, 1, 0), RoofGlass, GlassG);
        b.QuadOut(P(0.4, 2.4, 3.55), P(e.Len - 0.4, 2.4, 3.55), P(e.Len - 0.4, 2.45, 3.4), P(0.4, 2.45, 3.4), e.Out, Steel, MetalG);
        for (var t = 0.6; t < e.Len - 0.3; t += 3.6)
            b.QuadOut(P(t - 0.05, 0.2, 4.05), P(t - 0.05, 2.4, 3.6), P(t - 0.05, 2.4, 3.4), P(t - 0.05, 0.2, 3.7), new(e.Tx, 0, e.Ty), Steel, MetalG);
    }

    private static V2 Centroid(List<V2> ring) =>
        new(ring.Aggregate(0.0, (s, p) => s + p.X) / ring.Count, ring.Aggregate(0.0, (s, p) => s + p.Y) / ring.Count);

    private static bool Inside(List<V2> ring, double x, double y)
    {
        var inside = false;
        for (int i = 0, j = ring.Count - 1; i < ring.Count; j = i++)
        {
            V2 a = ring[i], c = ring[j];
            if (a.Y > y != c.Y > y && x < (c.X - a.X) * (y - a.Y) / (c.Y - a.Y) + a.X) inside = !inside;
        }
        return inside;
    }

    private static void RoofTop(GeoBuilder b, List<V2> ring, List<Edge> edges, double top)
    {
        Cap(b, ring, top, Roof);
        foreach (var e in edges) EBox(b, e, e.Len / 2, top, e.Len + 0.1, 0.3, 0.3, Coping, PlainG, -0.3);
        // plant on the roof
        var c = Centroid(ring);
        for (var k = 0; k < 3; k++)
        {
            double x = c.X + (Hash(c.X + k, c.Y) - 0.5) * 16, y = c.Y + (Hash(c.Y, c.X - k) - 0.5) * 16;
            if (!Inside(ring, x, y) || StreetDistance(x, y) < 3) continue;
            OBox(b, x, y, top, 2.2 + k * 0.6, 1.6, 1.1, Hash(x, y) * 3, Coping, MetalG);
        }
    }

    // the supermarket and gym of 2026
    private static void NewBlock(GeoBuilder b, List<V2> ring, List<Edge> edges)
    {
        foreach (var e in edges)
        {
            if (FacesStreet(e)) ShopFront(b, e, Eave);
            else
            {
                // high natural stone plinth with big aluminium-framed windows
                EFace(b, e, 0, e.Len, 0, 5.2, Stone, PlainG);
                var bays = Math.Max(1, Jm.Round(e.Len / 7.5));
                var step = e.Len / bays;
                for (var k = 0; k < bays; k++)
                {
                    EBox(b, e, (k + 0.5) * step, 0.5, step - 1.4, 4.0, 0.05, Glass, GlassG, 0.02);
                    EBox(b, e, (k + 0.5) * step, 0.42, step - 1.2, 0.12, 0.1, Alu, MetalG, 0.02);
                    EBox(b, e, (k + 0.5) * step, 4.5, step - 1.2, 0.12, 0.1, Alu, MetalG, 0.02);
                }
            }
            // the gym upstairs: long vertical aluminium panels, a band of windows
            var n = Math.Max(1, Jm.Round(e.Len / 0.9));
            var lo = FacesStreet(e) ? Eave : 5.2;
            for (var k = 0; k < n; k++) EFace(b, e, k * e.Len / n, (k + 1) * e.Len / n, lo, NewH, k % 2 != 0 ? Alu : Alu2, PlainG);
            if (e.Len > 8) EBox(b, e, e.Len / 2, 7.0, e.Len - 3, 2.2, 0.05, Glass, GlassG, 0.03);
        }
        RoofTop(b, ring, edges, NewH);
    }

    private static void FlatsOnTop(GeoBuilder b)
    {
        V2 p = new(-1461.6, -1241.15), q = new(-1348.96, -1277.69);
        var length = Jm.Hypot(q.X - p.X, q.Y - p.Y);
        double ux = (q.X - p.X) / length, uy = (q.Y - p.Y) / length;
        // inward (south, away from the Eikenlaan)
        double vx = -uy, vy = ux;
        const double y0 = Eave, y1 = Eave + FlatsStoreys * Floor;
        List<V2> ring = [p, q, new(q.X + vx * FlatsDepth, q.Y + vy * FlatsDepth), new(p.X + vx * FlatsDepth, p.Y + vy * FlatsDepth)];
        var edges = Edges(ring);
        foreach (var e in edges)
        {
            EFace(b, e, 0, e.Len, y0, y1, FlatBrick, BrickG, 0.025);
            if (e.Len < 15) continue;
            for (var f = 0; f < FlatsStoreys; f++)
            {
                var fy = y0 + f * Floor;
                for (var t = 2.5; t < e.Len - 2; t += 5.4)
                {
                    EBox(b, e, t, fy + 0.9, 2.6, 1.5, 0.07, Glass, GlassG);
                    // balcony: white slab, teal front
                    EBox(b, e, t + 2.2, fy + 0.02, 2.4, 0.2, 1.4, White, PlainG);
                    EBox(b, e, t + 2.2, fy + 0.22, 2.4, 1.0, 0.06, Teal, PlainG, 1.36);
                }
            }
        }
        Cap(b, ring, y1, Roof);
        foreach (var e in edges) EBox(b, e, e.Len / 2, y1 - 0.4, e.Len + 0.2, 0.7, 0.14, Teal, PlainG);
    }

    private static void Block(GeoBuilder b, List<V2> ring)
    {
        var edges = Edges(ring);
        var c = Centroid(ring);
        if (Jm.Hypot(c.X - NewBlockAt.X, c.Y - NewBlockAt.Y) < 14)
        {
            NewBlock(b, ring, edges);
            return;
        }
        // hero_export.mjs marks no party walls
        foreach (var e in edges)
        {
            if (FacesStreet(e)) ShopFront(b, e, Eave);
            else OuterWall(b, e, Eave);
        }
        RoofTop(b, ring, edges, Eave);
        if (Jm.Hypot(c.X - FlatsAt.X, c.Y - FlatsAt.Y) < 16) FlatsOnTop(b);
    }

    // --- earcut (three.js r160 ShapeUtils.triangulateShape, without holes and hashing) --------------------------------------

    private sealed class Node(int i, double x, double y)
    {
        public readonly int I = i;
        public readonly double X = x, Y = y;
        public Node Prev = null!, Next = null!;
    }

    private static List<(int, int, int)> Earcut(IReadOnlyList<V2> points)
    {
        var count = points.Count;
        if (count > 2 && points[count - 1] == points[0]) count--;
        double sum = 0;
        for (int i = 0, j = count - 1; i < count; j = i++) sum += (points[j].X - points[i].X) * (points[i].Y + points[j].Y);
        Node? last = null;
        void Insert(int i)
        {
            var node = new Node(i, points[i].X, points[i].Y);
            if (last is null) node.Prev = node.Next = node;
            else
            {
                node.Next = last.Next;
                node.Prev = last;
                last.Next.Prev = node;
                last.Next = node;
            }
            last = node;
        }
        if (sum > 0) for (var i = 0; i < count; i++) Insert(i);
        else for (var i = count - 1; i >= 0; i--) Insert(i);
        var result = new List<(int, int, int)>();
        if (last is null) return result;
        if (Same(last, last.Next))
        {
            Remove(last);
            last = last.Next;
        }
        if (last.Next != last.Prev) Clip(last, result, 0);
        return result;
    }

    private static bool Same(Node a, Node b) => a.X == b.X && a.Y == b.Y;

    private static void Remove(Node p)
    {
        p.Next.Prev = p.Prev;
        p.Prev.Next = p.Next;
    }

    private static double Turn(Node p, Node q, Node r) => (q.Y - p.Y) * (r.X - q.X) - (q.X - p.X) * (r.Y - q.Y);

    private static Node Filter(Node start)
    {
        Node p = start, end = start;
        bool again;
        do
        {
            again = false;
            if (Same(p, p.Next) || Turn(p.Prev, p, p.Next) == 0)
            {
                Remove(p);
                p = end = p.Prev;
                if (p == p.Next) break;
                again = true;
            }
            else p = p.Next;
        } while (again || p != end);
        return end;
    }

    private static bool InTriangle(Node a, Node b, Node c, Node p) =>
        (c.X - p.X) * (a.Y - p.Y) >= (a.X - p.X) * (c.Y - p.Y) && (a.X - p.X) * (b.Y - p.Y) >= (b.X - p.X) * (a.Y - p.Y) &&
        (b.X - p.X) * (c.Y - p.Y) >= (c.X - p.X) * (b.Y - p.Y);

    private static bool IsEar(Node ear)
    {
        Node a = ear.Prev, b = ear, c = ear.Next;
        if (Turn(a, b, c) >= 0) return false;
        double x0 = Math.Min(a.X, Math.Min(b.X, c.X)), x1 = Math.Max(a.X, Math.Max(b.X, c.X));
        double y0 = Math.Min(a.Y, Math.Min(b.Y, c.Y)), y1 = Math.Max(a.Y, Math.Max(b.Y, c.Y));
        for (var p = c.Next; p != a; p = p.Next)
            if (p.X >= x0 && p.X <= x1 && p.Y >= y0 && p.Y <= y1 && InTriangle(a, b, c, p) && Turn(p.Prev, p, p.Next) >= 0) return false;
        return true;
    }

    private static void Clip(Node ear, List<(int, int, int)> result, int pass)
    {
        var stop = ear;
        while (ear.Prev != ear.Next)
        {
            Node prev = ear.Prev, next = ear.Next;
            if (IsEar(ear))
            {
                result.Add((prev.I, ear.I, next.I));
                Remove(ear);
                ear = stop = next.Next;
                continue;
            }
            ear = next;
            if (ear != stop) continue;
            if (pass == 0) Clip(Filter(ear), result, 1);
            else if (pass == 1) Clip(Cure(Filter(ear), result), result, 2);
            // splitEarcut, three's last resort, is not needed by these footprints
            break;
        }
    }

    private static int Sign(double v) => v > 0 ? 1 : v < 0 ? -1 : 0;

    private static bool OnSegment(Node p, Node q, Node r) =>
        q.X <= Math.Max(p.X, r.X) && q.X >= Math.Min(p.X, r.X) && q.Y <= Math.Max(p.Y, r.Y) && q.Y >= Math.Min(p.Y, r.Y);

    private static bool Intersects(Node p1, Node q1, Node p2, Node q2)
    {
        int o1 = Sign(Turn(p1, q1, p2)), o2 = Sign(Turn(p1, q1, q2)), o3 = Sign(Turn(p2, q2, p1)), o4 = Sign(Turn(p2, q2, q1));
        return (o1 != o2 && o3 != o4) || (o1 == 0 && OnSegment(p1, p2, q1)) || (o2 == 0 && OnSegment(p1, q2, q1)) ||
            (o3 == 0 && OnSegment(p2, p1, q2)) || (o4 == 0 && OnSegment(p2, q1, q2));
    }

    private static bool LocallyInside(Node a, Node b) =>
        Turn(a.Prev, a, a.Next) < 0
            ? Turn(a, b, a.Next) >= 0 && Turn(a, a.Prev, b) >= 0
            : Turn(a, b, a.Prev) < 0 || Turn(a, a.Next, b) < 0;

    private static Node Cure(Node start, List<(int, int, int)> result)
    {
        var p = start;
        do
        {
            Node a = p.Prev, b = p.Next.Next;
            if (!Same(a, b) && Intersects(a, p, p.Next, b) && LocallyInside(a, b) && LocallyInside(b, a))
            {
                result.Add((a.I, p.I, b.I));
                Remove(p);
                Remove(p.Next);
                p = start = b;
            }
            p = p.Next;
        } while (p != start);
        return Filter(p);
    }
}

using System.Text.Json;

namespace Gde.Baker;

/// <summary>
/// The spots of the province with their kits of boxes, cylinders and cones: platforms, chimneys, masts, monuments and parks
/// (streekplekken.js) and harbours, locks, bridge towers, lighthouses and sea works (waterplekken.js), each without what
/// would stand on a road or in a house (propfilter.js).
/// </summary>
internal sealed partial class DetailParts
{
    /// <summary>A spot of streekplekken.json or waterplekken.json.</summary>
    private sealed record Spot(int Id, string Type, string Sub, double X, double Y, double A, double L, double W, double H, double[][]? Points);

    private static List<Spot> Spots(string game, string name)
    {
        using var file = Json(Path.Combine(game, name));
        static double Optional(JsonElement e, string key) =>
            e.TryGetProperty(key, out var v) && v.ValueKind == JsonValueKind.Number ? v.GetDouble() : 0;
        return file.RootElement.GetProperty("plekken").EnumerateArray()
            .Select(p => new Spot((int)Optional(p, "id"), p.GetProperty("t").GetString()!,
                p.TryGetProperty("sub", out var sub) ? sub.GetString() ?? "" : "", Number(p, "x"), Number(p, "y"),
                Optional(p, "a"), Optional(p, "l"), Optional(p, "w"), Optional(p, "h"),
                p.TryGetProperty("pts", out var pts) && pts.ValueKind == JsonValueKind.Array
                    ? pts.EnumerateArray().Select(q => new[] { q[0].GetDouble(), q[1].GetDouble() }).ToArray() : null))
            .ToList();
    }

    private enum Form { Box, Cylinder, Cone }

    private readonly record struct Kit(Form Form, double X, double Y, double Z, double W, double H, double D, int C, double Turn = 0);

    private static Kit Bx(double x, double y, double z, double w, double h, double d, int c, double turn = 0) => new(Form.Box, x, y, z, w, h, d, c, turn);
    private static Kit Cy(double x, double y, double z, double r, double h, int c) => new(Form.Cylinder, x, y, z, r, h, r, c);
    private static Kit Co(double x, double y, double z, double r, double h, int c) => new(Form.Cone, x, y, z, r, h, r, c);

    private static readonly Shape[] UnitShapes = [Box(1, 1, 1), Cylinder(1, 1, 1, 8), Cylinder(0, 1, 1, 8)];

    private static Func<double> Random(uint seed)
    {
        var s = seed != 0 ? seed : 1u;
        return () =>
        {
            s ^= s << 13;
            s ^= s >> 17;
            s ^= s << 5;
            return s / 4294967296.0;
        };
    }

    // waterplekken.js partsToWorld, and the capture of one kit
    private static Kit ToWorld(Spot p, Kit q)
    {
        double c = Math.Cos(p.A), s = Math.Sin(p.A);
        return q with { X = p.X + q.X * c - q.Z * s, Z = p.Y + q.X * s + q.Z * c, Turn = -p.A + q.Turn };
    }

    private void Stand(in Kit q, double y, byte mode) =>
        Capture(UnitShapes[(int)q.Form], Matrix.Place(q.X, y, q.Z, q.Turn, q.W, q.H, q.D), FromHex(q.C), q.H > 4 ? Near : Small, mode);

    // ---------------------------------------------------------------- land spots

    private const double HedgeHeight = 1.0, HedgeDepth = 0.9;

    private static List<Kit> LandKit(Spot p)
    {
        const int concrete = 0xb9b4a8, dark = 0x4a5560, wood = 0x8c6b45, stone = 0xa8a39c, red = 0xb8362c, white = 0xeeece4, yellow = 0xd8b13a,
            steel = 0x6a7480, blue = 0x2f5f8a, black = 0x24272b;
        var (l, w) = (p.L != 0 ? p.L : 10, p.W != 0 ? p.W : 4);
        var random = Random(unchecked((uint)(p.Id + 29)));
        var o = new List<Kit>();
        var cap = 0;
        switch (p.Type)
        {
            case "perron":
            {
                cap = 40;
                double len = Math.Min(220, Math.Max(20, l)), br = Math.Min(8, Math.Max(2.5, Math.Min(w, 8)));
                o.Add(Bx(0, 0, 0, len, 0.9, br, concrete));
                o.Add(Bx(0, 0.9, br / 2 - 0.35, len, 0.02, 0.7, yellow));
                var step = len > 90 ? 40 : 30;
                for (var x = -len / 2 + 8; x <= len / 2 - 6; x += 24)
                {
                    o.Add(Cy(x, 0.9, -br / 2 + 0.4, 0.07, 4.2, dark));
                    o.Add(Bx(x, 4.4, -br / 2 + 0.4, 1.4, 0.18, 0.5, white));
                }
                if (p.Sub == "overkapt" || len >= 60)
                {
                    var dl = Math.Min(len * 0.5, 40);
                    o.Add(Bx(0, 3.4, -br / 2 + 1.2, dl, 0.25, Math.Min(br - 0.6, 3.4), dark));
                    foreach (var sx in (ReadOnlySpan<int>)[-1, 1]) o.Add(Cy(sx * (dl / 2 - 0.5), 0.9, -br / 2 + 1.2, 0.1, 2.6, dark));
                    o.Add(Bx(0, 1.2, -br / 2 + 0.7, Math.Min(5, dl * 0.4), 0.45, 0.9, wood));
                }
                for (var x = -len / 2 + step; x < len / 2 - 10; x += step) o.Add(Bx(x, 0.9, br / 2 - 1.2, 0.2, 2.2, 1.0, blue));
                o.Add(Bx(len / 2 - 0.4, 0.9, 0, 0.8, 0.5, br, dark));
                break;
            }
            case "schoorsteen":
            {
                cap = 12;
                var h = Math.Min(120, Math.Max(14, p.H != 0 ? p.H : 40));
                var r0 = Math.Max(0.9, h * 0.04);
                var n = (int)Math.Max(3, Math.Min(8, JsMath.Round(h / 8)));
                var colour = p.Sub == "baksteen" ? 0xa5523a : concrete;
                o.Add(Cy(0, 0, 0, r0 * 1.5, 1.2, stone));
                for (var i = 0; i < n; i++) o.Add(Cy(0, 1.2 + i * ((h - 1.2) / n), 0, r0 * (1.2 - 0.4 * i / n), (h - 1.2) / n, colour));
                o.Add(Cy(0, h, 0, r0 * 0.9, 0.5, black));
                if (h >= 50)
                    for (var i = 0; i < 2; i++) o.Add(Cy(0, h - 4 - i * 6, 0, r0 * 0.85, 1.4, red));
                break;
            }
            case "mast":
            {
                cap = 22;
                var h = Math.Min(140, Math.Max(15, p.H != 0 ? p.H : 45));
                var r0 = Math.Max(0.35, h * 0.01);
                var n = (int)Math.Max(3, JsMath.Round(h / 10));
                for (var i = 0; i < n; i++) o.Add(Cy(0, i * (h / n), 0, r0 * (1.5 - (double)i / n), h / n, i % 2 != 0 ? red : white));
                o.Add(Cy(0, h, 0, r0 * 0.3, 4, steel));
                for (var k = 0; k < 3; k++)
                    o.Add(Bx(Math.Cos(k * 2.1) * r0 * 2.6, h * (0.72 + k * 0.08), Math.Sin(k * 2.1) * r0 * 2.6, 0.5, 2.2, 0.5, steel, k * 2.1));
                o.Add(Bx(0, 0, 0, 3.4, 2.2, 3.4, dark));
                o.Add(Bx(0, h * 0.62, 0, r0 * 5, 0.25, r0 * 5, steel));
                o.Add(Cy(r0 * 2.2, h * 0.7, 0, r0 * 0.9, 0.3, white));
                break;
            }
            case "monument":
            {
                cap = 20;
                // a plaque, and a column without a height, is a low stone
                if (p.Sub == "plaquette" || (p.Sub == "zuil" && p.H == 0 && !(p.L > 0)))
                {
                    o.Add(Bx(0, 0, 0, 0.5, 0.12, 0.5, 0x9a8f80));
                    o.Add(Bx(0, 0.12, 0, 0.36, 0.55, 0.16, stone));
                    o.Add(Bx(0, 0.67, 0, 0.42, 0.06, 0.2, concrete));
                    break;
                }
                var h = Math.Min(30, Math.Max(4, p.H != 0 ? p.H : p.Sub == "kruis" ? 4.5 : p.Sub == "obelisk" ? 12 : 5.5));
                o.Add(Bx(0, 0, 0, 8, 0.12, 8, 0x9a8f80));
                foreach (var sx in (ReadOnlySpan<int>)[-1, 1])
                    foreach (var sz in (ReadOnlySpan<int>)[-1, 1])
                        o.Add(Cy(sx * 3.6, 0.12, sz * 3.6, 0.14, 0.9, black));
                if (p.Sub == "kruis")
                {
                    o.Add(Bx(0, 0.12, 0, 1.8, 0.7, 1.8, stone));
                    o.Add(Bx(0, 0.82, 0, 0.45, h, 0.45, stone));
                    o.Add(Bx(0, 0.82 + h * 0.65, 0, 0.45, 0.45, 1.6, stone, Math.PI / 2));
                }
                else if (p.Sub == "obelisk")
                {
                    o.Add(Bx(0, 0.12, 0, 3.2, 1.0, 3.2, stone));
                    o.Add(Bx(0, 1.12, 0, 2.0, h * 0.8, 2.0, concrete));
                    o.Add(Co(0, 1.12 + h * 0.8, 0, 1.4, h * 0.2 + 1.2, concrete));
                }
                else if (p.Sub == "beeld")
                {
                    o.Add(Bx(0, 0.12, 0, 2.6, 2.0, 2.6, stone));
                    o.Add(Cy(0, 2.12, 0, 0.7, 1.9, dark));
                    o.Add(Cy(0, 4.0, 0, 0.42, 0.7, dark));
                    o.Add(Co(0, 4.7, 0, 0.5, 0.6, dark));
                }
                else
                {
                    o.Add(Bx(0, 0.12, 0, 2.8, 0.8, 2.8, stone));
                    o.Add(Bx(0, 0.92, 0, 1.5, h - 0.9, 1.5, concrete));
                    o.Add(Bx(0, h, 0, 2.0, 0.4, 2.0, stone));
                }
                break;
            }
            case "park":
            {
                cap = 80;
                const int leaf = 0x4f7a3c, leaf2 = 0x6b8f43, trunk = 0x6a4a2e, path = 0xc9b98f;
                double len = Math.Min(90, Math.Max(12, l)) * 0.9, br = Math.Min(70, Math.Max(8, w)) * 0.9;
                o.Add(Bx(0, 0, 0, len, 0.04, Math.Min(2.4, br * 0.3), path));
                o.Add(Bx(0, 0, 0, Math.Min(2.4, len * 0.3), 0.04, br * 0.9, path));
                if (len > 24 && br > 16)
                {
                    foreach (var sz in (ReadOnlySpan<int>)[-1, 1]) o.Add(Bx(0, 0, sz * br / 2, len * 0.9, HedgeHeight, HedgeDepth, leaf));
                    o.Add(Bx(len * 0.22, 0, br * 0.18, Math.Min(14, len * 0.25), 0.07, Math.Min(9, br * 0.25), 0x5d8fb0));
                }
                var trees = Math.Min(Math.Floor((cap - 14) / 2.0), Math.Max(4, JsMath.Round(len * br / 200)));
                for (var i = 0; i < trees; i++)
                {
                    double x = (random() - 0.5) * len, z = (random() - 0.5) * br;
                    if (Math.Abs(z) < 2.4 || Math.Abs(x) < 2.4) continue;
                    var h = 6 + random() * 6;
                    var crown = random() < 0.5 ? leaf : leaf2;
                    o.Add(Cy(x, 0, z, 0.18 + h * 0.02, h * 0.4, trunk));
                    o.Add(Co(x, h * 0.3, z, h * 0.32, h * 0.7, crown));
                }
                foreach (var (sx, sz) in (ReadOnlySpan<(double, double)>)[(-0.2, 1), (0.2, -1), (-0.35, -1)])
                {
                    o.Add(Bx(len * sx, 0.3, sz * 2.0, 1.8, 0.45, 0.5, wood));
                    o.Add(Cy(len * sx + 3, 0, sz * 2.4, 0.08, 3.4, dark));
                }
                break;
            }
        }
        return o.Count > cap ? o[..cap] : o;
    }

    // a park's hedge is cut in pieces of 3 m and only the piece on the road goes; trees and the rest go as a whole
    private static List<Kit> DropOnRoad(IEnumerable<Kit> parts, Func<double, double, bool> onRoad)
    {
        var result = new List<Kit>();
        foreach (var q in parts)
        {
            if (q.H < 0.1) { result.Add(q); continue; }
            if (!(q.Form == Form.Box && q.H == HedgeHeight && q.D == HedgeDepth))
            {
                if (!onRoad(q.X, q.Z)) result.Add(q);
                continue;
            }
            double dx = Math.Cos(q.Turn), dy = -Math.Sin(q.Turn);
            var samples = (int)Math.Max(1, Math.Ceiling(q.W / 1.5));
            var touches = false;
            for (var i = 0; i <= samples && !touches; i++)
            {
                var t = ((double)i / samples - 0.5) * q.W;
                touches = onRoad(q.X + dx * t, q.Z + dy * t);
            }
            if (!touches) { result.Add(q); continue; }
            var n = (int)Math.Max(1, JsMath.Round(q.W / 3));
            double seg = q.W / n, e = seg / 2;
            for (var i = 0; i < n; i++)
            {
                var t = (i + 0.5) * seg - q.W / 2;
                double cx = q.X + dx * t, cy = q.Z + dy * t;
                if (onRoad(cx, cy) || onRoad(cx - dx * e, cy - dy * e) || onRoad(cx + dx * e, cy + dy * e)) continue;
                result.Add(q with { X = cx, Z = cy, W = seg });
            }
        }
        return result;
    }

    private static bool OnRealPlatform(DetailMap map, in Kit q)
    {
        if (map.Perrons.ValueKind != JsonValueKind.Array) return false;
        var n = (int)Math.Max(0, Math.Min(40, JsMath.Round(q.W / 4)));
        double dx = Math.Cos(q.Turn), dz = -Math.Sin(q.Turn);
        foreach (var row in map.Perrons.EnumerateArray())
        {
            var line = row.GetProperty("p").EnumerateArray().Select(o => (X: o[0].GetDouble(), Y: o[1].GetDouble(), Half: o[2].GetDouble())).ToArray();
            if (line.Length < 2) continue;
            var half = line.Max(o => o.Half);
            for (var k = -n; k <= n; k++)
            {
                var t = n > 0 ? (double)k / n * (q.W / 2) : 0;
                var best = double.PositiveInfinity;
                for (var i = 0; i + 1 < line.Length; i++)
                    best = Math.Min(best, Math.Sqrt(DetailMap.SegmentDistance2(q.X + dx * t, q.Z + dz * t, new(line[i].X, line[i].Y), new(line[i + 1].X, line[i + 1].Y))));
                if (best < half + 4) return true;
            }
        }
        return false;
    }

    private static bool SlabOverRoad(DetailMap map, in Kit q)
    {
        if (!(q.W >= 8) || q.H >= 2) return false;
        var n = (int)Math.Min(60, Math.Ceiling(q.W / 3));
        double dx = Math.Cos(q.Turn), dz = -Math.Sin(q.Turn);
        for (var k = 0; k <= n; k++)
        {
            var t = ((double)k / n - 0.5) * q.W;
            if (map.OnGroundRoad(q.X + dx * t, q.Z + dz * t)) return true;
        }
        return false;
    }

    private void LandSpot(DetailMap map, Spot p)
    {
        // the city has its own parks
        double cx = (map.Bounds[0] + map.Bounds[2]) / 2, cy = (map.Bounds[1] + map.Bounds[3]) / 2;
        double hx = (map.Bounds[2] - map.Bounds[0]) / 2, hy = (map.Bounds[3] - map.Bounds[1]) / 2;
        if (p.Type == "park" && Math.Max(Math.Abs(p.X - cx) - hx, Math.Abs(p.Y - cy) - hy) < -30) return;
        var parts = LandKit(p).Select(q => ToWorld(p, q)).ToList();
        if (p.Type == "park") parts = DropOnRoad(parts, (x, y) => map.OnCarRoad(x, y, 1.2));
        // a platform of the kit on a real platform: nothing of it stands
        if (p.Type == "perron" && parts.Any(q => q.W >= 8 && q.H < 2 && OnRealPlatform(map, q))) return;
        Count("landSpotPlaces");
        foreach (var q in parts)
        {
            if (p.Type == "perron" && (OnRealPlatform(map, q) || SlabOverRoad(map, q))) continue;
            if (!(q.H < 0.1) && (map.OnGroundRoad(q.X, q.Z) || map.NearRail(q.X, q.Z) || (p.Type != "perron" && map.InBuilding(q.X, q.Z, 0.2)))) continue;
            Stand(q, q.Y + q.H / 2, OnGround);
        }
    }

    // ---------------------------------------------------------------- water spots

    private static List<Kit> WaterKit(Spot p)
    {
        const int concrete = 0xb9b4a8, dark = 0x4a5560, wood = 0x8c6b45, pile = 0x3a2e24, basalt = 0x55575a, red = 0xb8362c, white = 0xeeece4,
            yellow = 0xd8b13a, roof = 0x7a3b2e, grass = 0x6d8a4a, glass = 0x9ec4d8, steel = 0x6a7480, blue = 0x2f5f8a, black = 0x24272b, green = 0x2f6b46;
        double l = p.L != 0 ? p.L : 20, w = p.W != 0 ? p.W : 8;
        var random = Random(unchecked((uint)(p.Id + 17)));
        var o = new List<Kit>();
        var cap = 0;
        switch (p.Type)
        {
            case "sluis":
            {
                cap = 40;
                double len = Math.Min(120, Math.Max(24, l)), br = Math.Min(14, Math.Max(5, p.W != 0 ? p.W : 8));
                foreach (var sd in (ReadOnlySpan<int>)[-1, 1])
                {
                    o.Add(Bx(0, 0.4, sd * (br / 2 + 0.7), len, 1.5, 1.2, concrete));
                    for (var x = -len / 2 + 3; x <= len / 2 - 2; x += 9) o.Add(Cy(x, 1.1, sd * (br / 2 + 0.2), 0.22, 0.5, black));
                }
                // the doors themselves turn (sluizen3d.js); here only the walkway over them
                foreach (var e in (ReadOnlySpan<int>)[-1, 1]) o.Add(Bx(e * len / 2, 3.2, 0, 1.2, 0.2, br + 3, steel));
                o.Add(Bx(-len / 2 - 3, 1.8, br / 2 + 4, 4.5, 3.4, 3.6, white));
                o.Add(Bx(-len / 2 - 3, 3.9, br / 2 + 4, 5.2, 0.8, 4.3, roof));
                break;
            }
            case "sluisdeur":
            {
                cap = 12;
                var br = Math.Min(14, Math.Max(4, p.L != 0 ? p.L : 8));
                foreach (var sd in (ReadOnlySpan<int>)[-1, 1]) o.Add(Bx(0, 0.8, sd * br / 4, 0.4, 3.2, br / 2 + 0.2, dark, sd * 0.28));
                o.Add(Bx(0, 3.1, 0, 1.0, 0.2, br + 2, steel));
                o.Add(Cy(0, 1.8, br / 2 + 1, 0.4, 3.6, concrete));
                o.Add(Cy(0, 1.8, -br / 2 - 1, 0.4, 3.6, concrete));
                break;
            }
            case "brug":
            {
                cap = 14;
                double len = Math.Min(40, Math.Max(8, l)), zz = Math.Max(3, (p.W != 0 ? p.W : 6) / 2 + 1.6);
                if (p.Sub == "lift")
                {
                    foreach (var e in (ReadOnlySpan<int>)[-1, 1])
                        foreach (var sd in (ReadOnlySpan<int>)[-1, 1])
                            o.Add(Bx(e * len / 2, 5.5, sd * zz, 1.6, 12, 1.6, steel));
                    foreach (var sd in (ReadOnlySpan<int>)[-1, 1]) o.Add(Bx(0, 11.6, sd * zz, len + 1.6, 0.9, 1.2, red));
                }
                else if (p.Sub == "swing")
                {
                    o.Add(Cy(0, 0.2, 0, 1.6, 2.4, concrete));
                    o.Add(Bx(0, 2.6, zz + 1, 3.2, 2.6, 3, white));
                    o.Add(Bx(0, 4.3, zz + 1, 3.8, 0.7, 3.6, roof));
                }
                else
                {
                    o.Add(Bx(-len / 2 - 1.5, 2.4, zz + 1.5, 4, 3.6, 3.4, white));
                    o.Add(Bx(-len / 2 - 1.5, 4.5, zz + 1.5, 4.6, 0.8, 4, roof));
                    o.Add(Bx(-len / 2 + 1, 1.1, -zz, 2.6, 2.2, 1.6, concrete));
                }
                break;
            }
            case "vuurtoren":
            {
                cap = 14;
                var h = Math.Min(60, Math.Max(14, p.H != 0 ? p.H : 22));
                var r0 = Math.Max(1.8, h * 0.075);
                o.Add(Cy(0, 0, 0, r0 * 1.45, 2.2, concrete));
                var n = (int)Math.Max(2, JsMath.Round(h / 6));
                for (var i = 0; i < n; i++) o.Add(Cy(0, 2.2 + i * ((h - 2.2) / n), 0, r0 * (1 - 0.3 * i / n), (h - 2.2) / n, i % 2 != 0 ? red : white));
                o.Add(Cy(0, h, 0, r0 * 0.95, 0.5, black));
                o.Add(Cy(0, h + 0.5, 0, r0 * 0.6, r0 * 1.2, glass));
                o.Add(Co(0, h + 0.5 + r0 * 1.2, 0, r0 * 0.9, r0 * 0.9, black));
                break;
            }
            case "haven":
            {
                cap = 60;
                double len = Math.Min(180, Math.Max(30, l)), br = Math.Min(60, Math.Max(14, w));
                o.Add(Bx(0, 0.35, -br / 2, len, 0.7, 1.4, concrete));
                for (var x = -len / 2 + 5; x <= len / 2 - 4; x += 12) o.Add(Cy(x, 0.7, -br / 2 + 0.6, 0.25, 0.6, black));
                o.Add(Bx(-len * 0.25, 3, -br / 2 - 9, Math.Min(40, len * 0.4), 6, 14, blue));
                o.Add(Bx(-len * 0.25, 6.3, -br / 2 - 9, Math.Min(41, len * 0.4 + 1), 0.7, 14.6, dark));
                o.Add(Cy(len * 0.22, 0, -br / 2 - 8, 3.4, 16, concrete));
                o.Add(Co(len * 0.22, 16, -br / 2 - 8, 3.6, 2.2, steel));
                o.Add(Bx(len * 0.05, 5, -br / 2 + 2, 0.8, 10, 0.8, yellow));
                o.Add(Bx(len * 0.05 + 5, 9.8, -br / 2 + 2, 11, 0.7, 1, yellow));
                o.Add(Bx(len * 0.05 + 10, 8, -br / 2 + 2, 0.2, 3.4, 0.2, black));
                int[] hulls = [blue, green, red, dark];
                var ships = (int)Math.Max(1, Math.Min(3, Math.Floor(len / 60)));
                for (var i = 0; i < ships; i++)
                {
                    double x = -len / 2 + (i + 0.5) * len / ships, z = -br / 2 + 4.2, long_ = Math.Min(60, len / ships * 0.8);
                    const double beam = 6;
                    var colour = hulls[(int)Math.Floor(random() * hulls.Length)];
                    o.Add(Bx(x, 0.35, z, long_, 1.5, beam, colour));
                    o.Add(Bx(x - long_ * 0.38, 1.9, z, long_ * 0.14, 1.6, beam * 0.8, white));
                    o.Add(Bx(x + long_ * 0.08, 1.2, z, long_ * 0.45, 0.4, beam * 0.78, dark));
                }
                break;
            }
            case "jachthaven":
            {
                cap = 50;
                double len = Math.Min(120, Math.Max(24, l)), br = Math.Min(50, Math.Max(10, w));
                o.Add(Bx(0, 0.25, -br / 2, len, 0.5, 1.2, wood));
                var jetties = (int)Math.Max(2, Math.Min(10, Math.Floor(len / 6)));
                for (var i = 0; i < jetties; i++)
                {
                    double x = -len / 2 + (i + 0.5) * len / jetties, fl = Math.Min(14, br * 0.7);
                    o.Add(Bx(x, 0.25, -br / 2 + fl / 2, 0.9, 0.25, fl, wood));
                    o.Add(Cy(x, 0.5, -br / 2 + fl, 0.12, 0.8, pile));
                    if (i + 1 < jetties) o.Add(Bx(x + len / jetties / 2, 0.45, -br / 2 + fl * 0.45, 2, 0.8, 5.5, random() < 0.5 ? white : red, 0.04));
                }
                o.Add(Bx(-len / 2 - 3, 1.8, -br / 2 - 3, 4, 3, 3.5, white));
                o.Add(Bx(-len / 2 - 3, 3.6, -br / 2 - 3, 4.6, 0.7, 4.1, roof));
                break;
            }
            case "stuw":
            {
                cap = 12;
                var len = Math.Min(40, Math.Max(6, l));
                o.Add(Bx(0, 0.2, 0, 1.4, 1.0, len, concrete));
                for (var z = -len / 2 + 2; z <= len / 2; z += 4) o.Add(Bx(0, 2.4, z, 0.6, 3.6, 0.6, steel));
                o.Add(Bx(0, 4.4, 0, 0.8, 0.3, len, steel));
                break;
            }
            case "helling":
            {
                cap = 6;
                double len = Math.Min(20, Math.Max(6, l)), br = Math.Max(3, w);
                o.Add(Bx(0, 0.05, 0, len, 0.25, br, concrete));
                o.Add(Cy(-len / 2, 0.6, br / 2 + 0.3, 0.15, 1.2, pile));
                o.Add(Cy(-len / 2, 0.6, -br / 2 - 0.3, 0.15, 1.2, pile));
                break;
            }
            case "strekdam":
                cap = 16;
                Along(p, o, (x, z, _, _) => [Cy(x, 0, z, 0.2, 2.8, pile)], 4, cap);
                break;
            case "pier":
                cap = 20;
                Along(p, o, (x, z, angle, i) => i % 2 != 0
                    ? [Bx(x, 0.3, z, 4.2, 0.35, 2.4, wood, angle)]
                    : [Bx(x, 0.3, z, 4.2, 0.35, 2.4, wood, angle), Cy(x, 0.2, z + 1.2, 0.15, 1, pile)], 4, cap);
                break;
            case "golfbreker":
                cap = 30;
                Along(p, o, (x, z, angle, i) => [Bx(x, 0.5, z, 3.4, 1.7 + (i % 3) * 0.3, 3.6, basalt, angle + (i % 5) * 0.2)], 3.4, cap);
                break;
            case "dijk":
                cap = 30;
                Along(p, o, (x, z, angle, _) => [Bx(x, 0.6, z, 8, 1.2, 9, grass, angle)], 8, cap);
                break;
        }
        return o.Count > cap ? o[..cap] : o;
    }

    // an element every step metres along the line of the spot, in its local frame
    private static void Along(Spot p, List<Kit> o, Func<double, double, double, int, Kit[]> make, double step, int cap)
    {
        double[][] line = p.Points ?? [[-(p.L != 0 ? p.L : 20) / 2, 0], [(p.L != 0 ? p.L : 20) / 2, 0]];
        var (px, py, a) = p.Points is null ? (0.0, 0.0, 0.0) : (p.X, p.Y, p.A);
        double c = Math.Cos(a), s = Math.Sin(a);
        (double X, double Z) Local(double[] q) => ((q[0] - px) * c + (q[1] - py) * s, -(q[0] - px) * s + (q[1] - py) * c);
        double next = 0, done = 0;
        for (var i = 0; i + 1 < line.Length && o.Count < cap; i++)
        {
            var (from, to) = (Local(line[i]), Local(line[i + 1]));
            double dx = to.X - from.X, dz = to.Z - from.Z, length = JsMath.Hypot(dx, dz);
            if (length < 1e-3) continue;
            var angle = -Math.Atan2(dz, dx);
            while (next <= done + length && o.Count < cap)
            {
                var k = (next - done) / length;
                o.AddRange(make(from.X + dx * k, from.Z + dz * k, angle, o.Count));
                next += step;
            }
            done += length;
        }
    }

    private void WaterSpot(DetailMap map, Spot p)
    {
        Count("waterSpotPlaces");
        var reach = p.Type switch { "haven" => 60.0, "jachthaven" => 80, "pier" => 100, _ => 0 };
        var dry = p.Type is not ("brug" or "sluis" or "sluisdeur" or "stuw" or "dijk" or "helling");
        foreach (var local in WaterKit(p))
        {
            var q = ToWorld(p, local);
            if (dry && (map.OnGroundRoad(q.X, q.Z) || map.InBuilding(q.X, q.Z, 0.2))) continue;
            if (reach != 0 && map.WaterDistance(q.X, q.Z, reach + 2) > reach) continue;
            Stand(q, SeaLevel + q.Y + q.H / 2, AtHeight);
        }
    }
}

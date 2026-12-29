using System.Numerics;
using Gde.World;

namespace Gde.Baker;

internal sealed partial class TileBaker
{
    private static readonly int[] RoofPatches = [0x4e4f53, 0x7a7a7d, 0x5f5b56, 0x6a6c6e];

    /// <summary>A flat roof with its parapet and what stands on it (addFlatRoofDetail).</summary>
    private void FlatRoof(House h, uint cap)
    {
        FlatCap(h, cap);
        var brick = IsBrick(h.Profile.Wall);
        var metal = !brick && h.R(40) < 0.4f;
        var cope = metal ? h.R(41) < 0.5f ? 0xa9adb1 : 0x4a4d50 : brick ? Shade(CopingStone, 0.94f + h.R(41) * 0.1f) : Shade(h.Profile.Wall, 0.8f);
        var high = h.Depth + (metal ? 0.16f + h.R(42) * 0.08f : 0.24f + h.R(42) * 0.14f);
        var inner = metal ? -0.07f : -0.1f - h.R(43) * 0.06f;
        foreach (var e in h.Open)
        {
            // the parapet as seen from the street; its underside and its inner face only matter close by
            WallBox(h.Near, h, e, -0.1f, e.Length + 0.1f, h.Depth - 0.18f, high, inner, 0.08f, Paint3(cope), Faces.Front | Faces.Top);
            WallBox(h.Detail, h, e, -0.1f, e.Length + 0.1f, h.Depth - 0.18f, high, inner, 0.08f, Paint3(cope), Faces.Bottom);
            WallBox(h.Detail, h, e, -0.1f, e.Length + 0.1f, h.Depth, high, inner, 0.08f, Paint3(cope), Faces.Back);
        }
        RoofClutter(h, cope);
    }

    private void RoofClutter(House h, int cope)
    {
        var area = h.Area;
        if (area < 8 || h.Edges.Count == 0) return;
        var long_ = h.Edges.MaxBy(e => e.Length)!;
        var t = long_.T;
        var across = new Vector2(-t.Y, t.X);
        var (min, max) = Bounds(h.Ring);
        var centre = (min + max) / 2;
        float a0 = float.MaxValue, a1 = float.MinValue, c0 = float.MaxValue, c1 = float.MinValue;
        foreach (var p in h.Ring)
        {
            float a = Vector2.Dot(p - centre, t), c = Vector2.Dot(p - centre, across);
            (a0, a1, c0, c1) = (MathF.Min(a0, a), MathF.Max(a1, a), MathF.Min(c0, c), MathF.Max(c1, c));
        }
        Vector2 World(float a, float c) => centre + t * a + across * c;
        var yaw = MathF.Atan2(t.Y, t.X);
        var floors = h.Floors;
        var big = floors >= 3 || area > 90;
        var huge = area > 1500;
        var scale = huge ? MathF.Min(2.4f, 1 + MathF.Sqrt(area / 4000)) : 1;
        var deck = h.Depth - 0.05f;

        bool ClearAt(Vector2 p, float margin) => Contains(h.Ring, p) && h.Edges.TrueForAll(e => DistanceTo(e, p) >= margin);
        bool Fits(float a, float c, float ha, float hc, float margin)
        {
            for (var sa = -1; sa <= 1; sa++)
            for (var sc = -1; sc <= 1; sc++)
                if (!ClearAt(World(a + sa * ha, c + sc * hc), margin)) return false;
            return true;
        }
        var placed = new List<(float A0, float A1, float C0, float C1)>();
        var patches = new List<(float A0, float A1, float C0, float C1)>();
        bool Free(List<(float A0, float A1, float C0, float C1)> list, float a, float c, float ha, float hc, float pad) =>
            list.TrueForAll(q => a + ha + pad <= q.A0 || a - ha - pad >= q.A1 || c + hc + pad <= q.C0 || c - hc - pad >= q.C1);
        var dice = 200;
        (float A, float C)? Spot(float ha, float hc, float margin, float pad = 0.45f, List<(float, float, float, float)>? list = null, int tries = 10)
        {
            list ??= placed;
            float spanA = a1 - a0 - 2 * (ha + margin), spanC = c1 - c0 - 2 * (hc + margin);
            if (spanA < 0 || spanC < 0) return null;
            for (var i = 0; i < tries; i++)
            {
                var a = a0 + ha + margin + h.R(dice++) * spanA;
                var c = c0 + hc + margin + h.R(dice++) * spanC;
                if (!Free(list, a, c, ha, hc, pad) || !Fits(a, c, ha, hc, margin)) continue;
                list.Add((a - ha, a + ha, c - hc, c + hc));
                return (a, c);
            }
            return null;
        }
        // a box on the roof: a along the long side, c across, its length along a, its width along c
        void Box(BakedMesh mesh, float a, float c, float y0, float sa, float sy, float sc, int colour) =>
            Geometry.Box(mesh, World(a, c), h.Ground + y0, h.Ground + y0 + sy, sa / 2, sc / 2, yaw, Paint3(colour));
        void Sheet(float a, float c, float ha, float hc, float y, int colour) =>
            Geometry.Quad(h.Detail, h.P(World(a - ha, c - hc), y), h.P(World(a + ha, c - hc), y), h.P(World(a + ha, c + hc), y), h.P(World(a - ha, c + hc), y), Vector3.UnitY, Paint3(colour));

        // the darker band where the membrane runs up against the parapet
        var band = h.R(50) < 0.5f ? 0x55565a : 0x505154;
        foreach (var e in h.Edges) WallBox(h.Detail, h, e, 0, e.Length, deck, h.Depth + 0.03f, -0.5f, -0.02f, Paint3(band), Faces.Top);

        var extra = huge ? (int)(area / 1500) : 0;
        var patchCount = Math.Min(huge ? 40 : 4, Math.Min(4 + extra, (int)(area / 45) + (h.R(51) < 0.55f ? 1 : 0) + extra));
        for (var i = 0; i < patchCount; i++)
        {
            float ha = (0.6f + h.R(52 + i) * 1.4f) * scale * (huge ? 2 : 1), hc = (0.5f + h.R(56 + i)) * scale * (huge ? 2 : 1);
            if (Spot(ha, hc, 0.6f, 0.2f, patches, 4) is var (a, c)) Sheet(a, c, ha, hc, h.Depth + 0.045f + 0.015f * (i % 8), RoofPatches[(int)(h.R(60 + i) * 4)]);
        }

        var rail = floors >= 5 && h.R(61) < 0.45f;
        var margin = rail ? 1.15f : 0.4f;
        if (rail)
            foreach (var e in h.Open)
            {
                if (e.Length < 3.5f) continue;
                float s0 = 0.9f, s1 = e.Length - 0.9f;
                if (!Contains(h.Ring, e.At((s0 + s1) / 2, -0.9f)) || !Contains(h.Ring, e.At(s0, -0.9f)) || !Contains(h.Ring, e.At(s1, -0.9f))) continue;
                var colour = Paint3(0xb4b8bb);
                WallBox(h.Detail, h, e, s0, s1, h.Depth + 1, h.Depth + 1.05f, -0.93f, -0.88f, colour, Faces.Front | Faces.Top | Faces.Bottom);
                WallBox(h.Detail, h, e, s0, s1, h.Depth + 0.5f, h.Depth + 0.54f, -0.92f, -0.89f, colour, Faces.Front | Faces.Top);
                var posts = Math.Max(1, (int)MathF.Round((s1 - s0) / 2.4f));
                for (var i = 0; i <= posts; i++)
                {
                    var s = s0 + (s1 - s0) * i / posts;
                    WallBox(h.Detail, h, e, s - 0.03f, s + 0.03f, deck, h.Depth + 1.05f, -0.94f, -0.88f, colour, Faces.Front | Faces.Sides);
                }
            }

        // the stair or lift house on taller blocks
        if (floors >= 4 && area > 90 && h.R(62) < 0.8f)
        {
            float ha = 1.2f + h.R(63) * 0.6f, hc = 1.1f + h.R(64) * 0.5f, high = 2.3f + h.R(65) * 0.4f;
            if (Spot(ha, hc, margin + 0.3f, 0.8f) is var (a, c))
            {
                Box(h.Near, a, c, deck, ha * 2, high + 0.05f, hc * 2, Shade(h.Profile.Wall, 0.92f));
                Box(h.Near, a, c, h.Depth + high - 0.04f, ha * 2 + 0.16f, 0.18f, hc * 2 + 0.16f, cope);
                Box(h.Detail, a - ha * 0.35f, c - hc - 0.01f, deck, 0.9f, 2.1f, 0.1f, 0x3b3f44);
                placed.Add((a - ha - 0.6f, a + ha + 0.6f, c - hc - 1.4f, c + hc + 0.6f));
            }
        }
        if (area > 18 && h.R(66) < 0.75f && Spot(0.55f, 0.55f, margin) is var (va, vc))
        {
            Box(h.Detail, va, vc, deck, 0.95f, 0.42f, 0.95f, 0x8c8f93);
            Box(h.Detail, va, vc, h.Depth + 0.34f, 1.1f, 0.08f, 1.1f, h.R(67) < 0.5f ? 0xb3b6ba : 0x6f7377);
        }

        // rows of solar panels on ballast frames
        if (area > 30 && h.R(68) < (h.Archetype is Archetype.House or Archetype.Apartments ? 0.45f : 0.3f))
        {
            var tilt = (h.R(69) < 0.5f ? 1 : -1) * (0.22f + h.R(70) * 0.12f);
            var pitch = 1.8f + h.R(71) * 0.4f;
            var runs = new List<(float C, float A, int Count)>();
            var rows = 0;
            for (var c = c0 + margin + 0.6f; c <= c1 - margin - 0.6f && rows < 8; c += pitch)
            {
                var (start, count, before) = (0f, 0, runs.Count);
                for (var a = a0 + margin + 0.5f; a <= a1 - margin - 0.5f; a += 1)
                {
                    if (Fits(a, c, 0.5f, 0.55f, margin) && Free(placed, a, c, 0.5f, 0.55f, 0.3f))
                    {
                        if (count++ == 0) start = a;
                        continue;
                    }
                    if (count >= 2) runs.Add((c, start, count));
                    count = 0;
                }
                if (count >= 2) runs.Add((c, start, count));
                if (runs.Count > before) rows++;
            }
            foreach (var (c, start, count) in runs.Take(14))
            {
                float length = count - 0.06f, middle = start - 0.5f + count * 0.5f;
                var (sin, cos) = MathF.SinCos(MathF.Abs(tilt));
                var high = c + MathF.Sign(tilt) * 0.5f * cos;
                var low = c - MathF.Sign(tilt) * 0.5f * cos;
                Geometry.Slope(h.Near, h.P(World(middle - length / 2, low), h.Depth + 0.4f - 0.5f * sin), h.P(World(middle + length / 2, low), h.Depth + 0.4f - 0.5f * sin),
                    h.P(World(middle + length / 2, high), h.Depth + 0.4f + 0.5f * sin), Paint3(0x1d2940));
                Geometry.Slope(h.Near, h.P(World(middle - length / 2, low), h.Depth + 0.4f - 0.5f * sin), h.P(World(middle + length / 2, high), h.Depth + 0.4f + 0.5f * sin),
                    h.P(World(middle - length / 2, high), h.Depth + 0.4f + 0.5f * sin), Paint3(0x1d2940));
                Box(h.Detail, middle, c + MathF.Sign(tilt) * 0.38f, deck, length - 0.04f, 0.33f, 0.06f, 0x9a9ea2);
                Box(h.Detail, middle, c - MathF.Sign(tilt) * 0.38f, deck, length - 0.04f, 0.55f, 0.06f, 0x9a9ea2);
                placed.Add((middle - length / 2, middle + length / 2, c - 0.55f, c + 0.55f));
            }
        }

        // air handling units with their ducts
        var units = big ? Math.Min(huge ? 40 : 4, Math.Min(huge ? 4 + (int)(area / 800) : 4, 1 + (int)(area / 160) + (h.R(72) < 0.4f ? 1 : 0)))
            : area > 25 && h.R(73) < 0.3f ? 1 : 0;
        for (var i = 0; i < units; i++)
        {
            float ha = (0.55f + h.R(74 + i) * 0.35f) * scale, hc = (0.4f + h.R(78 + i) * 0.2f) * scale, high = (0.75f + h.R(82 + i) * 0.4f) * scale;
            if (Spot(ha, hc, margin) is not var (a, c)) continue;
            Box(h.Detail, a, c, deck, ha * 2, high + 0.05f, hc * 2, i % 2 == 1 ? 0xd2d4d4 : 0xbfc3c5);
            Box(h.Detail, a, c, h.Depth + high - 0.02f, ha * 1.4f, 0.06f, hc * 1.4f, 0x3a3c3e);
            var duct = 1.5f + h.R(86 + i) * 3;
            var way = h.R(90 + i) < 0.5f ? -1 : 1;
            var da = a + way * (ha + duct / 2);
            if (!Fits(da, c, duct / 2, 0.2f, margin) || !Free(placed, da, c, duct / 2, 0.2f, 0.15f)) continue;
            Box(h.Detail, da, c, deck, duct, 0.42f, 0.34f, 0xa6aaae);
            Box(h.Detail, da + way * (duct / 2 - 0.15f), c, deck, 0.42f, 0.95f, 0.42f, 0xa6aaae);
            placed.Add((da - duct / 2, da + duct / 2, c - 0.2f, c + 0.2f));
        }

        // roof lights in a row
        if (area > 30 && h.R(94) < 0.55f)
        {
            var count = Math.Min(huge ? 40 : 8, Math.Min(8 + (huge ? (int)(area / 1000) : 0), (int)(area / 45)));
            (float A, float C)? previous = null;
            for (var i = 0; i < count; i++)
            {
                (float A, float C)? s = null;
                if (previous is var (pa, pc) && Fits(pa + 2.3f, pc, 0.5f, 0.5f, margin) && Free(placed, pa + 2.3f, pc, 0.5f, 0.5f, 0.4f))
                {
                    s = (pa + 2.3f, pc);
                    placed.Add((pa + 1.8f, pa + 2.8f, pc - 0.5f, pc + 0.5f));
                }
                s ??= Spot(0.5f, 0.5f, margin, 0.5f, placed, 6);
                if (s is not var (a, c)) break;
                previous = s;
                Box(h.Detail, a, c, deck, 1, 0.33f, 1, 0xd6d6d1);
                Box(h.Detail, a, c, h.Depth + 0.28f, 0.66f, 0.2f, 0.66f, 0xc4ccd0);
            }
        }

        var vents = Math.Min(big ? 3 : 4, 1 + (int)(area / 40));
        for (var i = 0; i < vents; i++)
        {
            if (Spot(0.1f, 0.1f, margin, 0.3f, placed, 4) is not var (a, c)) continue;
            float high = 0.4f + h.R(96 + i) * 0.5f, radius = h.R(97 + i) < 0.7f ? 0.06f : 0.1f;
            Box(h.Detail, a, c, deck, radius * 2, high + 0.05f, radius * 2, 0x3c3e41);
            Box(h.Detail, a, c, h.Depth + high + 0.035f, radius * 3.2f, 0.05f, radius * 3.2f, 0x55585b);
        }
        // a satellite dish
        if (h.R(101) < (h.Archetype == Archetype.Apartments ? 0.45f : 0.12f) && Spot(0.35f, 0.35f, margin, 0.3f, placed, 5) is var (da2, dc2))
        {
            Box(h.Detail, da2, dc2, deck, 0.06f, 0.95f, 0.06f, 0x7a7d80);
            Box(h.Detail, da2, dc2, h.Depth + 0.7f, 0.7f, 0.55f, 0.08f, 0xe6e6e1);
        }
        for (var i = 0; i < (area > 40 ? 2 : 1); i++)
            if (Spot(0.15f, 0.15f, rail ? margin + 0.1f : 0.55f, 0.3f, placed, 4) is var (a, c)) Box(h.Detail, a, c, deck, 0.3f, 0.23f, 0.3f, 0x2f3033);

        if (!huge) return;
        // skylights and seams, so a hall is not one blank plate from above
        for (var i = 0; i < Math.Min(48, (int)(area / 700)); i++)
        {
            if (Spot(1.6f * scale, 0.7f * scale, margin, 1.2f, placed, 8) is not var (a, c)) continue;
            Box(h.Near, a, c, deck, 3.2f * scale, 0.34f, 1.4f * scale, 0x8d979d);
            Box(h.Near, a, c, h.Depth + 0.3f, 3 * scale, 0.06f, 1.2f * scale, 0xb7c3ca);
        }
        var seams = 0;
        for (var c = c0 + margin + 1; c <= c1 - margin - 1 && seams < 500; c += 7)
            for (var a = a0 + margin + 1; a + 14 <= a1 - margin - 1 && seams < 500; a += 15.5f)
            {
                if (!Fits(a + 7, c, 7, 0.05f, margin) || !Free(placed, a + 7, c, 7, 0.05f, 0.1f)) continue;
                Sheet(a + 7, c, 7, 0.05f, h.Depth + 0.04f, 0x6a6e73);
                seams++;
            }
    }
}

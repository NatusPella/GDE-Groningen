using System.Numerics;

namespace Gde.Baker;

/// <summary>A rectangle of a footprint with its own roof: A along its ridge, C across, in the plan frame.</summary>
internal sealed class Wing
{
    public float A0, A1, C0, C1;
    public bool AlongU, EndStart, EndFinish, AbutStart, AbutFinish;
}

/// <summary>
/// Pitched roofs on footprints that are not one rectangle (game/js/roofwings.js): an L, a T or a U is cut into rectangles on
/// the grid of its own vertex coordinates, the largest is the main wing and the others run into it. What no wing covers stays
/// flat. In the plan frame u runs along the main wall direction and v across it.
/// </summary>
internal sealed class RoofPlan
{
    private const float Snap = 0.3f, EdgeTolerance = 0.15f, MinShort = 3.5f, MinArea = 15;
    private const int MaxLines = 12, MaxWings = 4;

    public Vector2 U { get; private init; }
    public List<Wing> Wings { get; } = [];
    public float Cover { get; private set; }
    public float MainShort { get; private set; }

    public bool Carries => Cover >= 0.6f;

    public Vector3 ToWorld(float u, float v, float y) => new(u * U.X - v * U.Y, y, u * U.Y + v * U.X);

    private struct Rect
    {
        public float U0, U1, V0, V1, Area;
        public bool Snug;
    }

    private static float SegmentSquared(Vector2 p, Vector2 a, Vector2 b)
    {
        var d = b - a;
        var l = d.LengthSquared();
        var t = l > 0 ? Math.Clamp(Vector2.Dot(p - a, d) / l, 0, 1) : 0;
        return Vector2.DistanceSquared(p, a + d * t);
    }

    private static bool Inside(Vector2 p, List<Vector2> ring)
    {
        var inside = false;
        for (int i = 0, j = ring.Count - 1; i < ring.Count; j = i++)
        {
            Vector2 a = ring[i], b = ring[j];
            if (a.Y > p.Y != b.Y > p.Y && p.X < (b.X - a.X) * (p.Y - a.Y) / (b.Y - a.Y) + a.X) inside = !inside;
        }
        return inside;
    }

    private static float Nearest(Vector2 p, List<Vector2> ring)
    {
        var best = float.MaxValue;
        for (int i = 0, j = ring.Count - 1; i < ring.Count; j = i++) best = MathF.Min(best, SegmentSquared(p, ring[j], ring[i]));
        return best;
    }

    private static float Outside(Vector2 p, List<Vector2> ring) => Inside(p, ring) ? 0 : MathF.Sqrt(Nearest(p, ring));

    private static List<float> Cluster(IEnumerable<float> values)
    {
        var sorted = values.Order().ToList();
        var result = new List<float>();
        float sum = sorted[0], last = sorted[0];
        var n = 1;
        for (var i = 1; i < sorted.Count; i++)
        {
            if (sorted[i] - last <= Snap) (sum, n) = (sum + sorted[i], n + 1);
            else
            {
                result.Add(sum / n);
                (sum, n) = (sorted[i], 1);
            }
            last = sorted[i];
        }
        result.Add(sum / n);
        return result;
    }

    /// <summary>Null when no pitched roof fits: too intricate, no wing that carries a roof, or the main span too wide.</summary>
    public static RoofPlan? For(List<Vector2> ring, double? ridgeDegrees, float maxSpan = 16)
    {
        if (ring.Count < 4 || MathF.Abs(Gde.World.Polygons.Area(ring)) < MinArea) return null;
        float sx = 0, sy = 0;
        for (int i = 0, j = ring.Count - 1; i < ring.Count; j = i++)
        {
            var d = ring[i] - ring[j];
            var (sin, cos) = MathF.SinCos(4 * MathF.Atan2(d.Y, d.X));
            sx += d.Length() * cos;
            sy += d.Length() * sin;
        }
        var angle = MathF.Atan2(sy, sx) / 4;
        var axis = new Vector2(MathF.Cos(angle), MathF.Sin(angle));
        var poly = ring.Select(p => new Vector2(p.X * axis.X + p.Y * axis.Y, -p.X * axis.Y + p.Y * axis.X)).ToList();
        for (var changed = true; changed && poly.Count > 4;)
        {
            changed = false;
            for (var i = 0; i < poly.Count && poly.Count > 4; i++)
                if (SegmentSquared(poly[i], poly[(i + poly.Count - 1) % poly.Count], poly[(i + 1) % poly.Count]) < 0.01f)
                {
                    poly.RemoveAt(i--);
                    changed = true;
                }
        }
        var us = Cluster(poly.Select(p => p.X));
        var vs = Cluster(poly.Select(p => p.Y));
        if (us.Count > MaxLines || vs.Count > MaxLines || us.Count < 2 || vs.Count < 2) return null;

        // 2 inside, 1 on the outline, 0 outside
        var corner = new byte[us.Count, vs.Count];
        for (var i = 0; i < us.Count; i++)
        for (var j = 0; j < vs.Count; j++)
        {
            var p = new Vector2(us[i], vs[j]);
            corner[i, j] = (byte)(Inside(p, poly) ? 2 : Nearest(p, poly) <= EdgeTolerance * EdgeTolerance ? 1 : 0);
        }
        int cu = us.Count - 1, cv = vs.Count - 1;
        var free = new bool[cu, cv];
        for (var i = 0; i < cu; i++)
        for (var j = 0; j < cv; j++)
            free[i, j] = corner[i, j] > 0 && corner[i + 1, j] > 0 && corner[i, j + 1] > 0 && corner[i + 1, j + 1] > 0
                && Inside(new((us[i] + us[i + 1]) / 2, (vs[j] + vs[j + 1]) / 2), poly);

        var rects = new List<Rect>();
        for (var k = 0; k < MaxWings; k++)
        {
            float area = 0;
            (int I0, int I1, int J0, int J1)? best = null;
            for (var i0 = 0; i0 < cu; i0++)
            for (var j0 = 0; j0 < cv; j0++)
            {
                if (!free[i0, j0]) continue;
                var jMax = cv;
                for (var i1 = i0; i1 < cu && free[i1, j0]; i1++)
                {
                    var j1 = j0;
                    while (j1 + 1 < jMax && free[i1, j1 + 1]) j1++;
                    jMax = j1 + 1;
                    float w = us[i1 + 1] - us[i0], h = vs[jMax] - vs[j0];
                    if (MathF.Min(w, h) >= (k > 0 ? MinShort : 3) && w * h >= MinArea && w * h > area) (area, best) = (w * h, (i0, i1, j0, jMax - 1));
                }
            }
            if (best is not var (a0, a1, b0, b1)) break;
            for (var i = a0; i <= a1; i++)
            for (var j = b0; j <= b1; j++) free[i, j] = false;
            rects.Add(new Rect
            {
                U0 = us[a0], U1 = us[a1 + 1], V0 = vs[b0], V1 = vs[b1 + 1], Area = area,
                Snug = corner[a0, b0] == 2 && corner[a1 + 1, b0] == 2 && corner[a0, b1 + 1] == 2 && corner[a1 + 1, b1 + 1] == 2,
            });
        }
        if (rects.Count == 0) return null;
        // a side that sticks out of the outline goes back onto it
        var span = System.Runtime.InteropServices.CollectionsMarshal.AsSpan(rects);
        foreach (ref var r in span)
        {
            for (var pass = 0; pass < 2 && !r.Snug; pass++)
            {
                float um = (r.U0 + r.U1) / 2, vm = (r.V0 + r.V1) / 2;
                float Out(Vector2 a, Vector2 b, Vector2 c) => MathF.Max(Outside(a, poly), MathF.Max(Outside(b, poly), Outside(c, poly)));
                r.U0 += Out(new(r.U0, r.V0), new(r.U0, vm), new(r.U0, r.V1));
                r.U1 -= Out(new(r.U1, r.V0), new(r.U1, vm), new(r.U1, r.V1));
                r.V0 += Out(new(r.U0, r.V0), new(um, r.V0), new(r.U1, r.V0));
                r.V1 -= Out(new(r.U0, r.V1), new(um, r.V1), new(r.U1, r.V1));
            }
            r.Area = (r.U1 - r.U0) * (r.V1 - r.V0);
        }

        var m = rects[0];
        float mw = m.U1 - m.U0, mh = m.V1 - m.V0;
        var mainU = mw >= mh;
        if (ridgeDegrees is { } ridge)
        {
            var d = angle - (float)(ridge * Math.PI / 180);
            var wantU = MathF.Abs(MathF.Cos(d)) >= MathF.Abs(MathF.Sin(d));
            if ((wantU ? mh : mw) <= maxSpan) mainU = wantU;
        }
        if ((mainU ? mh : mw) > maxSpan) return null;

        static Wing Make(Rect r, bool alongU, bool start, bool end) => alongU
            ? new() { A0 = r.U0, A1 = r.U1, C0 = r.V0, C1 = r.V1, AlongU = true, EndStart = start, EndFinish = end }
            : new() { A0 = r.V0, A1 = r.V1, C0 = r.U0, C1 = r.U1, AlongU = false, EndStart = start, EndFinish = end };

        var plan = new RoofPlan { U = axis };
        plan.Wings.Add(Make(m, mainU, true, true));
        static bool Near(float a, float b) => MathF.Abs(a - b) < 0.15f;
        static bool Overlap(float a0, float a1, float b0, float b1) => MathF.Min(a1, b1) - MathF.Max(a0, b0) > 0.5f;
        static bool Within(float a0, float a1, float b0, float b1) => a0 >= b0 - 0.05f && a1 <= b1 + 0.05f;
        var covered = m.Area;
        foreach (var rect in rects.Skip(1))
        {
            var r = rect;
            float rw = r.U1 - r.U0, rh = r.V1 - r.V0;
            var touchV = (Near(r.V0, m.V1) || Near(r.V1, m.V0)) && Overlap(r.U0, r.U1, m.U0, m.U1);
            var touchU = (Near(r.U0, m.U1) || Near(r.U1, m.U0)) && Overlap(r.V0, r.V1, m.V0, m.V1);
            Wing w;
            if (touchV && mainU && Within(r.U0, r.U1, m.U0, m.U1))
            {
                if (rw > maxSpan || rw > rh * 2.2f) continue;
                var high = Near(r.V0, m.V1);
                var middle = (m.V0 + m.V1) / 2;
                if (high) r.V0 = middle; else r.V1 = middle;
                w = Make(r, false, !high, high);
            }
            else if (touchU && !mainU && Within(r.V0, r.V1, m.V0, m.V1))
            {
                if (rh > maxSpan || rh > rw * 2.2f) continue;
                var high = Near(r.U0, m.U1);
                var middle = (m.U0 + m.U1) / 2;
                if (high) r.U0 = middle; else r.U1 = middle;
                w = Make(r, true, !high, high);
            }
            else if (touchU && mainU || touchV && !mainU)
            {
                var across = mainU ? rh : rw;
                if (across > maxSpan) continue;
                var wider = across > (mainU ? mh : mw) + 0.05f || !(mainU ? Within(r.V0, r.V1, m.V0, m.V1) : Within(r.U0, r.U1, m.U0, m.U1));
                var atStart = mainU ? Near(r.U1, m.U0) : Near(r.V1, m.V0);
                w = Make(r, mainU, atStart || wider, !atStart || wider);
                if (!wider) { if (atStart) w.A1 = plan.Wings[0].A0; else w.A0 = plan.Wings[0].A1; }
                if (atStart) { w.AbutFinish = true; plan.Wings[0].AbutStart = true; }
                else { w.AbutStart = true; plan.Wings[0].AbutFinish = true; }
            }
            else
            {
                var alongU = rw >= rh;
                if ((alongU ? rh : rw) > maxSpan) continue;
                w = Make(r, alongU, true, true);
            }
            plan.Wings.Add(w);
            covered += r.Area;
        }
        foreach (var p in plan.Wings)
        foreach (var q in plan.Wings)
        {
            if (p == q || p.AlongU != q.AlongU || MathF.Abs(p.A1 - q.A0) > 0.35f || MathF.Min(p.C1, q.C1) - MathF.Max(p.C0, q.C0) <= 0) continue;
            p.AbutFinish = true;
            q.AbutStart = true;
        }
        plan.Cover = MathF.Min(1, covered / MathF.Abs(Gde.World.Polygons.Area(poly)));
        plan.MainShort = mainU ? mh : mw;
        return plan;
    }
}

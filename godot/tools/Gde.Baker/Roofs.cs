using System.Numerics;
using Gde.World;

namespace Gde.Baker;

internal sealed partial class TileBaker
{
    /// <summary>The frame of one pitched roof: A along the ridge, C across, in world tile coordinates.</summary>
    private sealed class Frame
    {
        public required Vector2 A, C;
        public float A0, A1, C0, C1;
        public float Middle => (C0 + C1) / 2;
        public float Half => (C1 - C0) / 2;
        public float Length => A1 - A0;
        public Vector2 At(float a, float c) => A * a + C * c;
    }

    private sealed record Chimney(float Along, int Side);

    /// <summary>What was drawn on top of a building, for the small parts that go with it.</summary>
    private sealed record Roofing(Frame? Frame, float Height, bool Hip, Chimney? Chimney, bool[] Stepped);

    private sealed record Dormer(int Side, float Along, float Width, int Wall);

    private static Vector3 Flat3(Vector2 d, float y = 0) => new(d.X, y, d.Y);

    private Vector3 P(House h, Frame r, float a, float c, float y) => h.P(r.At(a, c), y);

    // the smallest rectangle over the edge directions, when the footprint fills most of it
    private static Frame? Rectangular(House h)
    {
        Frame? best = null;
        var bestArea = float.MaxValue;
        foreach (var e in h.Edges)
        {
            var u = e.T;
            var v = new Vector2(-u.Y, u.X);
            float u0 = float.MaxValue, u1 = float.MinValue, v0 = float.MaxValue, v1 = float.MinValue;
            foreach (var p in h.Ring)
            {
                float a = Vector2.Dot(p, u), c = Vector2.Dot(p, v);
                (u0, u1, v0, v1) = (MathF.Min(u0, a), MathF.Max(u1, a), MathF.Min(v0, c), MathF.Max(v1, c));
            }
            var area = (u1 - u0) * (v1 - v0);
            if (area < bestArea) (best, bestArea) = (new Frame { A = u, C = v, A0 = u0, A1 = u1, C0 = v0, C1 = v1 }, area);
        }
        return best is null || h.Area / bestArea < 0.85f ? null : best;
    }

    // the ridge along the long side, or along the measured ridge direction when the span across it can be carried
    private static Frame Ridged(Frame f, double? degrees)
    {
        var alongA = f.A1 - f.A0 >= f.C1 - f.C0;
        if (degrees is { } deg)
        {
            var d = MathF.Atan2(f.A.Y, f.A.X) - (float)(deg * Math.PI / 180);
            var want = MathF.Abs(MathF.Cos(d)) >= MathF.Abs(MathF.Sin(d));
            if ((want ? f.C1 - f.C0 : f.A1 - f.A0) <= 16) alongA = want;
        }
        return alongA ? f : new Frame { A = f.C, C = f.A, A0 = f.C0, A1 = f.C1, C0 = f.A0, C1 = f.A1 };
    }

    private static bool SideOpen(House h, Vector2 direction, float length) => h.Edges.Exists(e => !e.Party && e.Length >= length && Vector2.Dot(e.N, direction) > 0.9f);

    private Roofing Roof(House h, Table t, int row, Listed? listed)
    {
        var profile = h.Profile;
        var (archetype, depth) = (h.Archetype, h.Depth);
        var industrial = archetype == Archetype.Industrial;
        var frame = Rectangular(h);
        double? ridgeDirection = t.Get("rd", row) as double?;
        var plan = frame is null ? RoofPlan.For(h.Ring, ridgeDirection) : null;
        var carries = plan is { Carries: true };
        var known = listed?.RoofShape ?? (t.Text("rk", row) is { Length: > 0 } rk ? rk : null);
        var guess = profile.RoofShape;
        var measured = t.Get("hm", row) is not null ? h.Ridge + h.Lift : (float?)null;
        if (listed is { Ridge: > 0 } && listed.Ridge > depth) measured = listed.Ridge;

        var kind = 0; // 0 flat, 1 pitched, 2 low pitched ("shed")
        if (frame is not null || carries)
        {
            var span = frame is not null ? MathF.Min(frame.A1 - frame.A0, frame.C1 - frame.C0) : plan!.MainShort;
            var widest = listed is { Ridge: > 0 } && listed.Ridge - depth > 1.5f ? 26 : 16;
            var dice = h.R(16);
            if (known == "flat") kind = 0;
            else if (known is "gable" or "hip" or "mansard" && span <= widest) kind = 1;
            else if (known is "shed" or "sawtooth" && span is <= 24 and >= 3) kind = 2;
            else if (known is not null) kind = 0;
            else if (guess == "flat" && archetype != Archetype.House) kind = 0;
            else if (guess is "gable" or "hip" && span <= 14 && !industrial) kind = 1;
            else if (archetype is Archetype.House or Archetype.Generic && span <= 14) kind = 1;
            else if (archetype == Archetype.Apartments && h.Floors <= 4 && span <= 13 && dice < 0.55f) kind = 1;
            else if (archetype == Archetype.Retail && h.Floors <= 3 && span <= 10 && dice < 0.6f) kind = 1;
            else if (industrial && span is <= 24 and >= 3 && dice < 0.55f) kind = 2;
            // a monument area has a tiled roof on everything that can carry one
            if (h.Monument is not null && kind != 1 && span is <= 18 and >= 3) kind = 1;
            if (frame is null && kind == 2) kind = 0;
        }

        var cap = Style.Rgb(profile.FlatRoof ?? 0x747478, Surface.FlatRoof);
        // a bare deck: the game draws the parapet, the hatch house and the helipad there (RoofDeck)
        if (h.Tower)
        {
            FlatCap(h, cap);
            return new Roofing(null, 0, false, null, [false, false]);
        }
        if (kind == 0)
        {
            FlatRoof(h, cap);
            return new Roofing(null, 0, false, null, [false, false]);
        }
        // the body keeps its own lid: what no roof covers stays flat
        FlatCap(h, cap);
        var pitch = kind == 2 ? 0.26f : archetype == Archetype.House ? 0.8f + h.R(17) * 0.2f : 0.7f + h.R(17) * 0.15f;
        var chance = h.Monument?.Chimney ?? profile.Chimney ?? 0.6f;
        var chimney = kind == 1 && h.R(20) < chance ? new Chimney(h.R(21), h.R(22) < 0.5f ? -1 : 1) : null;

        if (frame is null)
        {
            var main = plan!.Wings[0];
            var half = (main.C1 - main.C0) / 2;
            var high = measured is { } m ? Math.Clamp(m - depth, 0.4f, 8) : MathF.Min(7, half * MathF.Tan(pitch));
            var hipped = known == "hip" || known is null && guess == "hip";
            PlanRoof(h, plan, high, hipped, chimney);
            return new Roofing(null, high, hipped, chimney, [false, false]);
        }

        var r = Ridged(frame, ridgeDirection);
        var height = kind == 1 && measured is { } ridge ? Math.Clamp(ridge - depth, 0.4f, 8) : MathF.Min(kind == 2 ? 3 : 7, r.Half * MathF.Tan(pitch));
        var detached = !h.Edges.Exists(e => e.Party);
        var hip = kind == 1 && (known == "hip" || known is null && guess == "hip"
            || known is null && guess is null && detached && r.Length / (r.Half * 2) < 2.6f && h.R(18) < 0.35f);
        var inCentre = Math.Sqrt((h.X - 100.63) * (h.X - 100.63) + (h.Y - 76.18) * (h.Y - 76.18)) < 650;
        var steps = kind == 1 && !hip && r.Half * 2 is <= 8.5f and >= 4 && h.R(19) < (profile.Stepped ?? (inCentre ? 0.45f : 0.12f));
        bool[] stepped = [steps && SideOpen(h, -r.A, r.Half), steps && SideOpen(h, r.A, r.Half)];

        var dormers = new List<Dormer>();
        if (kind == 1 && height >= 2.1f && r.Length >= 4.5f)
        {
            var wall = h.R(23) < 0.5f ? FrameWhite : 0x3e4449;
            foreach (var side in (ReadOnlySpan<int>)[-1, 1])
            {
                if (!SideOpen(h, r.C * side, r.Length * 0.6f) || h.R(24 + side) > (profile.Dormer ?? 0.6f)) continue;
                var count = r.Length > 10 ? 2 : 1;
                var width = MathF.Min(2.2f, r.Length / (count + 1) - 0.6f);
                if (width <= 1.1f) continue;
                for (var k = 0; k < count; k++) dormers.Add(new Dormer(side, r.A0 + r.Length * (k + 1) / (count + 1), width, wall));
            }
        }

        PitchedRoof(h.Near, h, r, height, hip, kind == 2 ? 0.2f : 0.3f, stepped, detail: true);
        if (h.Far is not null) PitchedRoof(h.Far, h, r, height, hip, 0.1f, [false, false], detail: false);
        if (chimney is not null) ChimneyStack(h, r, height, chimney, hip);
        foreach (var dormer in dormers) DormerWindow(h, r, height, dormer);
        if (kind == 1) Gutters(h, r, height);
        return new Roofing(r, height, hip, chimney, stepped);
    }

    private void PitchedRoof(BakedMesh mesh, House h, Frame r, float height, bool hip, float overhang, bool[] stepped, bool detail)
    {
        var gableOverhang = hip ? overhang : 0.12f;
        var slope = height / r.Half;
        var top = h.Depth + height;
        var eave = h.Depth - overhang * slope;
        const float thick = 0.1f;
        var roof = Tiles(h.Profile.Roof);
        var under = Paint3(Shade(h.Profile.Roof, 0.55f));
        var fascia = Paint3(h.R(3) < 0.7f ? FrameWhite : TrimDark);
        var gable = Masonry(h.Profile.Wall);
        float a0 = r.A0 - (stepped[0] ? -0.18f : gableOverhang), a1 = r.A1 + (stepped[1] ? -0.18f : gableOverhang);
        var halfOut = r.Half + overhang;
        float r0 = a0, r1 = a1;
        if (hip)
        {
            (r0, r1) = (a0 + halfOut, a1 - halfOut);
            if (r1 < r0) r0 = r1 = (a0 + a1) / 2;
        }
        var drop = new Vector3(0, thick, 0);
        foreach (var side in (ReadOnlySpan<int>)[-1, 1])
        {
            var cEave = side < 0 ? r.C0 - overhang : r.C1 + overhang;
            var outward = Vector3.Normalize(Flat3(r.C * side, 1 / MathF.Max(0.2f, slope)));
            Vector3 e0 = P(h, r, a0, cEave, eave), e1 = P(h, r, a1, cEave, eave), t1 = P(h, r, r1, r.Middle, top), t0 = P(h, r, r0, r.Middle, top);
            Geometry.Quad(mesh, e0, e1, t1, t0, outward, roof);
            if (!detail) continue;
            // the soffit and the boards only close by
            Geometry.Quad(h.Detail, e0 - drop, e1 - drop, t1 - drop, t0 - drop, -outward, under);
            Geometry.Quad(h.Detail, e0 - drop, e1 - drop, e1, e0, Flat3(r.C * side), fascia);
            if (hip) continue;
            foreach (var (a, sign) in (ReadOnlySpan<(float, int)>)[(a0, -1), (a1, 1)])
            {
                Vector3 high = P(h, r, a, r.Middle, top), low = P(h, r, a, cEave, eave);
                Geometry.Quad(h.Detail, low, high, high - drop, low - drop, Flat3(r.A * sign), fascia);
            }
        }
        if (hip)
        {
            foreach (var (a, ridge, sign) in (ReadOnlySpan<(float, float, int)>)[(a0, r0, -1), (a1, r1, 1)])
            {
                Vector3 left = P(h, r, a, r.C0 - overhang, eave), right = P(h, r, a, r.C1 + overhang, eave), peak = P(h, r, ridge, r.Middle, top);
                Geometry.Slope(mesh, left, right, peak, roof);
                if (detail) Geometry.Quad(h.Detail, left - drop, right - drop, right, left, Flat3(r.A * sign), fascia);
            }
            return;
        }
        for (var end = 0; end < 2; end++)
        {
            var (a, sign) = end == 0 ? (r.A0, -1) : (r.A1, 1);
            if (stepped[end]) SteppedGable(mesh, h, r, a, -sign, height, gable);
            else Geometry.Triangle(mesh, P(h, r, a, r.C0, h.Depth), P(h, r, a, r.C1, h.Depth), P(h, r, a, r.Middle, top), Flat3(r.A * sign), gable);
        }
    }

    private void SteppedGable(BakedMesh mesh, House h, Frame r, float end, int inward, float height, uint colour)
    {
        var steps = r.Half * 2 > 6.5f ? 4 : 3;
        var width = r.Half * 2 / (2 * steps + 1);
        var rise = height / (steps + 0.5f) + 0.22f;
        var baseY = h.Depth;
        var crown = baseY + (steps + 1) * rise;
        var points = new List<Vector2> { new(r.C0, baseY) };
        for (var i = 0; i < steps; i++)
        {
            var y = baseY + (i + 1) * rise;
            points.Add(new(r.C0 + i * width, y));
            points.Add(new(r.C0 + (i + 1) * width, y));
        }
        points.Add(new(r.Middle - width / 2, crown));
        points.Add(new(r.Middle + width / 2, crown));
        for (var i = steps - 1; i >= 0; i--)
        {
            var y = baseY + (i + 1) * rise;
            points.Add(new(r.C1 - (i + 1) * width, y));
            points.Add(new(r.C1 - i * width, y));
        }
        points.Add(new(r.C1, baseY));
        var back = end + inward * 0.32f;
        var outward = Flat3(r.A * -inward);
        for (var i = 0; i < points.Count; i++)
        {
            Vector2 a = points[i], b = points[(i + 1) % points.Count];
            var normal = MathF.Abs(b.Y - a.Y) < 1e-5f ? new Vector3(0, a.Y > baseY + 0.01f ? 1 : -1, 0) : Flat3(r.C * MathF.Sign((a.X + b.X) / 2 - r.Middle));
            Geometry.Quad(mesh, P(h, r, end, a.X, a.Y), P(h, r, end, b.X, b.Y), P(h, r, back, b.X, b.Y), P(h, r, back, a.X, a.Y), normal, colour);
        }
        foreach (var (a, facing) in (ReadOnlySpan<(float, Vector3)>)[(end, outward), (back, -outward)])
        {
            void Face(float c0, float c1, float y0, float y1) => Geometry.Quad(mesh, P(h, r, a, c0, y0), P(h, r, a, c1, y0), P(h, r, a, c1, y1), P(h, r, a, c0, y1), facing, colour);
            for (var i = 0; i < steps; i++) Face(r.C0 + i * width, r.C1 - i * width, baseY + i * rise, baseY + (i + 1) * rise);
            Face(r.Middle - width / 2, r.Middle + width / 2, baseY + steps * rise, crown);
        }
        // the coping stones on every step
        for (var i = 0; i <= steps; i++)
        {
            var y = (i < steps ? baseY + (i + 1) * rise : crown) + 0.04f;
            void Stones(float from, float to) => Geometry.Quad(mesh, P(h, r, end - inward * 0.05f, from - 0.04f, y), P(h, r, end - inward * 0.05f, to + 0.04f, y),
                P(h, r, back, to + 0.04f, y), P(h, r, back, from - 0.04f, y), Vector3.UnitY, Paint3(CopingStone));
            if (i == steps) Stones(r.Middle - width / 2, r.Middle + width / 2);
            else
            {
                Stones(r.C0 + i * width, r.C0 + (i + 1) * width);
                Stones(r.C1 - (i + 1) * width, r.C1 - i * width);
            }
        }
    }

    private void Stack(House h, Vector2 at, Vector2 axis, float bottom, float top)
    {
        var yaw = MathF.Atan2(axis.Y, axis.X);
        Geometry.Box(h.Near, at, h.Ground + bottom, h.Ground + top, 0.3f, 0.3f, yaw, Masonry(Shade(h.Profile.Wall, 0.85f)));
        Geometry.Box(h.Near, at, h.Ground + top, h.Ground + top + 0.08f, 0.36f, 0.36f, yaw, Paint3(CopingStone));
    }

    private void ChimneyStack(House h, Frame r, float height, Chimney chimney, bool hip)
    {
        var along = r.A0 + r.Length * (0.2f + 0.6f * chimney.Along);
        var across = r.Middle + chimney.Side * MathF.Min(0.7f, r.Half * 0.35f);
        var top = h.Depth + height;
        var roof = top - MathF.Abs(across - r.Middle) * height / r.Half;
        if (hip) roof = MathF.Min(roof, HipHeight(h, height, MathF.Min(along - r.A0, r.A1 - along), r.Half, r.Length));
        Stack(h, r.At(along, across), r.A, roof - 0.4f, MathF.Min(top + 0.9f, roof + 1.3f));
    }

    // the height of a hipped end at this distance from it: a chimney near the end stands on that slope, not under the ridge
    private static float HipHeight(House h, float height, float fromEnd, float half, float length) =>
        h.Depth + height * Math.Clamp(fromEnd / MathF.Max(0.1f, MathF.Min(half, length / 2)), 0, 1);

    private void DormerWindow(House h, Frame r, float height, Dormer d)
    {
        var slope = height / r.Half;
        var inset = r.Half * 0.42f;
        var front = (d.Side < 0 ? r.C0 : r.C1) - d.Side * inset;
        var foot = h.Depth + inset * slope;
        var tall = MathF.Min(1.45f, h.Depth + height - foot - 0.25f);
        if (tall < 0.9f) return;
        float left = d.Along - d.Width / 2, right = d.Along + d.Width / 2, middle = r.Middle, high = foot + tall, low = foot - 0.5f;
        var outward = Flat3(r.C * d.Side);
        var wall = Paint3(d.Wall);
        Geometry.Quad(h.Near, P(h, r, left, front, low), P(h, r, right, front, low), P(h, r, right, front, high), P(h, r, left, front, high), outward, wall);
        foreach (var (a, sign) in (ReadOnlySpan<(float, int)>)[(left, -1), (right, 1)])
            Geometry.Quad(h.Near, P(h, r, a, front, low), P(h, r, a, middle, low), P(h, r, a, middle, high), P(h, r, a, front, high), Flat3(r.A * sign), wall);
        const float over = 0.12f;
        var lip = front + d.Side * over;
        Geometry.Quad(h.Near, P(h, r, left - over, lip, high), P(h, r, right + over, lip, high), P(h, r, right + over, middle, high), P(h, r, left - over, middle, high), Vector3.UnitY, Paint3(TrimDark));
        Geometry.Quad(h.Near, P(h, r, left - over, lip, high - 0.2f), P(h, r, right + over, lip, high - 0.2f), P(h, r, right + over, lip, high), P(h, r, left - over, lip, high), outward, Paint3(FrameWhite));
        var width = d.Width - 0.36f;
        float y0 = foot + 0.1f, y1 = high - 0.32f;
        void Pane(float a, float b, float from, float to, float off, uint colour, bool room = false)
        {
            var at = front + d.Side * off;
            Geometry.Quad(h.Near, P(h, r, a, at, from), P(h, r, b, at, from), P(h, r, b, at, to), P(h, r, a, at, to), outward, colour,
                room ? new(0, 0) : default, room ? new(b - a, 0) : default, room ? new(b - a, to - from) : default, room ? new(0, to - from) : default);
        }
        var frame = Paint3(h.Profile.Frame);
        Pane(d.Along - width / 2 - 0.06f, d.Along + width / 2 + 0.06f, y0 - 0.06f, y1 + 0.06f, 0.02f, frame);
        Pane(d.Along - width / 2, d.Along + width / 2, y0, y1, 0.03f, Style.Rgb(GlassTones[2], Surface.Pane), room: true);
        Pane(d.Along - 0.03f, d.Along + 0.03f, y0, y1, 0.035f, frame);
    }

    // gutters along both eaves and a downpipe at one end, in zinc, aluminium or anthracite by the period (gevelextras.js gootPlan)
    private void Gutters(House h, Frame r, float height)
    {
        if (h.Archetype is Archetype.Industrial or Archetype.Church or Archetype.Houseboat) return;
        var old = h.Monument is not null || h.Profile.Era is Era.Historic or Era.Prewar;
        var (tall, deep, pipe, colour) = old ? (0.15f, 0.12f, 0.09f, 0x6f767b)
            : h.Profile.Era is Era.Reconstruction or Era.Seventies ? (0.11f, 0.09f, 0.07f, 0xb8bcbf) : (0.11f, 0.09f, 0.07f, 0x4a4e52);
        const float overhang = 0.3f;
        var eave = h.Depth - overhang * height / r.Half;
        var yaw = MathF.Atan2(r.A.Y, r.A.X);
        var length = r.Length + 0.14f;
        if (length < 1) return;
        foreach (var side in (ReadOnlySpan<int>)[-1, 1])
        {
            var c = (side < 0 ? r.C0 - overhang : r.C1 + overhang) + side * (0.015f + deep / 2);
            Geometry.Box(h.Detail, r.At((r.A0 + r.A1) / 2, c), h.Ground + eave - 0.05f - tall / 2, h.Ground + eave - 0.05f + tall / 2, length / 2, deep / 2, yaw, Paint3(colour));
        }
        foreach (var side in (ReadOnlySpan<int>)[-1, 1])
        {
            if (!SideOpen(h, r.C * side, r.Length * 0.6f)) continue;
            var a = h.R(44) < 0.5f ? r.A0 + 0.12f : r.A1 - 0.12f;
            var wall = side < 0 ? r.C0 - pipe / 2 - 0.005f : r.C1 + pipe / 2 + 0.005f;
            var top = eave - 0.12f;
            Geometry.Box(h.Detail, r.At(a, wall), h.Ground, h.Ground + top, pipe / 2, pipe / 2, yaw, Paint3(colour));
            var lip = (side < 0 ? r.C0 - overhang : r.C1 + overhang) + side * deep / 2;
            Geometry.Box(h.Detail, r.At(a, (wall + lip) / 2), h.Ground + top, h.Ground + top + pipe * 0.8f, pipe / 2, (MathF.Abs(lip - wall) + pipe) / 2, yaw, Paint3(colour));
            return;
        }
    }

    // --- an L, T or U: every wing its own slopes (roofwings.js wingFaces) ------------------------------------------------

    private void PlanRoof(House h, RoofPlan plan, float height, bool hipped, Chimney? chimney)
    {
        var main = plan.Wings[0];
        var slope = height / ((main.C1 - main.C0) / 2);
        for (var i = 0; i < plan.Wings.Count; i++)
        {
            var w = plan.Wings[i];
            var high = i == 0 ? height : MathF.Min(height, (w.C1 - w.C0) / 2 * slope);
            Wing(h.Near, h, plan, w, high, hipped, overhang: 0.2f, gableOverhang: 0.12f, soffit: i == 0, detail: true);
            if (h.Far is not null) Wing(h.Far, h, plan, w, high, hipped, 0, 0, soffit: false, detail: false);
        }
        if (chimney is null) return;
        var half = (main.C1 - main.C0) / 2;
        var middle = (main.C0 + main.C1) / 2;
        var along = main.A0 + (main.A1 - main.A0) * (0.2f + 0.6f * chimney.Along);
        var across = middle + chimney.Side * MathF.Min(0.7f, half * 0.35f);
        var at = main.AlongU ? plan.ToWorld(along, across, 0) : plan.ToWorld(across, along, 0);
        var axis = main.AlongU ? plan.ToWorld(1, 0, 0) : plan.ToWorld(0, 1, 0);
        var top = h.Depth + height;
        var roof = top - MathF.Abs(across - middle) * height / half;
        // only the free ends of a wing are hipped (Wing)
        var end = MathF.Min(main.EndStart && !main.AbutStart ? along - main.A0 : float.MaxValue,
            main.EndFinish && !main.AbutFinish ? main.A1 - along : float.MaxValue);
        if (hipped && end < float.MaxValue) roof = MathF.Min(roof, HipHeight(h, height, end, half, main.A1 - main.A0));
        Stack(h, new(at.X, at.Z), new(axis.X, axis.Z), roof - 0.4f, MathF.Min(top + 0.9f, roof + 1.3f));
    }

    private void Wing(BakedMesh mesh, House h, RoofPlan plan, Wing w, float height, bool hipped, float overhang, float gableOverhang, bool soffit, bool detail)
    {
        float half = (w.C1 - w.C0) / 2, middle = (w.C0 + w.C1) / 2, slope = height / half, top = h.Depth + height, eave = h.Depth - overhang * slope;
        var frame = new Frame
        {
            A = w.AlongU ? plan.U : new Vector2(-plan.U.Y, plan.U.X), C = w.AlongU ? new Vector2(-plan.U.Y, plan.U.X) : plan.U,
        };
        bool free0 = w.EndStart && !w.AbutStart, free1 = w.EndFinish && !w.AbutFinish, hip0 = hipped && free0, hip1 = hipped && free1;
        float a0 = w.A0 - (free0 ? hip0 ? overhang : gableOverhang : 0), a1 = w.A1 + (free1 ? hip1 ? overhang : gableOverhang : 0);
        var halfOut = half + overhang;
        float r0 = hip0 ? a0 + halfOut : a0, r1 = hip1 ? a1 - halfOut : a1;
        if (r1 < r0) r0 = r1 = hip0 && hip1 ? (a0 + a1) / 2 : hip0 ? a1 : a0;
        var roof = Tiles(h.Profile.Roof);
        var fascia = Paint3(h.R(3) < 0.7f ? FrameWhite : TrimDark);
        var drop = new Vector3(0, 0.1f, 0);
        foreach (var side in (ReadOnlySpan<int>)[-1, 1])
        {
            var cEave = side < 0 ? w.C0 - overhang : w.C1 + overhang;
            var outward = Vector3.Normalize(Flat3(frame.C * side, 1 / MathF.Max(0.2f, slope)));
            Vector3 e0 = P(h, frame, a0, cEave, eave), e1 = P(h, frame, a1, cEave, eave), t1 = P(h, frame, r1, middle, top), t0 = P(h, frame, r0, middle, top);
            Geometry.Quad(mesh, e0, e1, t1, t0, outward, roof);
            if (!detail) continue;
            Geometry.Quad(h.Detail, e0 - drop, e1 - drop, e1, e0, Flat3(frame.C * side), fascia);
            if (soffit) Geometry.Quad(h.Detail, e0 - drop, e1 - drop, t1 - drop, t0 - drop, -outward, Paint3(Shade(h.Profile.Roof, 0.55f)));
        }
        foreach (var (start, end, a, outer, ridge) in (ReadOnlySpan<(bool, bool, float, float, float)>)[(true, w.EndStart, w.A0, a0, r0), (false, w.EndFinish, w.A1, a1, r1)])
        {
            if (!end) continue;
            var sign = start ? -1 : 1;
            if (start ? hip0 : hip1)
                Geometry.Slope(mesh, P(h, frame, outer, w.C0 - overhang, eave), P(h, frame, outer, w.C1 + overhang, eave), P(h, frame, ridge, middle, top), roof);
            else
            {
                var at = (start ? w.AbutStart : w.AbutFinish) ? a - sign * 0.03f : a;
                Geometry.Triangle(mesh, P(h, frame, at, w.C0, h.Depth), P(h, frame, at, w.C1, h.Depth), P(h, frame, at, middle, top), Flat3(frame.A * sign), Masonry(h.Profile.Wall));
            }
        }
    }
}

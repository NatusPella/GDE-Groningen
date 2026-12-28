using System.Numerics;
using Gde.World;

namespace Gde.Baker;

/// <summary>Road paint, symbols, drains and kerbs (game/js/roadsurface.js markingGeometry and kerbInto).</summary>
internal sealed partial class TileBaker
{
    private static readonly uint LaneRed = Style.Rgb(0x8e3a2e, Surface.Asphalt), Iron = Style.Rgb(0x2d2c2a), Slot = Style.Rgb(0x0d0d0c),
        Kerb = Style.Rgb(0x8d8a83, Surface.Brickwork);

    // heights above the road surface: red strips under white paint, symbols and lids on top
    private const float RedLift = 0.006f, PaintLift = 0.012f, DecalLift = 0.016f;

    /// <summary>A road measured along its length.</summary>
    private sealed class Path(Road road, Vector2[] sides, float surface)
    {
        public readonly Road Road = road;
        public readonly float Surface = surface;
        private readonly float[] _along = Lengths(road.Points);
        public float Length => _along[^1];

        private static float[] Lengths(Vector2[] points)
        {
            var along = new float[points.Length];
            for (var i = 1; i < points.Length; i++) along[i] = along[i - 1] + Vector2.Distance(points[i - 1], points[i]);
            return along;
        }

        private int Segment(float s)
        {
            var found = Array.BinarySearch(_along, s);
            var i = found >= 0 ? found : ~found - 1;
            return Math.Clamp(i, 0, _along.Length - 2);
        }

        /// <summary>The point <paramref name="s"/> metres along, <paramref name="offset"/> metres right of travel, with the direction there.</summary>
        public (Vector2 At, float Height, Vector2 Direction) Point(float s, float offset)
        {
            var i = Segment(s);
            var length = _along[i + 1] - _along[i];
            var t = length > 0 ? Math.Clamp((s - _along[i]) / length, 0, 1) : 0;
            var d = Road.Points[i + 1] - Road.Points[i];
            var direction = d.LengthSquared() < 1e-6f ? Vector2.UnitX : Vector2.Normalize(d);
            var at = Road.Points[i] + d * t + Vector2.Lerp(sides[i], sides[i + 1], t) * offset;
            return (at, Road.Z[i] + (Road.Z[i + 1] - Road.Z[i]) * t + Surface, direction);
        }

        public float NextVertex(float s)
        {
            var i = Segment(s);
            while (i < _along.Length - 2 && _along[i + 1] <= s + 0.01f) i++;
            return _along[i + 1];
        }
    }

    private bool Crossed(Road road, Vector2 p, float height) =>
        NearestRoad(p, -0.4f, (r, i) => r != road && Cars(r) && MathF.Abs(r.Z[i] - height) < 2) is not null;

    /// <summary>A strip along the road, cut at the bends and left out where another carriageway runs over it.</summary>
    private void Strip(Path path, float from, float to, float offset, float half, uint color, float lift, bool clip = true)
    {
        for (var s = from; s < to - 0.05f;)
        {
            var end = Math.Min(Math.Min(to, path.NextVertex(s)), s + 6);
            var (a, ha, da) = path.Point(s, offset);
            var (b, hb, db) = path.Point(end, offset);
            s = end;
            if (clip && Crossed(path.Road, (a + b) / 2, ha - path.Surface)) continue;
            Vector2 sa = new Vector2(-da.Y, da.X) * half, sb = new Vector2(-db.Y, db.X) * half;
            Geometry.Quad(Mesh(Cell((a + b) / 2), MeshKind.Detail),
                Geometry.At(a - sa, ha + lift), Geometry.At(b - sb, hb + lift), Geometry.At(b + sb, hb + lift), Geometry.At(a + sa, ha + lift), Vector3.UnitY, color);
        }
    }

    private void Dashes(Path path, float from, float to, float offset, float half, float dash, float gap)
    {
        for (var s = from; s < to; s += dash + gap) Strip(path, s, Math.Min(s + dash, to), offset, half, Paint, PaintLift);
    }

    /// <summary>A flat convex shape on the road, points as (ahead, right) of a place, ahead in the given direction.</summary>
    private void Stamp(Vector2 at, float height, Vector2 ahead, uint color, params ReadOnlySpan<Vector2> shape)
    {
        var right = new Vector2(-ahead.Y, ahead.X);
        var mesh = Mesh(Cell(at), MeshKind.Detail);
        for (var i = 2; i < shape.Length; i++)
        {
            Vector3 P(Vector2 v) => Geometry.At(at + ahead * v.X + right * v.Y, height);
            Geometry.Triangle(mesh, P(shape[0]), P(shape[i - 1]), P(shape[i]), Vector3.UnitY, color);
        }
    }

    private void Bar(Vector2 at, float height, Vector2 ahead, Vector2 from, Vector2 to, float width, uint color)
    {
        var d = Vector2.Normalize(to - from);
        var side = new Vector2(-d.Y, d.X) * (width / 2);
        Stamp(at, height, ahead, color, from - side, to - side, to + side, from + side);
    }

    private void BikeSymbol(Path path, float s, float offset, int direction)
    {
        var (at, height, d) = path.Point(s, offset);
        var h = height + DecalLift;
        var ahead = d * direction;
        // read from behind: the wheels side by side across the lane, the saddle away from the rider
        Vector2 P(float across, float up) => new(up, across);
        foreach (var centre in (ReadOnlySpan<float>)[-0.22f, 0.22f])
            for (var i = 0; i < 8; i++)
            {
                float a = i * MathF.Tau / 8, b = (i + 1) * MathF.Tau / 8;
                Bar(at, h, ahead, P(centre + MathF.Cos(a) * 0.15f, MathF.Sin(a) * 0.3f - 0.2f), P(centre + MathF.Cos(b) * 0.15f, MathF.Sin(b) * 0.3f - 0.2f), 0.05f, Paint);
            }
        ReadOnlySpan<(Vector2, Vector2)> frame =
        [
            (P(-0.22f, -0.2f), P(-0.07f, 0.25f)), (P(-0.07f, 0.25f), P(0.14f, 0.25f)), (P(0.14f, 0.25f), P(0.22f, -0.2f)),
            (P(-0.22f, -0.2f), P(0.03f, -0.2f)), (P(0.03f, -0.2f), P(-0.07f, 0.25f)), (P(0.03f, -0.2f), P(0.14f, 0.25f)),
            (P(-0.1f, 0.4f), P(-0.03f, 0.4f)), (P(0.14f, 0.25f), P(0.11f, 0.48f)),
        ];
        foreach (var (from, to) in frame) Bar(at, h, ahead, from, to, 0.05f, Paint);
    }

    // "BUS" across a lane, readable for who drives along it
    private void BusText(Path path, float s, float offset, int direction)
    {
        var (at, height, d) = path.Point(s, offset);
        var h = height + DecalLift;
        var ahead = d * direction;
        void Stroke(float x0, float y0, float x1, float y1) => Bar(at, h, ahead, new(y0, x0), new(y1, x1), 0.14f, Paint);
        // B
        Stroke(-1.05f, -0.7f, -1.05f, 0.7f); Stroke(-1.05f, 0.7f, -0.55f, 0.55f); Stroke(-0.55f, 0.55f, -0.55f, 0.15f); Stroke(-0.55f, 0.15f, -1.05f, 0);
        Stroke(-1.05f, 0, -0.55f, -0.15f); Stroke(-0.55f, -0.15f, -0.55f, -0.55f); Stroke(-0.55f, -0.55f, -1.05f, -0.7f);
        // U
        Stroke(-0.25f, 0.7f, -0.25f, -0.6f); Stroke(-0.25f, -0.6f, 0.25f, -0.6f); Stroke(0.25f, -0.6f, 0.25f, 0.7f);
        // S
        Stroke(1.05f, 0.65f, 0.55f, 0.65f); Stroke(0.55f, 0.65f, 0.55f, 0); Stroke(0.55f, 0, 1.05f, 0); Stroke(1.05f, 0, 1.05f, -0.65f); Stroke(1.05f, -0.65f, 0.55f, -0.65f);
    }

    // a lid in the middle of a lane
    private void Manhole(Path path, float s, float offset)
    {
        var (at, height, d) = path.Point(s, offset);
        Stamp(at, height + DecalLift, d, Iron, Regular(8, 0.35f, 0));
        Stamp(at, height + DecalLift + 0.002f, d, Style.Rgb(0x45433f), Regular(8, 0.22f, MathF.PI / 8));
    }

    // a drain against the kerb
    private void Grate(Path path, float s, float offset)
    {
        var (at, height, d) = path.Point(s, offset);
        Stamp(at, height + DecalLift, d, Iron, new(-0.25f, -0.15f), new(0.25f, -0.15f), new(0.25f, 0.15f), new(-0.25f, 0.15f));
        for (var x = -0.18f; x <= 0.19f; x += 0.12f) Bar(at, height + DecalLift + 0.002f, d, new(x, -0.11f), new(x, 0.11f), 0.04f, Slot);
    }

    private const float ArrowLength = 5, ArrowHead = 1.4f;

    // a painted arrow with its tip at sTip: a shaft and a head per turn
    private void Arrow(Path path, float sTip, float offset, int direction, string turns)
    {
        var (tip, height, d) = path.Point(sTip, offset);
        var ahead = d * direction;
        var h = height + PaintLift;
        Bar(tip, h, ahead, new(-ArrowLength, 0), new(-ArrowHead, 0), 0.16f, Paint);
        foreach (var turn in turns.Split(';'))
        {
            var side = turn.Contains("left") ? -1 : turn.Contains("right") ? 1 : 0;
            if (turn.Contains("through") || turn.Contains("none") || side == 0)
                Stamp(tip, h, ahead, Paint, new(-ArrowHead, -0.35f), new(0, 0), new(-ArrowHead, 0.35f));
            if (side == 0) continue;
            float m = -ArrowLength * 0.45f, o = side;
            Stamp(tip, h, ahead, Paint, new(m - 0.35f, 0), new(m + 0.35f, 0), new(m + 0.1f, o * 0.9f), new(m - 0.2f, o * 0.9f));
            Stamp(tip, h, ahead, Paint, new(m - 0.2f, o * 0.9f), new(m + 0.45f, o * 0.95f), new(m - 0.2f, o * 1.45f));
        }
    }

    private void Markings()
    {
        foreach (var road in _roads)
        {
            if (!road.Draw || road.Tunnel || road.Category is not ("major" or "normal" or "minor" or "cycle")) continue;
            var paved = road.Surface is not (Pavement.Asphalt or Pavement.Concrete) || road.Type == "living_street";
            var surface = Layer(road);
            var path = new Path(road, Sides(road.Points), surface);
            float a = 0.5f, b = path.Length - 0.5f, hw = road.Half;
            if (b <= a) continue;
            var random = (float)0;
            var draw = 0;
            float Random() => random = Style.Unit(originX + road.Points[0].X, originY + road.Points[0].Y, 20 + draw++);

            if (road.Category == "cycle")
            {
                if (hw * 2 >= 2.4f) Dashes(path, a, b, 0, 0.05f, 1, 2);
                for (var s = a + 3; s < b - 2; s += 70) BikeSymbol(path, s, hw * 2 >= 2.4f ? hw / 2 : 0, 1);
                continue;
            }
            var traits = road.Traits;
            var layout = RoadRules.Layout(traits);
            if (!paved)
            {
                var plan = RoadRules.Plan(traits);
                if (plan.Car) Paintwork(road, path, plan, layout, a, b);
                if (road.Category is "major" or "normal") TurnArrows(road, path, layout, a, b);
            }
            if (road.BusOnly || road.BusLaneForward || road.BusLaneBack) BusLanes(road, path, a, b);

            if (road.Category is not ("major" or "normal") || b - a <= 10) continue;
            var lanes = Math.Max(1, layout.Lanes.Length);
            var k = 0;
            for (var s = a + 6 + Random() * 20; s < b - 3; s += 35 + Random() * 30, k++)
                Manhole(path, s, lanes > 1 ? -hw + 2 * hw / lanes * (k % lanes + 0.5f) : 0);
            foreach (var side in (ReadOnlySpan<int>)[1, -1])
                for (var s = a + 4 + Random() * 10; s < b - 2; s += 16 + Random() * 8)
                {
                    var (at, height, _) = path.Point(s, side * (hw - 0.2f));
                    if (!Crossed(road, at, height - surface)) Grate(path, s, side * (hw - 0.2f));
                }
        }
    }

    private void Paintwork(Road road, Path path, MarkingPlan plan, LaneLayout layout, float a, float b)
    {
        var hw = road.Half;
        var cycle = RoadRules.CycleLaneWidth(hw * 2);
        Span<float> strips = [0, 0];
        for (var k = 0; k < 2; k++)
        {
            var side = k == 0 ? 1 : -1;
            var lane = (road.Traits.Cycling & (k == 0 ? RoadRules.LaneRight : RoadRules.LaneLeft)) != 0;
            if (!lane && !plan.Suggest) continue;
            strips[k] = cycle;
            var middle = side * (hw - 0.1f - cycle / 2);
            if (plan.Red) Strip(path, a, b, middle, cycle / 2, LaneRed, RedLift);
            // a cycle lane has its dashed line (1 m on 1 m), a suggestion strip only its red
            if (!lane) continue;
            Dashes(path, a, b, side * (hw - 0.1f - cycle), 0.05f, 1, 1);
            for (var s = a + 5; s < b - 3; s += 60) BikeSymbol(path, s, middle, side);
        }
        for (var k = 0; k < 2 && plan.Edge != LineStyle.None; k++)
        {
            var offset = (k == 0 ? 1 : -1) * (hw - 0.35f - (strips[k] > 0 && plan.Edge == LineStyle.Dashed ? strips[k] - 0.25f : 0));
            var wide = road.Type is "motorway" or "motorway_link" or "trunk" or "trunk_link" ? 0.1f : 0.075f;
            if (plan.Edge == LineStyle.Solid) Strip(path, a, b, offset, wide, Paint, PaintLift);
            else Dashes(path, a, b, offset, 0.06f, 3, 3);
        }
        var divider = float.IsNaN(layout.Divider) ? 0 : layout.Divider;
        if (plan.Centre == LineStyle.Double)
        {
            Strip(path, a, b, divider + 0.15f, 0.05f, Paint, PaintLift);
            Strip(path, a, b, divider - 0.15f, 0.05f, Paint, PaintLift);
        }
        else if (plan.Centre == LineStyle.Dashed) Dashes(path, a, b, divider, 0.05f, 3, 6);
        if (plan.Lanes)
            foreach (var line in layout.Lines) LaneLine(road, path, layout, line, a, b, plan.LaneGap);
    }

    private const float TaperMetres = 35;

    // where the next way has a line less, this one bends over to its neighbour instead of stopping dead (game/js/lanetaper.js)
    private void LaneLine(Road road, Path path, LaneLayout layout, float line, float a, float b, float gap)
    {
        float? start = TaperTo(road, true, layout, line), end = TaperTo(road, false, layout, line);
        var length = Math.Clamp(path.Length * 0.4f, 6, TaperMetres);
        float Offset(float s)
        {
            if (start is { } from && s < length) return float.Lerp(from, line, Math.Clamp(s / length, 0, 1));
            if (end is { } to && path.Length - s < length) return float.Lerp(to, line, Math.Clamp((path.Length - s) / length, 0, 1));
            return line;
        }
        for (var s = a; s < b; s += 3 + gap) Strip(path, s, Math.Min(s + 3, b), Offset(s + 1.5f), 0.06f, Paint, PaintLift);
    }

    private float? TaperTo(Road road, bool atStart, LaneLayout mine, float line)
    {
        var p = road.Points[atStart ? 0 : ^1];
        Road? other = null;
        var otherAtStart = false;
        foreach (var o in _roads)
        {
            if (o == road || o.Category is not ("major" or "normal" or "minor")) continue;
            bool first = Vector2.DistanceSquared(o.Points[0], p) < 0.09f, last = Vector2.DistanceSquared(o.Points[^1], p) < 0.09f;
            if (!first && !last) continue;
            if (other is not null) return null;   // a junction
            (other, otherAtStart) = (o, first);
        }
        if (other is null || other.Bridge != road.Bridge || other.Tunnel != road.Tunnel) return null;
        static Vector2 Away(Road r, bool from) => Vector2.Normalize(from ? r.Points[1] - r.Points[0] : r.Points[^2] - r.Points[^1]);
        if (Vector2.Dot(Away(road, atStart), Away(other, otherAtStart)) > -0.8f) return null;
        var theirs = RoadRules.Layout(other.Traits);
        if (mine.Lines.Length <= theirs.Lines.Length) return null;
        var sign = atStart != otherAtStart ? 1 : -1;
        var candidates = theirs.Lines.Select(x => x * sign).ToList();
        if (!float.IsNaN(theirs.Divider)) candidates.Add(theirs.Divider * sign);
        if (candidates.Exists(c => MathF.Abs(c - line) < 0.7f)) return null;
        return candidates.Count > 0 ? candidates.MinBy(c => MathF.Abs(c - line))
            : MathF.CopySign(MathF.Max(0.5f, MathF.Min(road.Half, other.Half) - 0.35f), line == 0 ? 1 : line);
    }

    // two arrows per lane, 10 and 40 m before the end of the way (forwards) or its start (back)
    private void TurnArrows(Road road, Path path, LaneLayout layout, float a, float b)
    {
        foreach (var (list, direction) in new[] { (road.TurnForward, 1), (road.TurnBack, -1) })
        {
            if (list.Length == 0) continue;
            var mine = layout.Lanes.Where(l => l.Direction == direction).OrderBy(l => l.Offset * direction).ToList();
            if (mine.Count != list.Length) continue;
            for (var i = 0; i < mine.Count; i++)
                foreach (var back in (ReadOnlySpan<float>)[10, 40])
                {
                    var tip = direction > 0 ? b - back : a + back;
                    if (tip - ArrowLength >= a && tip + ArrowLength <= b) Arrow(path, tip, mine[i].Offset, direction, list[i]);
                }
        }
    }

    private void BusLanes(Road road, Path path, float a, float b)
    {
        var hw = road.Half;
        if (road.BusOnly)
        {
            Strip(path, a, b, 0, hw - 0.1f, LaneRed, RedLift);
            for (var s = a + 6; s < b - 3; s += 35)
            {
                if (road.OneWay) BusText(path, s, 0, 1);
                else
                {
                    BusText(path, s, hw / 2, 1);
                    BusText(path, s + 4, -hw / 2, -1);
                }
            }
            return;
        }
        if (hw < 3) return;
        var width = MathF.Min(3.2f, road.OneWay ? hw : hw * 0.9f);
        foreach (var (on, direction) in new[] { (road.BusLaneForward, 1), (road.BusLaneBack, -1) })
        {
            if (!on) continue;
            var side = road.OneWay ? 1 : direction;
            var middle = (hw - width / 2) * side;
            Strip(path, a, b, middle, width / 2 - 0.1f, LaneRed, RedLift);
            Strip(path, a, b, (hw - width) * side, 0.08f, Paint, PaintLift);
            for (var s = a + 8; s < b - 3; s += 40) BusText(path, s, middle, side);
        }
    }

    /// <summary>A kerb of 13 cm along one side of a street segment, where the sidewalk is; open where a road joins.</summary>
    private void Kerbs(Road road, BakedCell cell, Vector2 a, Vector2 b, Vector2 sa, Vector2 sb, float za, float zb)
    {
        var mesh = Mesh(cell, MeshKind.Detail);
        var pieces = Math.Max(1, (int)MathF.Ceiling(Vector2.Distance(a, b) / 4));
        foreach (var side in (ReadOnlySpan<float>)[1, -1])
            for (var k = 0; k < pieces; k++)
            {
                float t = (float)k / pieces, u = (float)(k + 1) / pieces;
                Vector2 pa = Vector2.Lerp(a, b, t), pb = Vector2.Lerp(a, b, u), na = Vector2.Lerp(sa, sb, t) * side, nb = Vector2.Lerp(sa, sb, u) * side;
                float ya = za + (zb - za) * t, yb = za + (zb - za) * u;
                if (Crossed(road, (pa + pb) / 2 + (na + nb) / 2 * (road.Half + 0.3f), (ya + yb) / 2)) continue;
                Vector2 p = pa + na * road.Half, q = pb + nb * road.Half, p1 = pa + na * (road.Half + 0.13f), q1 = pb + nb * (road.Half + 0.13f),
                    p2 = pa + na * (road.Half + 0.45f), q2 = pb + nb * (road.Half + 0.45f);
                Geometry.Wall(mesh, p, q, ya, yb, ya + 0.135f, yb + 0.135f, -Vector2.Normalize(na + nb), Kerb);
                Geometry.Quad(mesh, Geometry.At(p, ya + 0.135f), Geometry.At(q, yb + 0.135f), Geometry.At(q1, yb + 0.135f), Geometry.At(p1, ya + 0.135f), Vector3.UnitY, Kerb);
                Geometry.Slope(mesh, Geometry.At(p1, ya + 0.135f), Geometry.At(q1, yb + 0.135f), Geometry.At(q2, yb + 0.015f), Kerb);
                Geometry.Slope(mesh, Geometry.At(p1, ya + 0.135f), Geometry.At(q2, yb + 0.015f), Geometry.At(p2, ya + 0.015f), Kerb);
            }
    }
}

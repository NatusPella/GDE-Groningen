using System.Numerics;
using Gde.World;

namespace Gde.Baker;

/// <summary>
/// The raised crossroads and stretches of street OpenStreetMap maps (traffic_calming=table): the carriageway in brick a
/// few centimetres higher, with a ramp and its white marks at both ends (#1712). Only what is drawn is raised; the height
/// the wheels and feet follow stays that of the road.
/// </summary>
internal sealed partial class TileBaker
{
    private const float PlateauRise = 0.06f, RampLength = 1.2f, SpotReach = 4.5f;

    private void Plateaus()
    {
        if (Features is not { } features) return;
        // only what can reach this tile and its context roads
        bool Close(Point p) => Math.Abs(p.X - originX - 500) < 900 && Math.Abs(p.Y - originY - 500) < 900;
        var spots = features.Tables.Where(Close).Select(Local).ToList();
        var ways = features.TableWays.Where(w => w.Any(Close)).Select(w => w.Select(Local).ToArray()).ToList();
        if (spots.Count == 0 && ways.Count == 0) return;
        foreach (var road in _roads)
        {
            if (!road.Draw || !Cars(road) || Motorway(road) || road.Bridge || road.Tunnel) continue;
            var at = new float[road.Points.Length];
            for (var i = 1; i < at.Length; i++) at[i] = at[i - 1] + Vector2.Distance(road.Points[i - 1], road.Points[i]);
            var raised = new List<(float From, float To)>();
            for (var i = 0; i < road.Points.Length - 1; i++)
            {
                Vector2 a = road.Points[i], d = road.Points[i + 1] - a;
                var length = d.Length();
                if (length < 0.05f || road.Structure[i] != 0) continue;
                // a mapped spot on this road
                foreach (var spot in spots)
                {
                    var t = Math.Clamp(Vector2.Dot(spot - a, d) / (length * length), 0, 1);
                    if (Vector2.Distance(spot, a + d * t) <= 1.5f) raised.Add((at[i] + t * length - SpotReach, at[i] + t * length + SpotReach));
                }
                // where the road runs along a mapped way
                for (var s = 0f; s <= length; s += 1)
                {
                    var p = a + d * (s / length);
                    if (ways.Any(w => Along(w, p))) raised.Add((at[i] + s - 0.5f, at[i] + s + 0.5f));
                }
            }
            if (raised.Count == 0) continue;
            raised.Sort();
            var joined = new List<(float From, float To)> { raised[0] };
            foreach (var (from, to) in raised.Skip(1))
                if (from <= joined[^1].To + 1) joined[^1] = (joined[^1].From, MathF.Max(joined[^1].To, to));
                else joined.Add((from, to));
            foreach (var (from, to) in joined)
                if (MathF.Min(to, at[^1]) - MathF.Max(from, 0) > 2 * RampLength + 0.5f) Plateau(road, at, MathF.Max(from, 0), MathF.Min(to, at[^1]));
        }
    }

    private static bool Along(Vector2[] way, Vector2 p)
    {
        for (var i = 1; i < way.Length; i++)
        {
            Vector2 a = way[i - 1], d = way[i] - a;
            var t = d.LengthSquared() < 1e-4f ? 0 : Math.Clamp(Vector2.Dot(p - a, d) / d.LengthSquared(), 0, 1);
            if (Vector2.DistanceSquared(p, a + d * t) <= 1.5f * 1.5f) return true;
        }
        return false;
    }

    private void Plateau(Road road, float[] at, float from, float to)
    {
        var brick = road.Surface == Pavement.Asphalt ? Style.Rgb(0x8b665a, (byte)(Surface.Paving | RoadStyle)) : Style.Rgb(0x7f7a72, (byte)(Surface.Paving | RoadStyle));
        var sides = Sides(road.Points);
        float Rise(float s) => 0.004f + PlateauRise * Math.Clamp(MathF.Min(s - from, to - s) / RampLength, 0, 1);
        // the cuts: both ramps and every bend of the road between the ends
        var cuts = new SortedSet<float> { from, from + RampLength, to - RampLength, to };
        foreach (var s in at)
            if (s > from && s < to) cuts.Add(s);
        (Vector2 Point, Vector2 Side, float Height, int Segment) On(float s)
        {
            var i = 0;
            while (i < at.Length - 2 && at[i + 1] < s) i++;
            var t = Math.Clamp((s - at[i]) / MathF.Max(0.001f, at[i + 1] - at[i]), 0, 1);
            return (Vector2.Lerp(road.Points[i], road.Points[i + 1], t), Vector2.Lerp(sides[i], sides[i + 1], t),
                road.Z[i] + (road.Z[i + 1] - road.Z[i]) * t + Layer(road) + Rise(s), i);
        }
        var half = road.Half - 0.05f;
        var list = cuts.ToList();
        for (var k = 1; k < list.Count; k++)
        {
            if (list[k] - list[k - 1] < 0.05f) continue;
            var (a, b) = (On(list[k - 1]), On(list[k]));
            var mesh = Mesh(Cell((a.Point + b.Point) / 2), MeshKind.Ground);
            Ribbon(mesh, a.Point, b.Point, a.Side, b.Side, a.Height, b.Height, half, brick, list[k - 1], list[k]);
        }
        // white teeth on both ramps
        foreach (var (start, end) in new[] { (from + 0.15f, from + RampLength - 0.15f), (to - 0.15f, to - RampLength + 0.15f) })
        {
            var (a, b) = (On(start), On(end));
            var mesh = Mesh(Cell(a.Point), MeshKind.Ground);
            for (var off = -half + 0.5f; off <= half - 0.4f; off += 1.1f)
            {
                var (left, right, tip) = (a.Point + a.Side * (off - 0.25f), a.Point + a.Side * (off + 0.25f), b.Point + b.Side * off);
                Vector3 p = Geometry.At(left, a.Height + 0.006f), q = Geometry.At(right, a.Height + 0.006f), r = Geometry.At(tip, b.Height + 0.006f);
                Geometry.Triangle(mesh, p, q, r, Vector3.UnitY, SignWhite);
            }
        }
    }
}

using System.Numerics;
using Gde.World;

namespace Gde.Baker;

/// <summary>
/// Ways through a building (passages.js, portalcut3d.js): the walls and what hangs on them are left open up to the height of
/// the passage, and the way through is lined. The same crossings open the collision walls in TerrainTile.
/// </summary>
internal sealed partial class TileBaker
{
    private const float PassageHeight = 3.2f;
    private const int PassageWall = 0xd9cfbf, PassageCeiling = 0xcac0b0;

    private readonly List<(Vector2 A, Vector2 B, float Half)> _passages = [];

    private void ReadPassageWays(Table t)
    {
        for (var row = 0; row < t.Rows; row++)
        {
            var points = t.Points("pts", row);
            // no width in the data: a footway, a cycleway or a street
            var half = t.Text("hw", row) switch { "footway" or "path" or "steps" or "pedestrian" => 1.2f, "cycleway" => 1.5f, _ => 2.2f };
            for (var i = 1; i < points.Length; i++) _passages.Add((Local(points[i - 1]), Local(points[i]), half));
        }
    }

    private void OpenPassages(House h)
    {
        var (min, max) = Bounds(h.Ring);
        foreach (var (a, b, half) in _passages)
        {
            if (MathF.Max(a.X, b.X) < min.X - half || MathF.Min(a.X, b.X) > max.X + half || MathF.Max(a.Y, b.Y) < min.Y - half || MathF.Min(a.Y, b.Y) > max.Y + half) continue;
            var d = b - a;
            var length = d.Length();
            if (length < 0.01f) continue;
            // where the way crosses the walls, and which parts of it run inside
            var cuts = new List<float> { 0, 1 };
            foreach (var e in h.Edges)
            {
                var wall = e.B - e.A;
                var cross = Polygons.Cross(wall, d);
                if (MathF.Abs(cross) < 0.2f * e.Length * length) continue;
                var t = Polygons.Cross(a - e.A, d) / cross;
                var u = Polygons.Cross(a - e.A, wall) / cross;
                // a passage may end on the facade it goes through
                if (u < -0.5f / length || u > 1 + 0.5f / length) continue;
                var wide = half * length / MathF.Abs(cross);
                if (t + wide <= 0 || t - wide >= 1) continue;
                (e.Gaps ??= []).Add((MathF.Max(0, t - wide) * e.Length, MathF.Min(1, t + wide) * e.Length));
                if (t is >= 0 and <= 1 && u is > 0 and < 1) cuts.Add(u);
            }
            cuts.Sort();
            var side = new Vector2(-d.Y, d.X) / length * half;
            var high = h.Ground + MathF.Min(PassageHeight, h.Depth);
            for (var i = 1; i < cuts.Count; i++)
            {
                Vector2 from = a + d * cuts[i - 1], to = a + d * cuts[i];
                if (Vector2.DistanceSquared(from, to) < 0.25f || !Contains(h.Ring, (from + to) / 2)) continue;
                var across = Vector2.Normalize(side);
                Geometry.Wall(h.Near, from + side, to + side, h.Ground, h.Ground, high, high, -across, Paint3(PassageWall));
                Geometry.Wall(h.Near, from - side, to - side, h.Ground, h.Ground, high, high, across, Paint3(PassageWall));
                Geometry.Quad(h.Near, Geometry.At(from - side, high), Geometry.At(to - side, high), Geometry.At(to + side, high), Geometry.At(from + side, high), -Vector3.UnitY, Paint3(PassageCeiling));
            }
        }
        foreach (var e in h.Edges) e.Gaps?.Sort();
    }

    /// <summary>The parts of s0..s1 on an edge that are not open, for something that starts at height y.</summary>
    private static IEnumerable<(float From, float To, bool Open)> Spans(Edge e, float s0, float s1)
    {
        var at = s0;
        foreach (var (from, to) in e.Gaps!)
        {
            if (to <= at || from >= s1) continue;
            if (from > at) yield return (at, from, false);
            yield return (MathF.Max(at, from), MathF.Min(to, s1), true);
            at = MathF.Min(to, s1);
        }
        if (at < s1) yield return (at, s1, false);
    }
}

using System.Numerics;
using Gde.World;

namespace Gde.Baker;

internal sealed partial class TileBaker
{
    /// <summary>Erf belts and groves in open country (#1884, Gde.World.RuralPlanting), clear of roads, rails, water and houses.</summary>
    private void Rural(Table? buildings, Table? rails, Table? parcels, Table? green)
    {
        var footprints = new List<Footprint>();
        if (buildings is not null)
            for (var row = 0; row < buildings.Rows; row++)
            {
                var ring = Ring(buildings.Points("pts", row));
                if (ring.Count < 3) continue;
                var centre = ring.Aggregate(Vector2.Zero, (sum, p) => sum + p) / ring.Count;
                footprints.Add(new(centre, ring.Max(p => Vector2.Distance(p, centre)), MathF.Abs(Polygons.Area(ring))));
            }
        var tracks = rails is null ? [] : Enumerable.Range(0, rails.Rows).Select(r => Array.ConvertAll(rails.Points("pts", r), Local)).ToList();

        bool Free(Vector2 p)
        {
            if (!Inside(p) || _water.Contains(p) || NearestRoad(p, 4.5f) is not null) return false;
            if (EeldeRunway.Clear(originX + p.X, originY + p.Y)) return false;
            foreach (var f in footprints)
                if (Vector2.DistanceSquared(f.Centre, p) < (f.Radius + 3) * (f.Radius + 3)) return false;
            foreach (var track in tracks)
                for (var i = 1; i < track.Length; i++)
                {
                    Vector2 a = track[i - 1], d = track[i] - a;
                    var t = Math.Clamp(Vector2.Dot(p - a, d) / Math.Max(1e-6f, d.LengthSquared()), 0, 1);
                    if (Vector2.DistanceSquared(a + d * t, p) < 100) return false;
                }
            return true;
        }

        var used = new List<(Vector2 Min, Vector2 Max, List<Vector2> Ring)>();
        foreach (var table in (ReadOnlySpan<Table?>)[parcels, green])
            if (table is not null)
                for (var row = 0; row < table.Rows; row++)
                {
                    var ring = Ring(table.Points("pts", row));
                    if (ring.Count >= 3) used.Add((ring.Aggregate(Vector2.Min), ring.Aggregate(Vector2.Max), ring));
                }
        bool Open(Vector2 p)
        {
            if (!Free(p)) return false;
            foreach (var (min, max, ring) in used)
            {
                if (p.X < min.X || p.X > max.X || p.Y < min.Y || p.Y > max.Y) continue;
                var inside = false;
                for (int i = 0, j = ring.Count - 1; i < ring.Count; j = i++)
                    if (ring[i].Y > p.Y != ring[j].Y > p.Y && p.X < (ring[j].X - ring[i].X) * (p.Y - ring[i].Y) / (ring[j].Y - ring[i].Y) + ring[i].X)
                        inside = !inside;
                if (inside) return false;
            }
            return !_roads.Any(r => r.BuiltUp && r.Points.Any(q => Vector2.DistanceSquared(q, p) < 150 * 150));
        }

        var planted = RuralPlanting.Yards(footprints, originX, originY, p => NearestRoad(p, 90)?.Closest, Free);
        planted.AddRange(RuralPlanting.Groves(footprints, originX, originY, Open));
        var clumps = new SortedDictionary<(int, int), (Vector2 Sum, float Height, int Count)>();
        foreach (var tree in planted)
        {
            Instance(tree.Kind, tree.At, Terrain(tree.At), tree.Height / 10, Style.Unit(originX + tree.At.X, originY + tree.At.Y, 1) * MathF.Tau);
            Trees_++;
            var key = ((int)MathF.Floor(tree.At.X / ClumpSize), (int)MathF.Floor(tree.At.Y / ClumpSize));
            var clump = clumps.GetValueOrDefault(key);
            clumps[key] = (clump.Sum + tree.At, clump.Height + tree.Height, clump.Count + 1);
        }
        // beyond the single trees, as for the mapped ones (Trees)
        foreach (var (sum, height, count) in clumps.Values)
        {
            var at = sum / count;
            var scale = height / count / 10 * Math.Clamp(0.7f + 0.15f * count, 0.8f, 1.5f);
            var yaw = Style.Unit(originX + at.X, originY + at.Y, 1) * MathF.Tau;
            var ground = Terrain(at);
            Instance(InstanceKind.FarTree, at, ground, scale, yaw);
            _farTrees.Add(new Instance(at.X, ground, at.Y, scale, yaw));
        }
    }
}

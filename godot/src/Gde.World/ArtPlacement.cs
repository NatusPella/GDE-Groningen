using System.Numerics;

namespace Gde.World;

/// <summary>
/// Where a work of art of the art route stands on the built map (game/js/kunst/kunstplan.js): its real spot, moved aside
/// when a building, the roadway or water is there, with its front to the nearest road. A mural goes flat against the
/// nearest facade. Pure and deterministic, run by the baker.
/// </summary>
public static class ArtPlacement
{
    /// <summary>A road segment with half its width.</summary>
    public readonly record struct Segment(Vector2 A, Vector2 B, float Half);

    public const float FacadeReach = 14, RoadReach = 40, Step = 1.6f, WallOff = 0.13f;

    /// <summary>The spot and the angle of the front (+x of the model) in the plane.</summary>
    public static (Vector2 At, float Angle) Place(Vector2 spot, bool mural, float width, int seed,
        IReadOnlyList<IReadOnlyList<Vector2>> buildings, IReadOnlyList<Segment> roads, Func<Vector2, bool> water)
    {
        if (mural && Facade(spot, width, buildings) is { } wall) return wall;
        var radius = Math.Clamp(width * 0.45f, 0.5f, 2.5f);
        var at = spot;
        if (!Free(at, radius, buildings, roads, water))
        {
            var first = (seed & 0x7fffffff) % 7;
            for (var ring = 1; ring <= 4 && at == spot; ring++)
            for (var k = 0; k < 8; k++)
            {
                var (sin, cos) = MathF.SinCos(k / 8f * MathF.Tau + first);
                var other = spot + new Vector2(cos, sin) * (ring * Step);
                if (!Free(other, radius, buildings, roads, water)) continue;
                at = other;
                break;
            }
        }
        var angle = (seed & 7) * MathF.PI / 4;
        var best = RoadReach;
        foreach (var road in roads)
        {
            var q = Closest(at, road.A, road.B);
            var d = Vector2.Distance(at, q);
            if (d < best && d > 0.3f) (best, angle) = (d, MathF.Atan2(q.Y - at.Y, q.X - at.X));
        }
        return (at, angle);
    }

    private static (Vector2, float)? Facade(Vector2 spot, float width, IReadOnlyList<IReadOnlyList<Vector2>> buildings)
    {
        (Vector2 At, float Angle)? found = null;
        var best = FacadeReach;
        foreach (var ring in buildings)
        {
            var sign = Polygons.Area(ring) >= 0 ? 1 : -1;
            for (var i = 0; i < ring.Count; i++)
            {
                Vector2 a = ring[i], b = ring[(i + 1) % ring.Count];
                var length = Vector2.Distance(a, b);
                // a mural needs a wall of about its own width
                if (length < MathF.Min(width, 6) * 0.8f) continue;
                var along = (b - a) / length;
                var half = MathF.Min(width, length) / 2;
                var s = Math.Clamp(Vector2.Dot(spot - a, along), half, length - half);
                var on = a + along * s;
                var d = Vector2.Distance(spot, on);
                if (d >= best) continue;
                var normal = new Vector2(along.Y, -along.X) * sign;
                var at = on + normal * WallOff;
                // a party wall or a wall that faces into the next building shows nothing
                if (Inside(on + normal, buildings)) continue;
                (best, found) = (d, (at, MathF.Atan2(normal.Y, normal.X)));
            }
        }
        return found;
    }

    private static bool Free(Vector2 at, float radius, IReadOnlyList<IReadOnlyList<Vector2>> buildings, IReadOnlyList<Segment> roads, Func<Vector2, bool> water)
    {
        if (water(at) || Inside(at, buildings)) return false;
        for (var k = 0; k < 4; k++)
        {
            var (sin, cos) = MathF.SinCos(k * MathF.PI / 2);
            var side = at + new Vector2(cos, sin) * radius;
            if (water(side) || Inside(side, buildings)) return false;
        }
        foreach (var road in roads)
            if (Vector2.Distance(at, Closest(at, road.A, road.B)) < road.Half + radius) return false;
        return true;
    }

    private static Vector2 Closest(Vector2 p, Vector2 a, Vector2 b)
    {
        var d = b - a;
        var t = d.LengthSquared() > 0 ? Math.Clamp(Vector2.Dot(p - a, d) / d.LengthSquared(), 0, 1) : 0;
        return a + d * t;
    }

    private static bool Inside(Vector2 p, IReadOnlyList<IReadOnlyList<Vector2>> buildings)
    {
        foreach (var ring in buildings)
        {
            var inside = false;
            for (int i = 0, j = ring.Count - 1; i < ring.Count; j = i++)
            {
                Vector2 a = ring[i], b = ring[j];
                if (a.Y > p.Y != b.Y > p.Y && p.X < (b.X - a.X) * (p.Y - a.Y) / (b.Y - a.Y) + a.X) inside = !inside;
            }
            if (inside) return true;
        }
        return false;
    }
}

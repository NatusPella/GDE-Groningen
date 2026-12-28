using System.Numerics;

namespace Gde.World;

/// <summary>
/// Puts the stickers on the facade that is drawn. The baker places them on the collision footprint, which can lie a
/// metre from the wall: then they hang in the air or sit inside the house. Only the baked data decides, so every player
/// gets the same stickers.
/// </summary>
public static class WallStickers
{
    private const float Reach = 2, Bucket = 4;

    /// <summary>
    /// Each sticker moved along the way it faces onto the outermost wall within reach that faces the same way; a sticker
    /// without such a wall is left out. Positions of stickers and walls are in the same (tile) coordinates, y up.
    /// </summary>
    public static Instance[] Settle(IReadOnlyList<Instance> stickers, IEnumerable<BakedMesh> walls)
    {
        var facing = new Vector3[stickers.Count];
        var best = new float[stickers.Count];
        var hit = new Vector3[stickers.Count];
        var near = new Dictionary<(int, int), List<int>>();
        for (var i = 0; i < stickers.Count; i++)
        {
            var s = stickers[i];
            facing[i] = new Vector3(MathF.Cos(s.Yaw), 0, -MathF.Sin(s.Yaw));
            best[i] = float.MaxValue;
            var key = ((int)MathF.Floor(s.X / Bucket), (int)MathF.Floor(s.Z / Bucket));
            if (!near.TryGetValue(key, out var list)) near[key] = list = [];
            list.Add(i);
        }

        foreach (var mesh in walls)
        {
            for (var t = 0; t + 2 < mesh.Indices.Count; t += 3)
            {
                var normal = mesh.Normals[mesh.Indices[t]];
                // roofs and floors hold no sticker
                if (MathF.Abs(normal.Y) > 0.3f) continue;
                Vector3 a = mesh.Positions[mesh.Indices[t]], b = mesh.Positions[mesh.Indices[t + 1]], c = mesh.Positions[mesh.Indices[t + 2]];
                var low = Vector3.Min(a, Vector3.Min(b, c)) - new Vector3(Reach);
                var high = Vector3.Max(a, Vector3.Max(b, c)) + new Vector3(Reach);
                for (var gx = (int)MathF.Floor(low.X / Bucket); gx <= (int)MathF.Floor(high.X / Bucket); gx++)
                for (var gz = (int)MathF.Floor(low.Z / Bucket); gz <= (int)MathF.Floor(high.Z / Bucket); gz++)
                {
                    if (!near.TryGetValue((gx, gz), out var list)) continue;
                    foreach (var i in list)
                    {
                        if (Vector3.Dot(normal, facing[i]) < 0.7f) continue;
                        var s = stickers[i];
                        // from in front of the sticker back towards the house: the first wall is the one seen
                        var from = new Vector3(s.X, s.Y, s.Z) + facing[i] * Reach;
                        if (Ray(from, -facing[i], a, b, c) is { } d && d <= 2 * Reach && d < best[i])
                        {
                            best[i] = d;
                            hit[i] = from - facing[i] * d;
                        }
                    }
                }
            }
        }

        var settled = new List<Instance>(stickers.Count);
        for (var i = 0; i < stickers.Count; i++)
            if (best[i] < float.MaxValue) settled.Add(stickers[i] with { X = hit[i].X, Y = hit[i].Y, Z = hit[i].Z });
        return [.. settled];
    }

    // Möller-Trumbore, either side
    private static float? Ray(Vector3 from, Vector3 dir, Vector3 a, Vector3 b, Vector3 c)
    {
        Vector3 ab = b - a, ac = c - a;
        var p = Vector3.Cross(dir, ac);
        var det = Vector3.Dot(ab, p);
        if (MathF.Abs(det) < 1e-7f) return null;
        var to = from - a;
        var u = Vector3.Dot(to, p) / det;
        if (u < -1e-4f || u > 1.0001f) return null;
        var q = Vector3.Cross(to, ab);
        var v = Vector3.Dot(dir, q) / det;
        if (v < -1e-4f || u + v > 1.0001f) return null;
        var d = Vector3.Dot(ac, q) / det;
        return d < 0 ? null : d;
    }
}

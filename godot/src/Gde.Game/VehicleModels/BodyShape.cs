using Godot;

namespace Gde.Game.VehicleModels;

/// <summary>
/// Where the bodywork of a model really is, so the parts of a look (#1893) lie on it instead of at one height for every
/// vehicle: a ray along one axis through the triangles of the model.
/// </summary>
internal sealed class BodyShape(Vector3[] all, bool[] glass)
{
    // only what a ray needs, so that it can be kept for every car
    public BodyShape(MeshData model) : this([.. model.Vertices], [.. model.Colors.Where((_, i) => i % 3 == 0).Select(c => c.A < 0.99f)]) { }

    /// <summary>The outermost point along <paramref name="axis"/> (0 = x, 1 = y, 2 = z) on the side of <paramref name="sign"/>,
    /// where the other two coordinates are p and q (in x, y, z order); null where there is nothing.</summary>
    public (float At, bool Glass)? Hit(int axis, float p, float q, int sign = 1)
    {
        int u = axis == 0 ? 1 : 0, v = axis == 2 ? 1 : 2;
        (float, bool)? best = null;
        var furthest = float.MinValue;
        for (var i = 0; i + 2 < all.Length; i += 3)
        {
            Vector3 a = all[i], b = all[i + 1], c = all[i + 2];
            float abu = b[u] - a[u], abv = b[v] - a[v], acu = c[u] - a[u], acv = c[v] - a[v];
            var area = abu * acv - abv * acu;
            if (MathF.Abs(area) < 1e-9f) continue;
            float pu = p - a[u], qv = q - a[v];
            float s = (pu * acv - qv * acu) / area, t = (abu * qv - abv * pu) / area;
            if (s < -0.001f || t < -0.001f || s + t > 1.001f) continue;
            var at = a[axis] + s * (b[axis] - a[axis]) + t * (c[axis] - a[axis]);
            if (at * sign <= furthest) continue;
            furthest = at * sign;
            best = (at, glass[i / 3]);
        }
        return best;
    }

    public float? Top(float x, float z) => Hit(1, x, z)?.At;
    public float? Side(float y, float z) => Hit(0, y, z)?.At;
    public float? Front(float x, float y) => Hit(2, x, y)?.At;
    public float? Rear(float x, float y) => Hit(2, x, y, -1)?.At;

    /// <summary>The roof: the highest stretch of the body and its middle. Thin things like an aerial do not count.</summary>
    public (float Y, float Z)? Roof(float length)
    {
        var heights = new List<(float Y, float Z)>();
        for (var z = -length / 2; z <= length / 2; z += 0.1f)
        {
            var across = new[] { -0.3f, -0.13f, 0.13f, 0.3f }.Select(x => Top(x, z)).OfType<float>().Order().ToArray();
            if (across.Length >= 3) heights.Add((across[across.Length / 2 - (across.Length == 4 ? 1 : 0)], z));
        }
        if (heights.Count == 0) return null;
        // a roll, a crate or a snack on a rack covers only a few steps: the roof is what a sixth of the length reaches
        var roof = heights.Select(h => h.Y).OrderDescending().ElementAt(Math.Min(heights.Count - 1, Math.Max(4, heights.Count / 6)));
        // and its middle is that of the longest clear stretch, beside whatever stands on it
        float from = 0, to = 0, start = float.NaN;
        foreach (var (y, z) in heights)
        {
            if (Math.Abs(y - roof) >= 0.06f) start = float.NaN;
            else
            {
                if (float.IsNaN(start)) start = z;
                if (z - start >= to - from) (from, to) = (start, z);
            }
        }
        return (roof, (from + to) / 2);
    }
}

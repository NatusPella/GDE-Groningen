using System.Numerics;

namespace Gde.World;

/// <summary>Height queries on Drive meshes: road surfaces above or below street level.</summary>
public static class SurfaceHeight
{
    /// <summary>
    /// The highest surface at (x, z) that is not more than <paramref name="step"/> above <paramref name="from"/>, so that a
    /// road passing overhead is not picked. False when no surface is there.
    /// </summary>
    public static bool TryAt(ReadOnlySpan<Vector3> triangles, float x, float z, float from, float step, out float height)
    {
        height = float.MinValue;
        for (var i = 0; i + 2 < triangles.Length; i += 3)
        {
            Vector3 a = triangles[i], b = triangles[i + 1], c = triangles[i + 2];
            var d = (b.Z - c.Z) * (a.X - c.X) + (c.X - b.X) * (a.Z - c.Z);
            if (MathF.Abs(d) < 1e-6f) continue;
            var u = ((b.Z - c.Z) * (x - c.X) + (c.X - b.X) * (z - c.Z)) / d;
            var v = ((c.Z - a.Z) * (x - c.X) + (a.X - c.X) * (z - c.Z)) / d;
            if (u < -0.001f || v < -0.001f || u + v > 1.001f) continue;
            var y = u * a.Y + v * b.Y + (1 - u - v) * c.Y;
            if (y <= from + step && y > height) height = y;
        }
        return height > float.MinValue;
    }
}

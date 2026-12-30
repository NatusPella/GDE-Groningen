using System.Numerics;
using Gde.Forum;
using Gde.World;

namespace Gde.Game.Forum;

/// <summary>
/// The baked world has a solid Forum of its own, with a sloping roof up to 49 m. ForumView draws the Forum that can be
/// walked, with a flat roof terrace at 45.5 m: without this cut, people on that terrace stand to their waist in the
/// baked roof. Triangles of buildings that lie wholly on the Forum are left out; of the collision mesh only the roof.
/// </summary>
public static class ForumCut
{
    // the baked outline follows the map, a little wider than the plan here and there
    private const double Margin = 4, RoofFrom = ForumPlan.Top - 1;

    /// <summary>Cuts a mesh of a tile whose origin is at (tileX, tileY).</summary>
    public static void Apply(BakedMesh mesh, double tileX, double tileY)
    {
        var collision = mesh.Kind == MeshKind.Collision;
        if (!collision && mesh.Kind is not (MeshKind.BuildingNear or MeshKind.BuildingFar or MeshKind.Detail or MeshKind.BuildingDetail)) return;
        var indices = mesh.Indices;
        var kept = 0;
        for (var i = 0; i + 2 < indices.Count; i += 3)
        {
            var (a, b, c) = (mesh.Positions[indices[i]], mesh.Positions[indices[i + 1]], mesh.Positions[indices[i + 2]]);
            if (On(a, tileX, tileY, collision) && On(b, tileX, tileY, collision) && On(c, tileX, tileY, collision)) continue;
            for (var k = 0; k < 3; k++) indices[kept++] = indices[i + k];
        }
        indices.RemoveRange(kept, indices.Count - kept);
    }

    private static bool On(Vector3 p, double tileX, double tileY, bool roofOnly)
    {
        if (roofOnly && p.Y < RoofFrom) return false;
        double x = tileX + p.X - ForumPlan.CentreX, y = tileY + p.Z - ForumPlan.CentreY;
        if (x * x + y * y > 60 * 60) return false;
        var at = ForumPlan.ToLocal(tileX + p.X, tileY + p.Z);
        return Within(at.U, at.V, 0) || Within(at.U, at.V, ForumPlan.Top);
    }

    private static bool Within(double u, double v, double h)
    {
        if (ForumPlan.Inside(u, v, h, 0)) return true;
        for (var i = 0; i < ForumPlan.Faces; i++)
        {
            Spot a = ForumPlan.RingAt(i, h), b = ForumPlan.RingAt(i + 1, h);
            double du = b.U - a.U, dv = b.V - a.V;
            var s = Math.Clamp(((u - a.U) * du + (v - a.V) * dv) / (du * du + dv * dv), 0, 1);
            double eu = u - a.U - du * s, ev = v - a.V - dv * s;
            if (eu * eu + ev * ev <= Margin * Margin) return true;
        }
        return false;
    }
}

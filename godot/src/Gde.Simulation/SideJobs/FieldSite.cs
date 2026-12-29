using Gde.Core;

namespace Gde.SideJobs;

/// <summary>Is a working field free of water, roads and buildings (fieldsite.js)? A rectangle of rows, sampled every metre.</summary>
public static class FieldSite
{
    private const double Headland = 6, Verge = 5, Step = 1;

    public static bool Free(WorldPos origin, double length, int rows, Func<double, double, bool> solid)
    {
        var height = (rows - 1) * FieldRun.RowGap;
        for (var x = -Headland; x <= length + Headland; x += Step)
            for (var y = -Verge; y <= height + Verge; y += Step)
                if (solid(origin.X + x, origin.Y + y)) return false;
        return true;
    }

    /// <summary>The first free place going out from the preferred one, or the preferred one when there is none.</summary>
    public static WorldPos Find(WorldPos preferred, double length, int rows, Func<double, double, bool> solid)
    {
        for (var ring = 0; ring <= 6; ring++)
            for (var i = -ring; i <= ring; i++)
                for (var j = -ring; j <= ring; j++)
                {
                    if (Math.Max(Math.Abs(i), Math.Abs(j)) != ring) continue;
                    var at = new WorldPos(preferred.X + i * 20, preferred.Y + j * 20);
                    if (Free(at, length, rows, solid)) return at;
                }
        return preferred;
    }
}

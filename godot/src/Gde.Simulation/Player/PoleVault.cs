using Gde.Terrain;

namespace Gde.Moves;

/// <summary>
/// Crossing a ditch or a quay with the fierljep pole (game/js/polsstok.js): an arc whose reach grows with how
/// long the key was held. It only happens when the landing is free, dry and not much higher; else nobody moves.
/// Per player, run by their own game like all walking.
/// </summary>
public static class PoleVault
{
    public const double MinCharge = 0.25, MaxReach = 9, MaxHeight = 3.2, StepUpMax = 0.6, Cooldown = 1.5, ChargeSeconds = 0.9;
    public const int Samples = 48;

    public static (double Reach, double Height, double Seconds) Arc(double charge)
    {
        var f = Math.Clamp((charge - MinCharge) / (1 - MinCharge), 0, 1);
        var reach = 3 + (MaxReach - 3) * f;
        return (reach, 1.4 + (MaxHeight - 1.4) * f, reach * 0.11 + 0.35);
    }

    /// <summary>Fills <paramref name="path"/> with the arc; false when the jump cannot be made.</summary>
    /// <param name="angle">As <see cref="WalkInput.Angle"/>.</param>
    public static bool Plan(TerrainWorld ground, double x, double y, double z, double angle, double charge, List<(double X, double Y, double Z)> path)
    {
        path.Clear();
        path.Add((x, y, z));
        var (reach, height, _) = Arc(charge);
        double dx = Math.Sin(angle) * reach, dy = Math.Cos(angle) * reach, px = x, py = y;
        for (var i = 1; i <= Samples; i++)
        {
            var u = (double)i / Samples;
            double cx = x + dx * u, cy = y + dy * u, cz = z + 4 * height * u * (1 - u);
            if (!ground.Clear(px, py, cx, cy) || ground.InBuilding(cx, cy)) return false;
            (px, py) = (cx, cy);
            if (u > 0.5)
            {
                var floor = ground.GroundHeight(cx, cy, cz);
                if (cz <= floor + 0.05)
                {
                    path.Add((cx, cy, floor));
                    return floor - z <= StepUpMax && !(ground.IsDeepWater(cx, cy) && !ground.CanStand(cx, cy, floor));
                }
            }
            path.Add((cx, cy, cz));
        }
        return false;
    }
}

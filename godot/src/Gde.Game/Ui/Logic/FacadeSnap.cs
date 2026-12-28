namespace Gde.Ui;

/// <summary>
/// Sets a shop front of a scene against a real wall (facadesnap.js): from the anchor of the scene towards where the script
/// put it and on, until a building is met; the prop stands just outside and looks back.
/// </summary>
public static class FacadeSnap
{
    public const double Reach = 26, Back = 0.15, Step = 0.25;

    /// <summary>The spot and the way the front looks (radians), or null when there is no wall that way.</summary>
    public static (double X, double Y, double Facing)? Against(double fromX, double fromY, double towardX, double towardY, Func<double, double, bool> inside)
    {
        double dx = towardX - fromX, dy = towardY - fromY, length = Math.Sqrt(dx * dx + dy * dy);
        if (length < 0.5 || inside(fromX, fromY)) return null;
        (dx, dy) = (dx / length, dy / length);
        for (var d = Step; d <= Reach; d += Step)
        {
            if (!inside(fromX + dx * d, fromY + dy * d)) continue;
            double x = fromX + dx * (d - Step), y = fromY + dy * (d - Step);
            // the normal of the wall, from which of the points around it are inside
            double nx = 0, ny = 0;
            for (var i = 0; i < 16; i++)
            {
                var (sin, cos) = Math.SinCos(i * Math.PI / 8);
                if (inside(x + cos * 0.8, y + sin * 0.8)) continue;
                (nx, ny) = (nx + cos, ny + sin);
            }
            var norm = Math.Sqrt(nx * nx + ny * ny);
            (nx, ny) = norm > 0.1 ? (nx / norm, ny / norm) : (-dx, -dy);
            return (x + nx * Back, y + ny * Back, Math.Atan2(ny, nx));
        }
        return null;
    }
}

namespace Gde.Cutscenes;

/// <summary>
/// What keeps the camera of a film from its subject, without the engine so the tests run it. Plants are taken out of
/// the picture by their shaders (Nature/film.gdshaderinc mirrors <see cref="Gap"/>); walls pull the camera in.
/// </summary>
public static class FilmSight
{
    private const double Closest = 0.3, Step = 0.1;

    /// <summary>
    /// How far a plant stays clear of the picture: below zero it covers the camera or stands between the camera and
    /// the subject. A plant behind the subject or wholly under the sight line is in nobody's way.
    /// </summary>
    /// <param name="reach">Half the width of the plant.</param>
    /// <param name="top">World height of its top.</param>
    /// <param name="around">Room kept free round the camera, on top of the reach.</param>
    public static double Gap(double eyeX, double eyeH, double eyeY, double x, double h, double y,
        double plantX, double plantY, double reach, double top, double around)
    {
        double near = Math.Sqrt(Math.Pow(plantX - eyeX, 2) + Math.Pow(plantY - eyeY, 2)) - reach - around;
        if (eyeH > top) near = double.MaxValue;
        double dx = x - eyeX, dy = y - eyeY;
        var t = ((plantX - eyeX) * dx + (plantY - eyeY) * dy) / Math.Max(0.01, dx * dx + dy * dy);
        if (t > 1) return near;
        t = Math.Max(0, t);
        if (eyeH + (h - eyeH) * t > top) return near;
        return Math.Min(near, Math.Sqrt(Math.Pow(plantX - eyeX - dx * t, 2) + Math.Pow(plantY - eyeY - dy * t, 2)) - reach);
    }

    // the share of the height of the picture a head may take when the shot is not about its owner
    private const double Foreground = 0.45;

    /// <summary>
    /// Does this head fill the picture from just in front of the camera? Its owner then stays out of a shot that is
    /// about somebody else: hair over half the frame hides the one who is looked at.
    /// </summary>
    /// <param name="half">Half the height of the head.</param>
    public static bool Looms(CameraPose camera, Point head, double half)
    {
        var (x, y, depth) = camera.Project(head);
        if (depth <= 0) return false;
        // the height of the picture runs from -1 to 1, so this is the share of it
        var share = half / (Math.Tan(camera.Fov * Math.PI / 360) * depth);
        return share > Foreground && Math.Abs(x) < 1 + share / CameraPose.Aspect && Math.Abs(y) < 1 + share;
    }

    /// <summary>
    /// The share of the way from the look point to the camera at which no wall stands between the camera and any of the
    /// targets; where there is none, the first that sees the look point, and else the camera stays.
    /// </summary>
    public static double PullIn((double X, double Y) look, (double X, double Y) camera, IReadOnlyList<(double X, double Y)> targets,
        Func<double, double, double, double, bool> clear)
    {
        double? sees = null;
        for (var part = 1.0; part >= Closest - 1e-9; part -= Step)
        {
            var (x, y) = (look.X + (camera.X - look.X) * part, look.Y + (camera.Y - look.Y) * part);
            if (!clear(look.X, look.Y, x, y)) continue;
            sees ??= part;
            var all = true;
            for (var i = 0; i < targets.Count && all; i++) all = clear(targets[i].X, targets[i].Y, x, y);
            if (all) return part;
        }
        return sees ?? 1;
    }
}

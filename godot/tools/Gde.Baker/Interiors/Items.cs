namespace Gde.Baker.Interiors;

/// <summary>Shared geometry of the layout (game/js/interiorgeom.js). Faces: 0 the door wall, 1 +u, 2 the back wall, 3 -u.</summary>
internal static class LayoutGeometry
{
    public const int FaceDoor = 0, FaceEast = 1, FaceBack = 2, FaceWest = 3;

    public static readonly HashSet<string> Staff =
        ["winkelier", "barman", "receptionist", "loketmedewerker", "baliemedewerker", "bibliothecaris", "monteur", "kapper", "bakker", "knipklant", "agent", "apotheker"];

    public static readonly HashSet<string> Essential = ["counter", "bar", "altar", "carlift"];

    /// <summary>The footprint on the floor: across u and across v.</summary>
    public static (double Su, double Sv) Footprint(int face, double w, double d) => (face & 1) != 0 ? (d, w) : (w, d);

    public static Box RectOf(double u, double v, int face, double w, double d)
    {
        var (su, sv) = Footprint(face, w, d);
        return new Box(u - su / 2, u + su / 2, v - sv / 2, v + sv / 2);
    }

    /// <summary>The windows of the facade in the frame of the hall; a window inside the door gap belongs to the door.</summary>
    public static List<HallWindow> FacadeWindows(Box hall, double doorWidth, IReadOnlyList<FacadeWindow> windows, double doorC = 0)
    {
        var result = new List<HallWindow>();
        foreach (var w in windows)
        {
            var u = w.C - doorC;
            double a = Math.Max(hall.U0, u - w.W / 2), b = Math.Min(hall.U1, u + w.W / 2);
            if (b - a < 0.25) continue;
            if (doorWidth > 0 && a >= -doorWidth / 2 - 1e-6 && b <= doorWidth / 2 + 1e-6) continue;
            var sill = Math.Max(0, w.Y0);
            result.Add(new HallWindow(a, b, sill, w.Y1, sill < 0.6 && w.Y1 - w.Y0 > 1.6, hall.V0));
        }
        return result;
    }
}

internal readonly record struct HallWindow(double U0, double U1, double Sill, double Top, bool Shop, double V0);

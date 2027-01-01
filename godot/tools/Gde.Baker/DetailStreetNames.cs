using Gde.World;

namespace Gde.Baker;

/// <summary>
/// The street name plates on the corner facades (streetsigns.js): at both ends of every named road, unless the same name hangs
/// within 25 m. Where no facade runs along the street the name is painted on the road; those are not in the file. The roads are
/// taken in the order the game holds them (DetailMap.Roads): in the order of the script the plates are the same to the byte.
/// The script's order also hung on what its tile cache still held, so a few hundred plates sit on another corner of their street.
/// </summary>
internal sealed partial class DetailParts
{
    private readonly HashSet<(string, double, double)> _plates = [];

    private static (double Distance, double X, double Y, double NormalX, double NormalY)? Facade(DetailMap map, double x, double y,
        double ux, double uy, double cx, double cy, double plate)
    {
        const double search = 9, parallel = 0.85, shortest = 2.5;
        (double Distance, double X, double Y, double NormalX, double NormalY)? best = null;
        foreach (var building in map.BuildingShapesNear(x, y, search))
        {
            var p = building.Points;
            for (var i = 0; i + 1 < p.Length; i++)
            {
                double ax = p[i].X, ay = p[i].Y, ex = p[i + 1].X - ax, ey = p[i + 1].Y - ay, length = JsMath.Hypot(ex, ey);
                if (length < Math.Max(shortest, plate) || Math.Abs((ex * ux + ey * uy) / length) < parallel) continue;
                var d = Math.Sqrt(DetailMap.SegmentDistance2(x, y, p[i], p[i + 1]));
                if (d > search || (best is { } b && d >= b.Distance)) continue;
                // keep the plate away from the wall's corners
                var t = ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey);
                var margin = Math.Min(0.5, (plate / 2 + 0.25) / length);
                var at = Math.Min(1 - margin, Math.Max(margin, Math.Min(1, Math.Max(0, t))));
                double mx = ax + ex * at, my = ay + ey * at, nx = -ey / length, ny = ex / length;
                if (DetailMap.Inside(mx + nx * 0.3, my + ny * 0.3, p)) { nx = -nx; ny = -ny; }
                // the facade must face the street, not a back yard
                if ((cx - mx) * nx + (cy - my) * ny <= 0) continue;
                best = (d, mx, my, nx, ny);
            }
        }
        return best;
    }

    private void StreetNames(DetailMap map, Func<double, double, bool> inside)
    {
        const double dedupe = 25, along = 4, roadInset = 7;
        var byName = new Dictionary<string, List<(double X, double Y)>>();
        foreach (var road in map.Roads())
        {
            var p = road.Points;
            if (road.Name.Length == 0 || p.Length < 2 || road.Raised || road.Z is not null || road.Kind is "foot" or "cycle") continue;
            foreach (var (a, b) in (ReadOnlySpan<(Point, Point)>)[(p[0], p[1]), (p[^1], p[^2])])
            {
                double dx = b.X - a.X, dy = b.Y - a.Y, length = JsMath.Hypot(dx, dy);
                if (length < roadInset * 1.5) continue;
                double ux = dx / length, uy = dy / length, half = (road.Width != 0 ? road.Width : 6) / 2;
                double kx = a.X + ux * along - uy * (half + 1.5), ky = a.Y + uy * along + ux * (half + 1.5);
                if (!byName.TryGetValue(road.Name, out var same)) byName[road.Name] = same = [];
                if (same.Any(s => JsMath.Hypot(s.X - kx, s.Y - ky) < dedupe)) continue;
                var facade = Facade(map, kx, ky, ux, uy, a.X + ux * along, a.Y + uy * along, PlateWidth(road.Name));
                if (facade is not { } f || !(f.Distance < half + 6))
                {
                    same.Add((a.X + ux * roadInset, a.Y + uy * roadInset));
                    continue;
                }
                same.Add((f.X, f.Y));
                if (inside(f.X, f.Y) && _plates.Add((road.Name, JsMath.Round(f.X / 5), JsMath.Round(f.Y / 5))))
                    Plate(road.Name, f.X, f.Y, f.NormalX, f.NormalY);
            }
        }
    }

    private static double PlateWidth(string name) => Math.Min(3.2, 0.15 * name.Length + 0.25);

    private void Plate(string name, double x, double y, double nx, double ny)
    {
        var width = PlateWidth(name);
        double tx = -ny, ty = nx;
        P At(int side, double z) => new(x + nx * 0.05 + tx * side * (width / 2), z, y + ny * 0.05 + ty * side * (width / 2));
        // wound so that the face looks away from the wall
        Quad(Small, OnGround, At(1, 2.72), At(-1, 2.72), At(-1, 3.08), At(1, 3.08), FromHex(0x1f3f8f));
        Sign(x + nx * 0.07, y + ny * 0.07, 2.9, nx, ny, 0.215, width - 0.11, 0xffffff, name);
        Count("streetPlates");
    }
}

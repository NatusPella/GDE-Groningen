namespace Gde.Moves;

/// <summary>
/// The station platforms as floors to walk on (game/js/perrons.js): strips with a middle line, a half width and the
/// height of the top. Only walkers ask; a car keeps to the ground.
/// </summary>
public sealed class PlatformFloors
{
    private const double Cell = 32;
    private readonly record struct Piece(double Ax, double Ay, double Aw, double Az, double Bx, double By, double Bw, double Bz);

    private readonly Dictionary<(int, int), List<Piece>> _cells = [];

    public PlatformFloors(IEnumerable<IReadOnlyList<(double X, double Y, double HalfWidth, double Top)>> platforms)
    {
        foreach (var points in platforms)
            for (var i = 1; i < points.Count; i++)
            {
                var ((ax, ay, aw, az), (bx, by, bw, bz)) = (points[i - 1], points[i]);
                var piece = new Piece(ax, ay, aw, az, bx, by, bw, bz);
                var wide = Math.Max(aw, bw);
                for (var x = Index(Math.Min(ax, bx) - wide); x <= Index(Math.Max(ax, bx) + wide); x++)
                for (var y = Index(Math.Min(ay, by) - wide); y <= Index(Math.Max(ay, by) + wide); y++)
                {
                    if (!_cells.TryGetValue((x, y), out var list)) _cells[(x, y)] = list = [];
                    list.Add(piece);
                }
            }
    }

    /// <summary>The top of the platform at this spot, or null beside it.</summary>
    public double? At(double x, double y)
    {
        if (!_cells.TryGetValue((Index(x), Index(y)), out var near)) return null;
        double? top = null;
        foreach (var p in near)
        {
            double dx = p.Bx - p.Ax, dy = p.By - p.Ay, l2 = dx * dx + dy * dy;
            var t = l2 > 1e-9 ? Math.Clamp(((x - p.Ax) * dx + (y - p.Ay) * dy) / l2, 0, 1) : 0;
            double ox = x - p.Ax - dx * t, oy = y - p.Ay - dy * t, half = p.Aw + (p.Bw - p.Aw) * t;
            if (ox * ox + oy * oy > half * half) continue;
            var z = p.Az + (p.Bz - p.Az) * t;
            top = top is { } have ? Math.Max(have, z) : z;
        }
        return top;
    }

    private static int Index(double v) => (int)Math.Floor(v / Cell);
}

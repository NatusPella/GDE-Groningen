using System.Text.Json;
using Gde.Baker.Interiors;

namespace Gde.Baker.Halls;

/// <summary>Which province or sea a point of the world lies in (game/js/regions.js regionAt, rdnew.js worldToWgs).</summary>
internal sealed class Regions
{
    private sealed class Ring
    {
        private readonly (double X, double Y)[] _points;
        private readonly double _x0 = double.MaxValue, _y0 = double.MaxValue, _x1 = double.MinValue, _y1 = double.MinValue;

        public Ring(IEnumerable<(double X, double Y)> points)
        {
            _points = points.ToArray();
            foreach (var p in _points)
                (_x0, _y0, _x1, _y1) = (Math.Min(_x0, p.X), Math.Min(_y0, p.Y), Math.Max(_x1, p.X), Math.Max(_y1, p.Y));
        }

        public bool Has(double x, double y)
        {
            if (x < _x0 || x > _x1 || y < _y0 || y > _y1) return false;
            var inside = false;
            for (int i = 0, j = _points.Length - 1; i < _points.Length; j = i++)
            {
                double xi = _points[i].X, yi = _points[i].Y, xj = _points[j].X, yj = _points[j].Y;
                if (yi > y != yj > y && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
            }
            return inside;
        }
    }

    private readonly Ring _outline, _sea;
    private readonly Ring[] _islands;

    /// <param name="global">The global block of index.json: outline and edge.coast.</param>
    public Regions(JsonElement global)
    {
        static (double X, double Y)[] Points(JsonElement e) => e.EnumerateArray().Select(p => (p[0].GetDouble(), p[1].GetDouble())).ToArray();
        _outline = new(global.GetProperty("outline").EnumerateArray().Select(Points).MaxBy(r => r.Length)!);

        // the longest chain of the coast pieces is the mainland, other long closed ones are islands
        var chains = global.GetProperty("edge").GetProperty("coast").EnumerateArray().Select(c => Points(c.GetProperty("pts")).ToList()).ToList();
        for (var merged = true; merged;)
        {
            merged = false;
            for (var i = 0; i < chains.Count && !merged; i++)
                for (var j = 0; j < chains.Count; j++)
                {
                    if (i == j || chains[i][^1] != chains[j][0]) continue;
                    chains[i].AddRange(chains[j].Skip(1));
                    chains.RemoveAt(j);
                    merged = true;
                    break;
                }
        }
        static double Length(List<(double X, double Y)> a) => Enumerable.Range(1, a.Count - 1).Sum(i => Js.Hypot(a[i].X - a[i - 1].X, a[i].Y - a[i - 1].Y));
        var sorted = chains.OrderByDescending(Length).ToList();
        _islands = sorted.Skip(1).Where(p => p[0] == p[^1] && Length(p) > 2000).Select(p => new Ring(p)).ToArray();

        // the sea: the mainland coast closed round the north of the map, and east where the data of the Dollard ends
        var coast = sorted[0];
        (double X, double Y) a = coast[0], b = coast[^1];
        var (east, west) = a.X >= b.X ? (a, b) : (b, a);
        var chain = a.X >= b.X ? coast : Enumerable.Reverse(coast).ToList();
        _sea = new(chain.Concat([(west.X - 30000, west.Y), (west.X - 30000, -80000), (east.X + 400, -80000), (east.X + 400, east.Y)]));
    }

    private const double Phi0 = 52.15517440, Lambda0 = 5.38720621;

    private static (double X, double Y) WgsToRd(double lat, double lon)
    {
        double dp = 0.36 * (lat - Phi0), dl = 0.36 * (lon - Lambda0);
        double dp2 = dp * dp, dp3 = dp2 * dp, dp4 = dp3 * dp;
        double dl2 = dl * dl, dl3 = dl2 * dl, dl4 = dl3 * dl;
        var x = 155000 + (190094.945 * dl + -11832.228 * dp * dl + -114.221 * dp2 * dl + -32.391 * dl3
            + -0.705 * dp + -2.340 * dp3 * dl + -0.608 * dp * dl3 + -0.008 * dl2 + 0.148 * dp2 * dl3);
        var y = 463000 + (309056.544 * dp + 3638.893 * dl2 + 73.077 * dp2 + -157.984 * dp * dl2
            + 59.788 * dp3 + 0.433 * dl + -6.439 * dp2 * dl2 + -0.032 * dp * dl + 0.092 * dl4 + -0.054 * dp * dl4);
        return (x, y);
    }

    private static (double Lat, double Lon) RdToWgsApprox(double x, double y)
    {
        double dx = (x - 155000) * 1e-5, dy = (y - 463000) * 1e-5;
        double dx2 = dx * dx, dx3 = dx2 * dx, dx4 = dx3 * dx, dx5 = dx4 * dx;
        double dy2 = dy * dy, dy3 = dy2 * dy, dy4 = dy3 * dy;
        var lat = Phi0 + (3235.65389 * dy + -32.58297 * dx2 + -0.24750 * dy2 + -0.84978 * dx2 * dy
            + -0.06550 * dy3 + -0.01709 * dx2 * dy2 + -0.00738 * dx + 0.00530 * dx4 + -0.00039 * dx2 * dy3
            + 0.00033 * dx4 * dy + -0.00012 * dx * dy) / 3600;
        var lon = Lambda0 + (5260.52916 * dx + 105.94684 * dx * dy + 2.45656 * dx * dy2 + -0.81885 * dx3
            + 0.05594 * dx * dy3 + -0.05607 * dx3 * dy + 0.01199 * dy + -0.00256 * dx3 * dy2
            + 0.00128 * dx * dy4 + 0.00022 * dy2 + -0.00022 * dx2 + 0.00026 * dx5) / 3600;
        return (lat, lon);
    }

    private static (double Lat, double Lon) WorldToWgs(double x, double y)
    {
        double rx = x + 233670, ry = 582075 - y;
        var (lat, lon) = RdToWgsApprox(rx, ry);
        for (var i = 0; i < 2; i++)
        {
            var (fx, fy) = WgsToRd(lat, lon);
            var (la, lo) = RdToWgsApprox(fx, fy);
            var (ta, to) = RdToWgsApprox(rx, ry);
            lat += ta - la;
            lon += to - lo;
        }
        return (lat, lon);
    }

    public string At(double x, double y)
    {
        var inside = _outline.Has(x, y);
        var (la, lo) = WorldToWgs(x, y);
        if (_sea.Has(x, y) && !_islands.Any(i => i.Has(x, y)))
        {
            if (lo > 7.0 && la < 53.31) return "dollard";
            if (lo > 6.78 && la < 53.5) return "eems";
            return la > 53.53 ? "noordzee" : "waddenzee";
        }
        if (inside) return "groningen";
        if (la > 53.4 && lo > 6.1) return la > 53.53 ? "noordzee" : "waddenzee";
        if (lo > 7.0 && la < 53.4) return "duitsland";
        return lo < 6.37 || la > 53.2 && lo < 6.45 ? "friesland" : "drenthe";
    }
}

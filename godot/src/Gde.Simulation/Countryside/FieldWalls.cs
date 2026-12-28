using Gde.Vehicles;

namespace Gde.Countryside;

/// <summary>
/// The fences round meadows and the hay bales as low obstacles (game/js/countrywalls.js, bales.js): a car and a walker
/// run into them, a jump clears them. The same pure function of parcel and day as what is drawn, so every player
/// collides with the same without a message. A bought parcel has a clean slate.
/// </summary>
public sealed class FieldWalls(Action<double, double, double, List<Parcel>> near, Func<int> day, Func<double, double, double> ground) : IWallSource
{
    public const double FenceHeight = 1.1, BaleHeight = 1.5, BaleRadius = 0.95, FenceInset = 0.8, FenceStep = 3.6;
    private const int MostPosts = 150, MostPerimeter = 520;

    private readonly Dictionary<long, Obstacle[]> _walls = [];
    private readonly List<Parcel> _parcels = [];
    private readonly List<(double X, double Y, double Angle)> _bales = [];
    private (int Day, int Stamp) _built;

    public Func<Parcel, bool>? Bought { get; set; }

    /// <summary>Changes when somebody buys or sells land.</summary>
    public Func<int>? Stamp { get; set; }

    public static bool Fenced(Parcel p)
    {
        if (p.Use != ParcelUse.Meadow || p.Area < 100 || p.Ring.Length < 3) return false;
        var around = 0.0;
        for (var i = 0; i < p.Ring.Length; i++)
        {
            var (a, b) = (p.Ring[i], p.Ring[(i + 1) % p.Ring.Length]);
            around += Math.Sqrt((a.X - b.X) * (a.X - b.X) + (a.Y - b.Y) * (a.Y - b.Y));
        }
        return around <= MostPerimeter && around / FenceStep <= MostPosts;
    }

    /// <summary>Where the fence stands at a corner: just inside the edge.</summary>
    public static (double X, double Y) FenceCorner(Parcel p, int i)
    {
        var (dx, dy) = (p.CentreX - p.Ring[i].X, p.CentreY - p.Ring[i].Y);
        var d = Math.Max(Math.Sqrt(dx * dx + dy * dy), 0.001);
        return (p.Ring[i].X + dx / d * FenceInset, p.Ring[i].Y + dy / d * FenceInset);
    }

    public int Walls(double x, double y, double radius, Span<Obstacle> found)
    {
        if (found.IsEmpty) return 0;
        var now = (day(), Stamp?.Invoke() ?? 0);
        if (now != _built)
        {
            _walls.Clear();
            _built = now;
        }
        near(x, y, radius + 2, _parcels);
        var count = 0;
        foreach (var parcel in _parcels)
        {
            if (!_walls.TryGetValue(parcel.Id, out var walls)) _walls[parcel.Id] = walls = Build(parcel, now.Item1);
            foreach (var w in walls)
            {
                if (Distance2(w, x, y) > (radius + w.Radius) * (radius + w.Radius)) continue;
                found[count++] = w;
                if (count == found.Length) return count;
            }
        }
        return count;
    }

    private Obstacle[] Build(Parcel p, int today)
    {
        if (Bought?.Invoke(p) == true) return [];
        var walls = new List<Obstacle>();
        if (Fenced(p))
            for (var i = 0; i < p.Ring.Length; i++)
            {
                var (ax, ay) = FenceCorner(p, i);
                var (bx, by) = FenceCorner(p, (i + 1) % p.Ring.Length);
                walls.Add(new Obstacle(ax, ay, bx, by, 0, ground((ax + bx) / 2, (ay + by) / 2) + FenceHeight));
            }
        Fields.Bales(p, today, _bales);
        foreach (var bale in _bales) walls.Add(Obstacle.Circle(bale.X, bale.Y, BaleRadius, ground(bale.X, bale.Y) + BaleHeight));
        return [.. walls];
    }

    private static double Distance2(in Obstacle w, double x, double y)
    {
        double dx = w.Bx - w.Ax, dy = w.By - w.Ay;
        var length = dx * dx + dy * dy;
        var t = length <= 0 ? 0 : Math.Clamp(((x - w.Ax) * dx + (y - w.Ay) * dy) / length, 0, 1);
        double ex = x - w.Ax - dx * t, ey = y - w.Ay - dy * t;
        return ex * ex + ey * ey;
    }
}

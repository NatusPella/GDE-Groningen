using Gde.Core;
using Gde.World;

namespace Gde.Traffic;

public enum PolderKind : byte { Tractor, Cyclist, Quad, Car }

/// <summary>A slow road user on a road in the polder.</summary>
public readonly record struct PolderVehicle(long Id, PolderKind Kind, int Variant, double X, double Y, double Heading, double Speed);

/// <summary>
/// The quiet traffic of the Ommeland (game/js/countrylife.js),: some roads have a tractor, cyclist, quad or
/// car that drives to and fro. Which roads and where follows from the road and the world clock, so every player sees the same.
/// </summary>
public sealed class PolderRoad
{
    private const double Pause = 4, Shortest = 150, Side = 1.1, Bend = 7;
    private readonly Point[] _points;
    private readonly double[] _along;
    // the two lanes, at the distances of the road itself
    private readonly double[] _outX, _outY, _backX, _backY;
    private readonly ulong _seed;

    public double Length => _along[^1];
    public Point Start => _points[0];
    public Point End => _points[^1];

    /// <summary>The road comes within <paramref name="reach"/> of the spot (by its box).</summary>
    public bool Passes(double x, double y, double reach) => x > _minX - reach && x < _maxX + reach && y > _minY - reach && y < _maxY + reach;

    private readonly double _minX, _maxX, _minY, _maxY;

    /// <summary>A country road of 60 km/h or more all the way: wide machines keep off village streets.</summary>
    public bool Rural { get; }
    private const double RuralSpeed = 15;

    private PolderRoad(List<Point> points, bool rural)
    {
        Rural = rural;
        _points = [.. points];
        (_minX, _maxX, _minY, _maxY) = (_points.Min(p => p.X), _points.Max(p => p.X), _points.Min(p => p.Y), _points.Max(p => p.Y));
        _along = new double[_points.Length];
        for (var i = 1; i < _points.Length; i++)
            _along[i] = _along[i - 1] + Math.Sqrt(Square(_points[i].X - _points[i - 1].X) + Square(_points[i].Y - _points[i - 1].Y));
        (_outX, _outY) = Lane(Side);
        (_backX, _backY) = Lane(-Side);
        _seed = Mix((ulong)(long)Math.Round(_points[0].X * 7 + _points[^1].X) ^ (Mix((ulong)(long)Math.Round(_points[0].Y * 7 + _points[^1].Y)) << 1));
    }

    private static double Square(double v) => v * v;

    private (double[] X, double[] Y) Lane(double side)
    {
        double[] x = new double[_points.Length], y = new double[_points.Length];
        for (var i = 0; i < _points.Length; i++)
        {
            var into = Direction(Math.Max(1, i));
            var onward = Direction(Math.Min(_points.Length - 1, i + 1));
            (x[i], y[i]) = Bends.Miter(_points[i].X, _points[i].Y, into.X, into.Y, onward.X, onward.Y, side);
        }
        return (x, y);
    }

    private (double X, double Y) Direction(int i)
    {
        var (a, b) = (_points[i - 1], _points[i]);
        var span = Math.Max(1e-6, _along[i] - _along[i - 1]);
        return ((b.X - a.X) / span, (b.Y - a.Y) / span);
    }

    private static ulong Mix(ulong v)
    {
        unchecked
        {
            v = (v ^ (v >> 30)) * 0xbf58476d1ce4e5b9;
            v = (v ^ (v >> 27)) * 0x94d049bb133111eb;
            return v ^ (v >> 31);
        }
    }

    private double Roll(int what) => Mix(_seed + (ulong)what) % 100000 / 100000.0;

    /// <summary>The country roads of a tile, its NAV rows chained: cars may drive there, no highway, no bridge, and both ways: these drive to and fro.</summary>
    public static List<PolderRoad> From(IReadOnlyList<NavRow> rows, int tileI, int tileJ)
    {
        var roads = new List<PolderRoad>();
        var chain = new List<Point>();
        var road = int.MinValue;
        var bridge = false;
        var rural = true;
        void Close()
        {
            if (chain.Count > 1 && !bridge && new PolderRoad(chain, rural) is { Length: >= Shortest } done) roads.Add(done);
            chain.Clear();
            bridge = false;
            rural = true;
        }
        foreach (var row in rows)
        {
            // a row on the edge is stored in both tiles; it belongs to the one its middle lies in
            if (!row.Access.HasFlag(Access.Car) || row.CyclePath || row.Rank > 2 || row.OneWay
                || WorldIndex.TileOf((row.A.X + row.B.X) / 2, (row.A.Y + row.B.Y) / 2) != (tileI, tileJ)) continue;
            var a = new Point(row.A.X, row.A.Y);
            if (row.Road != road || chain.Count == 0 || Math.Abs(chain[^1].X - a.X) > 0.5 || Math.Abs(chain[^1].Y - a.Y) > 0.5)
            {
                Close();
                chain.Add(a);
                road = row.Road;
            }
            chain.Add(new Point(row.B.X, row.B.Y));
            bridge |= row.Bridge;
            rural &= row.SpeedMps >= RuralSpeed;
        }
        Close();
        return roads;
    }

    /// <summary>The road user of this road at a second of the world clock; null on a road nobody uses.</summary>
    public PolderVehicle? At(double seconds)
    {
        if (Roll(1) >= Math.Min(0.45, Length / 1500)) return null;
        var pick = Roll(2);
        var kind = pick < 0.4 && Rural ? PolderKind.Tractor : pick < 0.68 ? PolderKind.Cyclist : pick < 0.76 ? PolderKind.Quad : PolderKind.Car;
        var speed = kind switch
        {
            PolderKind.Tractor => 6 + 3 * Roll(3),
            PolderKind.Cyclist => 4 + 1.8 * Roll(3),
            PolderKind.Quad => 8 + 4 * Roll(3),
            _ => 11 + 4 * Roll(3),
        };
        var one = Length / speed + Pause;
        var t = (seconds + Roll(4) * 2 * one) % (2 * one);
        var back = t >= one;
        if (back) t -= one;
        var driven = Math.Min(Length, t * speed);
        var s = back ? Length - driven : driven;
        // on the right-hand side; y runs south
        var (x, y, dx, dy) = Bends.Smooth(_along, back ? _backX : _outX, back ? _backY : _outY, s, Bend);
        if (back) (dx, dy) = (-dx, -dy);
        var heading = Math.Atan2(dy, dx);
        // at the end it turns round to the left, to the lane for the way back
        if (t > Length / speed)
        {
            var turn = Math.PI * Math.Min(1, (t * speed - Length) / (speed * Pause));
            var (cos, sin) = (Math.Cos(turn), Math.Sin(turn));
            var (cx, cy) = back ? (_points[0].X, _points[0].Y) : (_points[^1].X, _points[^1].Y);
            var (rx, ry) = (x - cx, y - cy);
            // the offset from the end of the road turns half round: right side becomes the other side
            (x, y) = (cx + rx * cos + ry * sin, cy - rx * sin + ry * cos);
            heading -= turn;
        }
        return new PolderVehicle((long)(_seed >> 2), kind, (int)(_seed % 100000), x, y, heading, driven < Length ? speed : 0);
    }
}

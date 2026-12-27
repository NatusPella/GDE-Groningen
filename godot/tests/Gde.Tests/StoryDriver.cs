using Gde.Terrain;
using Gde.Vehicles;
using Gde.World;
using Surface = Gde.Vehicles.Surface;

namespace Gde.Tests;

/// <summary>Steers the playthrough bot: roads for the long haul, the grid for the rest, reversing when stuck. For tests only.</summary>
public sealed class StoryDriver(TerrainWorld terrain)
{
    private static ProvinceRouter? _router;
    private readonly StoryNav _nav = new(terrain);
    private List<(double X, double Y)> _path = [];
    private double _toX, _toY, _bestLeft = double.MaxValue;
    private int _at, _still, _reverse, _stuck;
    private long _vehicle;

    public readonly record struct Aim(double X, double Y, double Speed, bool Reverse, double Steer);

    public Aim? Next(Vehicle v, double x, double y, double arrive)
    {
        var left = Math.Sqrt((x - v.X) * (x - v.X) + (y - v.Y) * (y - v.Y));
        if (left < Math.Min(arrive * 0.8, 6)) return null;
        if (_vehicle != v.Id.Value || Math.Abs(x - _toX) + Math.Abs(y - _toY) > 12 || _path.Count == 0) Plan(v, x, y, arrive);
        if (_reverse > 0)
        {
            _reverse--;
            if (_reverse == 0) Plan(v, x, y, arrive);
            return new Aim(0, 0, 0, true, _stuck % 2 == 0 ? 0.8 : -0.8);
        }
        var boat = v.Spec.Family == VehicleFamily.Boat;
        // a boat looks further ahead: the grid path zigzags and water has no lanes
        // a long vehicle circles around a point that lies inside its turn: it takes the next one sooner
        var reach = Math.Max(5, v.Spec.Length * 1.6);
        while (_at < _path.Count - 1 && Near(v, _path[_at], Math.Max(boat ? 9 : reach, Math.Abs(v.Speed) * 0.7))) _at++;
        if (_path.Count == 0) return null;
        var (px, py) = _path[_at];
        var remaining = Math.Sqrt((px - v.X) * (px - v.X) + (py - v.Y) * (py - v.Y)) + (_path.Count - _at);
        if (remaining < _bestLeft - 1) (_bestLeft, _still) = (remaining, 0);
        else if (++_still > 150)
        {
            (_still, _reverse, _bestLeft) = (0, 45, double.MaxValue);
            _stuck++;
        }
        if (_at == _path.Count - 1 && Near(v, _path[_at], 4)) return null;
        var corner = !boat && _at + 3 < _path.Count && Bend(v, _path[_at], _path[_at + 3]) > 0.5;
        var speed = corner ? 6 : Math.Clamp(left * 0.4, 4, 16);
        // by the water a car goes slowly enough to bounce off the quay instead of going over it (above 9 m/s it sinks)
        if (!boat && ByWater(v)) speed = Math.Min(speed, 8);
        return new Aim(px, py, speed, false, 0);
    }

    private bool ByWater(Vehicle v)
    {
        for (var ahead = 4.0; ahead <= 24; ahead += 4)
            for (var side = -6.0; side <= 6; side += 3)
            {
                double c = Math.Cos(v.Heading), n = Math.Sin(v.Heading);
                if (terrain.SurfaceAt(v.X + c * ahead - n * side, v.Y + n * ahead + c * side) is Surface.Water or Surface.OpenWater) return true;
            }
        return false;
    }

    private static double Bend(Vehicle v, (double X, double Y) a, (double X, double Y) b) =>
        Math.Abs(Math.IEEERemainder(Math.Atan2(b.Y - a.Y, b.X - a.X) - Math.Atan2(a.Y - v.Y, a.X - v.X), Math.PI * 2));

    private static bool Near(Vehicle v, (double X, double Y) p, double reach) => (p.X - v.X) * (p.X - v.X) + (p.Y - v.Y) * (p.Y - v.Y) < reach * reach;

    private void Plan(Vehicle v, double x, double y, double arrive)
    {
        if (_vehicle != v.Id.Value) _stuck = 0;
        (_vehicle, _toX, _toY, _at, _still, _bestLeft) = (v.Id.Value, x, y, 0, 0, double.MaxValue);
        var mode = v.Spec.Family == VehicleFamily.Boat ? StoryNavMode.Boat : StoryNavMode.Car;
        var cell = mode == StoryNavMode.Boat ? 4.0 : 2.0;
        var distance = Math.Sqrt((x - v.X) * (x - v.X) + (y - v.Y) * (y - v.Y));
        var from = (v.X, v.Y);
        _path = [];
        // every other time it got stuck, the grid alone: the road router may want a turn this vehicle cannot make
        // (over a long way the grid alone takes minutes to plan and finds nothing)
        if (mode == StoryNavMode.Car && distance > 300 && (distance > 1500 || _stuck % 4 < 2))
        {
            _router ??= ProvinceRouter.Load(WorldIndex.Open(Check.World()));
            if (_router.Find(new(v.X, v.Y), new(x, y), TravelMode.Car) is { } route)
            {
                // points every few metres, so that the car keeps to the road
                for (var i = 1; i < route.Points.Count; i++)
                {
                    var (a, b) = (route.Points[i - 1], route.Points[i]);
                    var length = Math.Sqrt((b.X - a.X) * (b.X - a.X) + (b.Y - a.Y) * (b.Y - a.Y));
                    for (var d = 0.0; d < length; d += 4) _path.Add((a.X + (b.X - a.X) * d / length, a.Y + (b.Y - a.Y) * d / length));
                }
                if (_path.Count > 0) from = _path[^1];
            }
        }
        if (mode == StoryNavMode.Boat && distance > 1200) cell = 10;
        // what got stuck before: another grid finds another way out
        if (mode == StoryNavMode.Boat && _stuck % 3 == 1) cell = 5;
        _nav.Margin = mode == StoryNavMode.Boat ? _stuck % 3 == 2 ? 10 : _stuck % 3 == 1 ? 7 : 4 : 0;
        var found = _nav.Find(from.X, from.Y, x, y, Math.Max(3, arrive * 0.7), mode, cell, 0, 3_000_000);
        _nav.Margin = 0;
        found ??= _nav.Find(from.X, from.Y, x, y, Math.Max(3, arrive * 0.7), mode, cell, 0, 3_000_000);
        if (found is { } last) _path.AddRange(last);
        else if (_path.Count == 0) _path.Add((x, y));
    }
}

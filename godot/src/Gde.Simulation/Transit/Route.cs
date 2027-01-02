using System.Text.Json;
using Gde.Core;

namespace Gde.Transit;

/// <summary>A polyline with distances along it, in the world frame.</summary>
public sealed class Route
{
    private readonly double[] _x, _y, _along;

    public Route(IReadOnlyList<(double X, double Y)> points)
    {
        var clean = new List<(double X, double Y)>();
        foreach (var p in points)
            if (clean.Count == 0 || Distance(p, clean[^1]) > 0.5) clean.Add(p);
        if (clean.Count < 2) throw new ArgumentException("a route needs two points");
        _x = [.. clean.Select(p => p.X)];
        _y = [.. clean.Select(p => p.Y)];
        _along = new double[clean.Count];
        for (var i = 1; i < clean.Count; i++) _along[i] = _along[i - 1] + Distance(clean[i], clean[i - 1]);
    }

    private static double Distance((double X, double Y) a, (double X, double Y) b) => Math.Sqrt((a.X - b.X) * (a.X - b.X) + (a.Y - b.Y) * (a.Y - b.Y));

    public double Length => _along[^1];
    public IEnumerable<(double X, double Y)> Points => _x.Zip(_y, static (x, y) => (x, y));

    /// <summary>The same track the other way round.</summary>
    public Route Reversed() => new([.. _x.Zip(_y, static (x, y) => (x, y)).Reverse()]);
    public bool Loop => Distance((_x[0], _y[0]), (_x[^1], _y[^1])) < 150;

    /// <param name="bend">Above 0: corners as curves, smoothed over this distance either side (<see cref="Gde.World.Bends"/>).</param>
    public (WorldPos Position, double Heading) At(double s, double bend = 0)
    {
        s = Math.Clamp(s, 0, Length);
        if (bend > 0)
        {
            var (x, y, dx, dy) = Gde.World.Bends.Smooth(_along, _x, _y, s, bend);
            return (new WorldPos(x, y), Math.Atan2(dy, dx));
        }
        int low = 0, high = _along.Length - 1;
        while (high - low > 1)
        {
            var mid = (low + high) >> 1;
            if (_along[mid] <= s) low = mid;
            else high = mid;
        }
        var span = _along[high] - _along[low];
        var t = span > 0 ? (s - _along[low]) / span : 0;
        return (new WorldPos(_x[low] + (_x[high] - _x[low]) * t, _y[low] + (_y[high] - _y[low]) * t), Math.Atan2(_y[high] - _y[low], _x[high] - _x[low]));
    }

    /// <summary>Distance along the route of the nearest point, and how far off the route it is.</summary>
    public (double Along, double Off) Project(double x, double y)
    {
        double best = double.MaxValue, along = 0;
        for (var i = 0; i < _x.Length - 1; i++)
        {
            double vx = _x[i + 1] - _x[i], vy = _y[i + 1] - _y[i], l2 = vx * vx + vy * vy;
            var t = l2 > 0 ? Math.Clamp(((x - _x[i]) * vx + (y - _y[i]) * vy) / l2, 0, 1) : 0;
            var d = Math.Sqrt(Math.Pow(x - _x[i] - vx * t, 2) + Math.Pow(y - _y[i] - vy * t, 2));
            if (d < best) (best, along) = (d, _along[i] + Math.Sqrt(l2) * t);
        }
        return (along, best);
    }
}

/// <summary>Where a scheduled bus or boat is now.</summary>
/// <param name="Along">Metres along the route.</param>
/// <param name="Live">This is where the bus really is now (<see cref="LiveBuses"/>).</param>
public readonly record struct ServiceVehicle(int Run, int Direction, WorldPos Position, double Heading, bool AtStop, int Stop,
    double Along = 0, bool Live = false);

/// <summary>
/// A line with stops that leaves every <see cref="Interval"/> day seconds (game/js/scheduledline.js and
/// busservice.js). Positions are a pure function of the day second, so nothing is simulated or sent around.
/// </summary>
public sealed class ServiceLine
{
    private const double DaySeconds = Gde.Environment.DayClock.DaySeconds;
    private const double MergeStops = 30;

    private readonly double[] _stops;

    public string Id { get; }
    public string Ref { get; }
    public Route Route { get; }
    public double Speed { get; }
    public double Dwell { get; }
    public double Interval { get; }
    public double First { get; }
    public IReadOnlyList<double> Stops => _stops;
    public double TripSeconds { get; }

    public ServiceLine(string id, string reference, Route route, IEnumerable<double> stops, double speed = 8.5, double dwell = 9, double interval = 0, double first = 0)
    {
        (Id, Ref, Route, Speed, Dwell, First) = (id, reference, route, speed, dwell, first);
        var list = new List<double>();
        foreach (var s in stops.Order())
            if (list.Count == 0 || s - list[^1] > MergeStops) list.Add(s);
        if (list.Count < 2) list = [0, route.Length];
        _stops = [.. list];
        // about a kilometre per minute, never more often than every ten minutes
        Interval = interval > 0 ? interval : Math.Max(600, Math.Round(route.Length / 1000) * 60 + 600);
        TripSeconds = (_stops[^1] - _stops[0]) / speed + dwell * (_stops.Length - 1);
    }

    /// <summary>The real departures of this line; null drives the own interval.</summary>
    public LineSchedule? Schedule { get; set; }

    /// <summary>The line number shown with an invented name, stable per number.</summary>
    public TextKey Name
    {
        get
        {
            uint h = 0;
            foreach (var c in Ref) h = h * 31 + c;
            return new TextKey($"transit.bus.name.{h % 12}");
        }
    }

    public double Departure(int run) => First + run * Interval;

    /// <summary>The next run from the first stop at or after this day second; it may be tomorrow.</summary>
    public (int Run, double At) NextDeparture(double daySeconds)
    {
        var run = daySeconds <= First ? 0 : (int)Math.Ceiling((daySeconds - First) / Interval);
        return Departure(run) < DaySeconds ? (run, Departure(run)) : (0, First + DaySeconds);
    }

    private ServiceVehicle Place(int run, int direction, double elapsed)
    {
        var n = _stops.Length;
        double t = 0;
        for (var k = 0; k < n - 1; k++)
        {
            var from = direction > 0 ? k : n - 1 - k;
            var to = from + direction;
            if (elapsed < t + Dwell) return Make(run, direction, _stops[from], true, from);
            t += Dwell;
            var drive = Math.Abs(_stops[to] - _stops[from]) / Speed;
            if (elapsed < t + drive) return Make(run, direction, _stops[from] + direction * (elapsed - t) * Speed, false, to);
            t += drive;
        }
        var last = direction > 0 ? n - 1 : 0;
        return Make(run, direction, _stops[last], true, last);
    }

    private ServiceVehicle Make(int run, int direction, double s, bool atStop, int stop)
    {
        var (position, heading) = Route.At(s, 9);
        return new ServiceVehicle(run, direction, position, direction > 0 ? heading : heading + Math.PI, atStop, stop, s);
    }

    /// <summary>Fills <paramref name="vehicles"/> with what drives now. A line that is not a loop runs both ways.</summary>
    public int Active(double daySeconds, Span<ServiceVehicle> vehicles)
    {
        if (Schedule is { } schedule) return Scheduled(schedule, daySeconds, vehicles);
        var count = 0;
        var runsPerDay = (int)Math.Ceiling((DaySeconds - First) / Interval);
        for (var run = 0; run < runsPerDay; run++)
        {
            var elapsed = daySeconds - Departure(run);
            if (elapsed < 0) elapsed += DaySeconds; // left yesterday
            if (elapsed > TripSeconds + Dwell) continue;
            if (count < vehicles.Length) vehicles[count++] = Place(run, 1, elapsed);
            if (!Route.Loop && count < vehicles.Length) vehicles[count++] = Place(run, -1, elapsed);
        }
        return count;
    }

    // a long line is under way for more than a day: the trips of earlier days are still driving
    private int Scheduled(LineSchedule schedule, double daySeconds, Span<ServiceVehicle> vehicles)
    {
        var count = 0;
        var busy = TripSeconds + Dwell;
        for (var back = 0; back * DaySeconds - DaySeconds < busy; back++)
        {
            var day = schedule.Day - back;
            var id = (day % 8 + 8) % 8 * LineSchedule.DayFactor;
            for (var direction = 1; direction >= -1; direction -= 2)
            {
                if (direction < 0 && Route.Loop) continue;
                var list = schedule.Departures(day, direction);
                var found = Array.BinarySearch(list, daySeconds + back * DaySeconds - busy);
                for (var run = found < 0 ? ~found : found; run < list.Length && count < vehicles.Length; run++)
                {
                    var elapsed = daySeconds + back * DaySeconds - list[run];
                    if (elapsed < 0) break;
                    vehicles[count++] = Place(id + run, direction, elapsed);
                }
            }
        }
        return count;
    }

    /// <summary>Seconds until a vehicle of this line is next at a stop, going forward.</summary>
    public double SecondsUntil(int stop, double daySeconds)
    {
        var offset = (_stops[stop] - _stops[0]) / Speed + Dwell * stop;
        var best = double.MaxValue;
        if (Schedule is { } schedule)
        {
            // going forward; today and tomorrow, or a trip of an earlier day that still has to pass
            for (var shift = -(int)(offset / DaySeconds) - 1; shift <= 1; shift++)
                foreach (var at in schedule.Departures(schedule.Day + shift, 1))
                {
                    var wait = at + shift * DaySeconds + offset - daySeconds;
                    if (wait >= 0 && wait < best) best = wait;
                }
            return best;
        }
        var runsPerDay = (int)Math.Ceiling((DaySeconds - First) / Interval);
        for (var run = 0; run < runsPerDay; run++)
        {
            var wait = DayClockWrap(Departure(run) + offset - daySeconds);
            if (wait < best) best = wait;
        }
        return best;
    }

    private static double DayClockWrap(double seconds) => Gde.Environment.DayClock.Wrap(seconds, DaySeconds);

    /// <summary>Bus lines of a built world (provincie-bus.json). Coaches running across the country are left out.</summary>
    public static List<ServiceLine> LoadBusLines(string json)
    {
        using var document = JsonDocument.Parse(json);
        var lines = new List<ServiceLine>();
        foreach (var raw in document.RootElement.GetProperty("bus").EnumerateArray())
        {
            string Text(string name) => raw.TryGetProperty(name, out var v) ? v.ToString() : "";
            var words = $"{Text("name")} {Text("from")} {Text("to")}".ToLowerInvariant();
            if (words.Contains("flixbus") || words.Contains("eurolines") || words.Split(' ').Contains("zob")) continue;
            var points = raw.GetProperty("pts").EnumerateArray().Select(p => (p[0].GetDouble(), p[1].GetDouble())).ToList();
            if (points.Distinct().Count() < 2) continue;
            var route = new Route(points);
            if (route.Length is < 400 or > 70000) continue;
            var stops = new List<double>();
            if (raw.TryGetProperty("stops", out var list))
                foreach (var stop in list.EnumerateArray())
                {
                    var (along, off) = route.Project(stop.GetProperty("x").GetDouble(), stop.GetProperty("y").GetDouble());
                    if (off <= 60) stops.Add(along);
                }
            lines.Add(new ServiceLine(Text("id"), Text("ref"), route, stops));
        }
        return lines;
    }
}

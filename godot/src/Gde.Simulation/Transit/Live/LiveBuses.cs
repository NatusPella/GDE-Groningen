namespace Gde.Transit;

/// <summary>Live positions that replace the timetable of a line.</summary>
public interface ILiveBuses
{
    bool Covers(int line);

    /// <summary>The buses of a line now; their run numbers are negative.</summary>
    int Of(int line, Span<ServiceVehicle> vehicles);
}

/// <summary>
/// Puts the positions of the feed on the game's own lines and lets them drive on between two answers, never
/// backwards (game/js/livebussen.js and buslive.js). A bus without a known direction does not count yet.
/// </summary>
public sealed class LiveBuses : ILiveBuses
{
    private const double MatchReach = 35, Moved = 12, MaxSpeed = 22, Jump = 600, CatchUp = 0.5, CatchUpMin = 3, StopReach = 15;
    private const long Extrapolate = 150_000;
    /// <summary>Live: the last spot of the feed is no older than this and the bus shown is this close to where it should be.</summary>
    public const long LiveAge = 135_000;
    public const double LiveMargin = 60;
    private const int MaxVehicles = 300;

    private sealed class Bus
    {
        public int Line, Direction, Run;
        public readonly List<(double S, long At, double X, double Y)> Spots = [];
        public double Speed, ShownS = double.NaN;
        public long ShownAt;
    }

    private readonly IReadOnlyList<ServiceLine> _lines;
    private readonly Func<long> _now;
    private readonly Dictionary<string, Bus> _buses = [];
    private readonly Dictionary<string, List<int>> _byNumber = [];
    private readonly Bus[][] _perLine;
    private int _nextRun = -1;

    public LiveBuses(IReadOnlyList<ServiceLine> lines, Func<long> now)
    {
        (_lines, _now) = (lines, now);
        _perLine = new Bus[lines.Count][];
        Array.Fill(_perLine, []);
        for (var i = 0; i < lines.Count; i++)
        {
            var key = Ref(lines[i].Ref);
            if (!_byNumber.TryGetValue(key, out var list)) _byNumber[key] = list = [];
            list.Add(i);
        }
    }

    private static string Ref(string reference) => int.TryParse(reference, out var n) ? n.ToString() : reference.Trim().ToUpperInvariant();

    /// <summary>Buses on a line with a known direction.</summary>
    public int Count { get; private set; }

    public bool Covers(int line) => _perLine[line].Length > 0;

    public void Clear()
    {
        _buses.Clear();
        Array.Fill(_perLine, []);
        Count = 0;
    }

    /// <summary>False for a damaged file or one without vehicles at all.</summary>
    public bool Read(byte[] data)
    {
        VehicleFeed feed;
        try
        {
            feed = GtfsReader.Vehicles(data);
        }
        catch (InvalidDataException)
        {
            return false;
        }
        var now = _now();
        var seen = new HashSet<string>();
        var taken = 0;
        foreach (var v in feed.Vehicles)
        {
            // only round the province of Groningen
            if (v.Lat is < 52.95 or > 53.50 || v.Lon is < 6.05 or > 7.30 || taken++ >= MaxVehicles) continue;
            Take(v, feed.HeaderStamp, now, seen);
        }
        foreach (var gone in _buses.Keys.Where(k => !seen.Contains(k)).ToArray()) _buses.Remove(gone);
        Index();
        return feed.HeaderStamp > 0 || feed.Vehicles.Count > 0;
    }

    private void Take(FeedVehicle v, long header, long now, HashSet<string> seen)
    {
        var at = Terrain.FuelStations.ToWorld(v.Lat, v.Lon);
        var age = header > 0 && v.Stamp > 0 ? Math.Clamp(header - v.Stamp, 0, 120) * 1000 : 0;
        var stamp = now - age;
        _buses.TryGetValue(v.Id, out var bus);
        var candidates = new List<(int Line, double S, double Off)>();
        foreach (var number in v.Numbers)
            if (_byNumber.TryGetValue(Ref(number), out var lines))
                foreach (var l in lines)
                {
                    var (s, off) = _lines[l].Route.Project(at.X, at.Y);
                    if (off <= MatchReach) candidates.Add((l, s, off));
                }
        if (candidates.Count == 0) return;
        seen.Add(v.Id);
        if (bus is not null && stamp <= bus.Spots[^1].At) return;

        // the line it made the most headway on since the last spot; driving forward wins
        (int Line, double S, double Off)? chosen = null;
        var direction = 0;
        var score = double.NegativeInfinity;
        if (bus is not null)
            foreach (var c in candidates)
            {
                var (s0, off) = _lines[c.Line].Route.Project(bus.Spots[^1].X, bus.Spots[^1].Y);
                if (off > MatchReach || Math.Abs(c.S - s0) < Moved) continue;
                var value = (c.S > s0 ? 1000 : 0) - c.Off;
                if (value > score) (chosen, direction, score) = (c, Math.Sign(c.S - s0), value);
            }
        // standing still: the same line and direction
        if (chosen is null && bus is { Direction: not 0 })
            foreach (var c in candidates)
                if (c.Line == bus.Line) (chosen, direction) = (c, bus.Direction);

        if (chosen is null)
        {
            var first = candidates.MinBy(c => c.Off);
            bus = _buses[v.Id] = new Bus { Line = first.Line, Run = bus?.Run ?? _nextRun-- };
            bus.Spots.Add((first.S, stamp, at.X, at.Y));
            return;
        }
        var (line, along, _) = chosen.Value;
        if (bus is null || bus.Line != line)
        {
            var fresh = new Bus { Line = line, Run = bus?.Run ?? _nextRun-- };
            foreach (var p in bus?.Spots ?? []) fresh.Spots.Add((_lines[line].Route.Project(p.X, p.Y).Along, p.At, p.X, p.Y));
            bus = _buses[v.Id] = fresh;
        }
        bus.Direction = direction;
        bus.Spots.Add((along, stamp, at.X, at.Y));
        if (bus.Spots.Count > 3) bus.Spots.RemoveAt(0);
        var (from, to) = (bus.Spots[0], bus.Spots[^1]);
        var seconds = (to.At - from.At) / 1000.0;
        bus.Speed = seconds > 5 ? Math.Clamp((to.S - from.S) * direction / seconds, 0, MaxSpeed) : 0;
    }

    private void Index()
    {
        Count = 0;
        var lists = new List<Bus>?[_lines.Count];
        foreach (var bus in _buses.Values)
        {
            if (bus.Direction == 0) continue;
            (lists[bus.Line] ??= []).Add(bus);
            Count++;
        }
        for (var i = 0; i < _lines.Count; i++) _perLine[i] = lists[i]?.ToArray() ?? [];
    }

    public int Of(int line, Span<ServiceVehicle> vehicles)
    {
        var now = _now();
        var service = _lines[line];
        var count = 0;
        foreach (var bus in _perLine[line])
        {
            var (s0, t0, _, _) = bus.Spots[^1];
            if (now - t0 > Extrapolate || count >= vehicles.Length) continue;
            var target = Math.Clamp(s0 + bus.Direction * bus.Speed * Math.Max(0, now - t0) / 1000.0, 0, service.Route.Length);
            var shown = target;
            if (!double.IsNaN(bus.ShownS))
            {
                var ahead = (target - bus.ShownS) * bus.Direction;
                var step = (bus.Speed * (1 + CatchUp) + CatchUpMin) * Math.Max(0, now - bus.ShownAt) / 1000.0;
                shown = ahead > Jump ? target : bus.ShownS + bus.Direction * Math.Clamp(ahead, 0, step);
            }
            (bus.ShownS, bus.ShownAt) = (shown, now);
            var (position, heading) = service.Route.At(shown);
            var (stop, off) = (0, double.MaxValue);
            for (var i = 0; i < service.Stops.Count; i++)
                if (Math.Abs(service.Stops[i] - shown) < off) (stop, off) = (i, Math.Abs(service.Stops[i] - shown));
            var standing = off <= StopReach && (bus.Speed < 1 || shown == target && Math.Abs(target - s0) < 1);
            var live = now - t0 <= LiveAge && Math.Abs(target - shown) <= LiveMargin;
            vehicles[count++] = new ServiceVehicle(bus.Run, bus.Direction, position, bus.Direction > 0 ? heading : heading + Math.PI, standing, stop, shown, live);
        }
        return count;
    }
}

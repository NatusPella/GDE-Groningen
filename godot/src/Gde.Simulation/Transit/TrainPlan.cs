using System.Text.Json;
using Gde.Environment;
using Gde.World;

namespace Gde.Transit;

/// <summary>A halt of a leg. Times are real day seconds (they may pass 1440); Station is -1 at the edge of the map.</summary>
public readonly record struct PlannedCall(int Station, double Arrive, double Depart, double Along, string Platform);

/// <summary>One train of the timetable as it drives over the track of the world.</summary>
public sealed class TrainLeg
{
    public required DayType Type { get; init; }
    public required string Number { get; init; }
    public required string Destination { get; init; }
    public required string Line { get; init; }
    public required Route Path { get; init; }
    public required PlannedCall[] Calls { get; init; }
    /// <summary>Level crossings on the path, by distance along it.</summary>
    public required (int Crossing, double Along)[] Crossings { get; init; }

    public bool Intercity => Line.StartsWith("Intercity", StringComparison.Ordinal);
    public double HalfLength => Intercity ? 40 : 21;
    public string Id => $"{(int)Type}:{Number}:{Calls[0].Depart:0}";
}

/// <summary>Which train (day type and leg) and which of its halts: a train is in the world around a halt, or ridden.</summary>
public readonly record struct TrainId(DayType Type, int Leg, int Call);

public readonly record struct TrainStation(string Name, bool InWorld, WorldPoint Position);

public readonly record struct WorldPoint(double X, double Y);

/// <summary>The timetable laid on the track: built once, read only.</summary>
public sealed class TrainPlan
{
    public const double Window = 30, MinDwell = 20, OriginWait = 30, Acceleration = 0.8, VisitSpeed = 30;
    private const double PortalSpeed = 25;

    private readonly List<TrainLeg>[] _legs = [[], [], []];

    public required TrainTimetable Timetable { get; init; }
    public required IReadOnlyList<CrossingSite> Crossings { get; init; }
    /// <summary>By the station index of the timetable.</summary>
    public required IReadOnlyList<TrainStation> Stations { get; init; }
    /// <summary>Station pairs without a way over the track; empty for a sound world.</summary>
    public List<string> Problems { get; } = [];

    public IReadOnlyList<TrainLeg> Legs(DayType type) => _legs[(int)type];

    /// <summary>A time on the clock of the timetable as real seconds since midnight of the same day.</summary>
    public static double RealSeconds(int clockSeconds)
    {
        var days = Math.Floor(clockSeconds / 86400.0);
        return DayClock.ToDaySeconds((clockSeconds - days * 86400) / 3600) + days * DayClock.DaySeconds;
    }

    public static TrainPlan Build(RailData rails, TrainTimetable timetable, string networkJson)
    {
        using var settings = JsonDocument.Parse(networkJson);
        var outside = settings.RootElement.GetProperty("outside").EnumerateObject().ToDictionary(p => p.Name, p => p.Value.GetString()!);
        var origins = settings.RootElement.GetProperty("origins").EnumerateObject().ToDictionary(p => p.Name, p => p.Value.GetString()!);
        var elsewhere = settings.RootElement.TryGetProperty("elsewhere", out var other) ? other.GetString() : null;
        var portals = settings.RootElement.GetProperty("portals").EnumerateObject().ToList();

        // a place is a station of the timetable (0..n-1) or a portal (n..)
        var stations = new List<TrainStation>();
        var stops = new List<Point>();
        var stopOf = new int[timetable.Stations.Count];
        for (var i = 0; i < timetable.Stations.Count; i++)
        {
            var name = timetable.Stations[i].Name;
            var here = rails.Stations.TryGetValue(name, out var p);
            stations.Add(new TrainStation(name, here, new WorldPoint(p.X, p.Y)));
            stopOf[i] = here ? stops.Count : -1;
            if (here) stops.Add(p);
        }
        // where a train to a place off the map leaves it
        string? SideOf(string name) =>
            stations.Any(s => s.InWorld && s.Name == name) ? null : outside.GetValueOrDefault(name) ?? elsewhere;
        var network = new RailNetwork(rails.Pieces, stops);
        var plan = new TrainPlan { Timetable = timetable, Crossings = rails.Crossings, Stations = stations };

        var portalNodes = new Dictionary<string, int>();
        var anchors = portals.ToDictionary(p => p.Value.GetProperty("from").GetString()!, p => p.Name);
        var junctions = settings.RootElement.GetProperty("junctions").EnumerateArray().Select(j => j.GetString()!).ToHashSet();
        // a train first seen at the last station before the edge came in there; one first seen in the city, by its line
        string? EntryOf(TrainCall first)
        {
            var name = stations[first.Station].Name;
            return anchors.TryGetValue(name, out var side) || junctions.Contains(name) && origins.TryGetValue(first.Line, out side) ? side : null;
        }
        foreach (var portal in portals)
        {
            var anchor = timetable.StationIndex(portal.Value.GetProperty("from").GetString()!);
            if (anchor < 0 || stopOf[anchor] < 0) continue;
            var d = portal.Value.GetProperty("direction");
            portalNodes[portal.Name] = network.Furthest(network.Platforms(stopOf[anchor]), d[0].GetDouble(), d[1].GetDouble());
        }

        var paths = new Dictionary<(int, string), List<Point>?>();
        List<Point>? Path(int from, IReadOnlyList<int> sources, string to, IReadOnlyList<int> targets)
        {
            if (!paths.TryGetValue((from, to), out var path)) paths[(from, to)] = path = network.Find(sources, targets);
            return path;
        }
        var onPath = new Dictionary<List<Point>, List<(int, double)>>();
        // the same way over the track is driven all day: its points are kept once
        var routes = new Dictionary<string, Route>();
        var pathIds = new Dictionary<List<Point>, int>();
        var way = new System.Text.StringBuilder();
        var nodeAt = new Dictionary<Point, int>();
        for (var i = 0; i < network.NodeCount; i++) nodeAt.TryAdd(network.At(i), i);

        foreach (var type in Enum.GetValues<DayType>())
        foreach (var run in timetable.Runs(type))
        {
            var places = new List<(int Station, string? Portal, TrainCall? Call)>();
            foreach (var call in run.Calls)
            {
                if (stations[call.Station].InWorld) places.Add((call.Station, null, call));
                else if (SideOf(stations[call.Station].Name) is { } side) places.Add((-1, side, null));
            }
            var (first, last) = (run.Calls[0], run.Calls[^1]);
            var exit = last.Terminates ? null : SideOf(last.Destination);
            if (exit is not null && (places.Count == 0 || places[^1].Portal != exit)) places.Add((-1, exit, null));
            if (!first.Starts && EntryOf(first) is { } entry && entry != exit && (places.Count == 0 || places[0].Portal != entry))
                places.Insert(0, (-1, entry, null));
            places.RemoveAll(p => p.Portal is not null && !portalNodes.ContainsKey(p.Portal));
            if (places.Count < 2 || places.All(p => p.Portal is not null)) continue;

            way.Clear();
            var points = new List<Point>();
            var marks = new List<double>(); // distance along the path of every place
            var length = 0.0;
            var reached = new List<(int Station, string? Portal, TrainCall? Call)>();
            var node = -1;
            var crossings = new List<(int Crossing, double Along)>();
            foreach (var place in places)
            {
                IReadOnlyList<int> targets = place.Portal is not null ? [portalNodes[place.Portal]] : network.Platforms(stopOf[place.Station]);
                if (reached.Count == 0)
                {
                    reached.Add(place);
                    continue;
                }
                var previous = reached[^1];
                IReadOnlyList<int> sources = node >= 0 ? [node]
                    : previous.Portal is not null ? [portalNodes[previous.Portal]] : network.Platforms(stopOf[previous.Station]);
                var key = place.Portal ?? stations[place.Station].Name;
                var path = Path(node >= 0 ? node : -2 - (previous.Portal is null ? previous.Station : portalNodes[previous.Portal] + stations.Count), sources, key, targets);
                // the track it came in on leads nowhere from here: it leaves from another one at this station
                if (path is null && node >= 0 && previous.Portal is null) path = Path(-2 - previous.Station, network.Platforms(stopOf[previous.Station]), key, targets);
                if (path is null || path.Count < 2)
                {
                    var missing = $"{(previous.Portal ?? stations[previous.Station].Name)} - {key}";
                    if (!plan.Problems.Contains(missing)) plan.Problems.Add(missing);
                    break;
                }
                if (points.Count == 0)
                {
                    points.Add(path[0]);
                    marks.Add(0);
                }
                if (!onPath.TryGetValue(path, out var found)) onPath[path] = found = CrossingsOn(path, rails.Crossings);
                foreach (var (crossing, along) in found) crossings.Add((crossing, length + along));
                if (!pathIds.TryGetValue(path, out var pathId)) pathIds[path] = pathId = pathIds.Count;
                way.Append(pathId).Append(',');
                foreach (var p in path.Skip(1))
                {
                    var step = Math.Sqrt((p.X - points[^1].X) * (p.X - points[^1].X) + (p.Y - points[^1].Y) * (p.Y - points[^1].Y));
                    if (step <= 0.5) continue; // as Route does, so the distances agree
                    length += step;
                    points.Add(p);
                }
                marks.Add(length);
                node = nodeAt[path[^1]];
                reached.Add(place);
            }
            if (marks.Count < 2 || points.Count < 2) continue;

            var calls = Times(reached, marks);
            if (calls is null) continue;
            var key1 = way.ToString();
            if (!routes.TryGetValue(key1, out var route)) routes[key1] = route = new Route(points.ConvertAll(p => (p.X, p.Y)));
            plan._legs[(int)type].Add(new TrainLeg
            {
                Type = type, Number = run.Number, Destination = last.Destination, Line = first.Line,
                Path = route, Calls = calls, Crossings = [.. crossings.DistinctBy(c => c.Crossing)],
            });
        }
        return plan;
    }

    /// <summary>The crossings a track passes, with where along it.</summary>
    internal static IEnumerable<(int Crossing, double Along)> CrossingsAlong(Route route, IReadOnlyList<CrossingSite> sites)
    {
        var path = new List<Point>(route.Points.Select(p => new Point(p.X, p.Y)));
        return CrossingsOn(path, sites).DistinctBy(c => c.Crossing);
    }

    private static List<(int Crossing, double Along)> CrossingsOn(List<Point> path, IReadOnlyList<CrossingSite> sites)
    {
        const double reach = 10;
        var best = new Dictionary<int, (double Off, double Along)>();
        var length = 0.0;
        for (var i = 1; i < path.Count; i++)
        {
            var (a, b) = (path[i - 1], path[i]);
            double vx = b.X - a.X, vy = b.Y - a.Y, span = Math.Sqrt(vx * vx + vy * vy);
            double minX = Math.Min(a.X, b.X) - reach, maxX = Math.Max(a.X, b.X) + reach, minY = Math.Min(a.Y, b.Y) - reach, maxY = Math.Max(a.Y, b.Y) + reach;
            for (var c = 0; c < sites.Count; c++)
            {
                var site = sites[c];
                if (site.X < minX || site.X > maxX || site.Y < minY || site.Y > maxY || span <= 0) continue;
                var t = Math.Clamp(((site.X - a.X) * vx + (site.Y - a.Y) * vy) / (span * span), 0, 1);
                var off = Math.Sqrt(Math.Pow(site.X - a.X - vx * t, 2) + Math.Pow(site.Y - a.Y - vy * t, 2));
                if (off < reach && (!best.TryGetValue(c, out var seen) || off < seen.Off)) best[c] = (off, length + span * t);
            }
            length += span;
        }
        return best.Select(p => (p.Key, p.Value.Along)).ToList();
    }

    private static PlannedCall[]? Times(List<(int Station, string? Portal, TrainCall? Call)> places, List<double> marks)
    {
        var calls = new PlannedCall[places.Count];
        var previous = double.MinValue;
        for (var i = 0; i < places.Count; i++)
        {
            var call = places[i].Call;
            if (call is null) continue;
            var departure = RealSeconds(call.Departure);
            var arrival = Math.Min(RealSeconds(call.Arrival), departure - (call.Starts ? OriginWait : MinDwell));
            if (call.Terminates)
            {
                arrival = RealSeconds(call.Arrival);
                departure = arrival + MinDwell;
            }
            arrival = Math.Max(arrival, previous + 1);
            departure = Math.Max(departure, arrival);
            calls[i] = new PlannedCall(call.Station, arrival, departure, marks[i], call.Platform);
            previous = departure;
        }
        // the edge of the map has no timetable: as long before or after the neighbouring station as the drive takes
        for (var i = 0; i < places.Count; i++)
        {
            if (places[i].Call is not null) continue;
            var next = i == 0;
            var other = next ? 1 : i - 1;
            if (places[other].Call is null) return null;
            var drive = Math.Abs(marks[i] - marks[other]) / PortalSpeed;
            var at = next ? calls[other].Arrive - drive : calls[other].Depart + drive;
            calls[i] = new PlannedCall(-1, at, at, marks[i], "");
        }
        return calls;
    }
}

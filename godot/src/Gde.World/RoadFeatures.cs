using System.Text.Json;
using System.Text.RegularExpressions;

namespace Gde.World;

/// <summary>A spot beside or over a road: where, and the unit direction the traffic drives there.</summary>
public readonly record struct RoadSpot(double X, double Y, double Ux, double Uy);

/// <summary>
/// One numbered exit of a motorway or ring road: where the slip road leaves, what OpenStreetMap says it leads to, how many
/// lanes go on and how many leave, and where its boards stand (null when the carriageway is too short upstream).
/// </summary>
public sealed record MotorwayExit(string Number, string Name, string Road, string ExitRoad, string[] Destinations, string[] Through,
    int ThroughLanes, int ExitLanes, RoadSpot Split, RoadSpot Gore, RoadSpot? Gantry, RoadSpot? At500, RoadSpot? At1000, BesideRoad? Beside = null);

/// <summary>A second carriageway for the same direction left of the one with the exit, under the same gantry: how far its
/// centre line lies to the right (negative: left), its lanes and what OpenStreetMap says it leads to.</summary>
public sealed record BesideRoad(double Offset, int Lanes, string Road, string[] Destinations);

/// <summary>A traffic island: the ring of its kerb, world metres.</summary>
public sealed record TrafficIsland(Point[] Ring);

/// <summary>A car free street that lets delivery traffic in at set times ("delivery @ (Mo-Sa 07:00-12:00)").</summary>
public sealed record LoadingWindow(string When, Point[] Points)
{
    /// <summary>Weekday as in Calendar.WeekdayOf (0 is Sunday), hour 0 to 24.</summary>
    public bool Open(int weekday, double hour)
    {
        foreach (var part in When.Split(';'))
        {
            var at = part.IndexOf('@');
            if (at < 0) continue;
            var value = part[..at].Trim();
            var condition = part[(at + 1)..].Trim(' ', '(', ')');
            var days = Regex.Match(condition, "(Mo|Tu|We|Th|Fr|Sa|Su)-(Mo|Tu|We|Th|Fr|Sa|Su)");
            if (days.Success)
            {
                int Day(string d) => (Array.IndexOf(Names, d) + 7) % 7;
                int from = Day(days.Groups[1].Value), to = Day(days.Groups[2].Value);
                if ((weekday - from + 7) % 7 > (to - from + 7) % 7) continue;
            }
            foreach (Match time in Regex.Matches(condition, @"(\d\d):(\d\d)-(\d\d):(\d\d)"))
            {
                double Hours(int group) => int.Parse(time.Groups[group].Value) + int.Parse(time.Groups[group + 1].Value) / 60.0;
                if (hour >= Hours(1) && hour < Hours(3)) return value is "delivery" or "destination" or "yes" or "permissive" or "designated";
            }
        }
        return false;
    }

    private static readonly string[] Names = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

    /// <summary>The times as they stand on the board, such as "ma-za 7-12 uur".</summary>
    public string Times()
    {
        var first = When.Split(';')[0];
        var days = Regex.Match(first, "(Mo|Tu|We|Th|Fr|Sa)-(Tu|We|Th|Fr|Sa|Su)");
        string[] dutch = ["zo", "ma", "di", "wo", "do", "vr", "za"];
        var prefix = days.Success ? $"{dutch[Array.IndexOf(Names, days.Groups[1].Value)]}-{dutch[Array.IndexOf(Names, days.Groups[2].Value)]} " : "";
        static string Clock(string hours, string minutes) => minutes == "00" ? int.Parse(hours).ToString() : $"{int.Parse(hours)}.{minutes}";
        var times = Regex.Matches(first, @"(\d\d):(\d\d)-(\d\d):(\d\d)")
            .Select(m => $"{Clock(m.Groups[1].Value, m.Groups[2].Value)}-{Clock(m.Groups[3].Value, m.Groups[4].Value)}");
        return $"{prefix}{string.Join(", ", times)} uur";
    }
}

/// <summary>
/// What the roads take from OpenStreetMap beside the built world (data-src/roads, made by "Gde.Baker osm-roads"): exits,
/// traffic islands and loading windows. The baker builds the boards and islands, the game applies the windows.
/// </summary>
public sealed class RoadFeatures
{
    private const double GantryBefore = 150, WindowReach = 7;

    public List<MotorwayExit> Exits { get; } = [];
    public List<TrafficIsland> Islands { get; } = [];
    public List<Point> Refuges { get; } = [];
    public List<LoadingWindow> Windows { get; } = [];
    /// <summary>Where OpenStreetMap has traffic lights (junctions and signalled crossings).</summary>
    public List<Point> Signals { get; } = [];
    /// <summary>Where OpenStreetMap has level crossings, one spot per track and road.</summary>
    public List<Point> LevelCrossings { get; } = [];
    /// <summary>Raised crossroads (traffic_calming=table) mapped as a spot.</summary>
    public List<Point> Tables { get; } = [];
    /// <summary>Raised stretches of street mapped as a way.</summary>
    public List<Point[]> TableWays { get; } = [];

    private const double SignalCell = 100;
    private Dictionary<(int, int), List<Point>>? _signalGrid;

    /// <summary>Is there a real traffic light within <paramref name="reach"/> metres (at most 100)?</summary>
    public bool SignalNear(double x, double y, double reach)
    {
        static (int, int) Cell(double x, double y) => ((int)Math.Floor(x / SignalCell), (int)Math.Floor(y / SignalCell));
        var grid = _signalGrid;
        if (grid is null)
        {
            grid = [];
            foreach (var s in Signals) (grid.TryGetValue(Cell(s.X, s.Y), out var list) ? list : grid[Cell(s.X, s.Y)] = []).Add(s);
            _signalGrid = grid;
        }
        var (i, j) = Cell(x, y);
        for (var a = i - 1; a <= i + 1; a++)
        for (var b = j - 1; b <= j + 1; b++)
            if (grid.TryGetValue((a, b), out var near))
                foreach (var s in near)
                    if ((s.X - x) * (s.X - x) + (s.Y - y) * (s.Y - y) <= reach * reach) return true;
        return false;
    }

    private static readonly Lazy<RoadFeatures> Embedded = new(() =>
    {
        using var stream = typeof(RoadFeatures).Assembly.GetManifestResourceStream("osm-road-features.json")
            ?? throw new InvalidOperationException("the road features are not built in");
        using var document = JsonDocument.Parse(stream);
        return Parse(document.RootElement);
    });

    public static RoadFeatures Shipped => Embedded.Value;

    /// <summary>Is a loading window open for a driver on this spot?</summary>
    public bool Delivery(double x, double y, int weekday, double hour)
    {
        foreach (var window in Windows)
            for (var i = 1; i < window.Points.Length; i++)
            {
                Point a = window.Points[i - 1], b = window.Points[i];
                double dx = b.X - a.X, dy = b.Y - a.Y, length = dx * dx + dy * dy;
                var t = length > 0 ? Math.Clamp(((x - a.X) * dx + (y - a.Y) * dy) / length, 0, 1) : 0;
                if (Math.Pow(a.X + dx * t - x, 2) + Math.Pow(a.Y + dy * t - y, 2) <= WindowReach * WindowReach && window.Open(weekday, hour)) return true;
            }
        return false;
    }

    private sealed record Way(string Type, Point[] Points, JsonElement Tags)
    {
        public bool Link => Type.EndsWith("_link", StringComparison.Ordinal);
        public string Text(string key) => Tags.TryGetProperty(key, out var v) ? v.GetString()! : "";
    }

    private static Point At(JsonElement p) => new(p[0].GetDouble(), p[1].GetDouble());

    public static RoadFeatures Parse(JsonElement root)
    {
        var result = new RoadFeatures();
        foreach (var ring in root.GetProperty("islands").EnumerateArray()) result.Islands.Add(new TrafficIsland(ring.EnumerateArray().Select(At).ToArray()));
        result.Refuges.AddRange(root.GetProperty("refuges").EnumerateArray().Select(At));
        result.Signals.AddRange(root.GetProperty("signals").EnumerateArray().Select(At));
        result.LevelCrossings.AddRange(root.GetProperty("crossings").EnumerateArray().Select(At));
        if (root.TryGetProperty("tables", out var tables)) result.Tables.AddRange(tables.EnumerateArray().Select(At));
        if (root.TryGetProperty("tableWays", out var tableWays))
            result.TableWays.AddRange(tableWays.EnumerateArray().Select(w => w.EnumerateArray().Select(At).ToArray()));
        foreach (var w in root.GetProperty("windows").EnumerateArray())
            result.Windows.Add(new LoadingWindow(w.GetProperty("when").GetString()!, w.GetProperty("pts").EnumerateArray().Select(At).ToArray()));

        var ways = root.GetProperty("motorways").EnumerateArray()
            .Select(w => new Way(w.GetProperty("type").GetString()!, w.GetProperty("pts").EnumerateArray().Select(At).ToArray(), w.Clone()))
            .Where(w => w.Points.Length > 1).ToList();
        // the carriageways through a point, and those that end there
        var through = new Dictionary<Point, List<(Way Way, int Index)>>();
        var ending = new Dictionary<Point, List<Way>>();
        var leaving = new Dictionary<Point, List<Way>>();
        foreach (var way in ways)
        {
            if (way.Link)
            {
                (leaving.TryGetValue(way.Points[0], out var links) ? links : leaving[way.Points[0]] = []).Add(way);
                continue;
            }
            for (var i = 0; i < way.Points.Length; i++) (through.TryGetValue(way.Points[i], out var list) ? list : through[way.Points[i]] = []).Add((way, i));
            (ending.TryGetValue(way.Points[^1], out var ends) ? ends : ending[way.Points[^1]] = []).Add(way);
        }
        var splits = leaving.Keys.Where(through.ContainsKey).ToHashSet();

        foreach (var junction in root.GetProperty("junctions").EnumerateArray())
        {
            var split = new Point(junction.GetProperty("x").GetDouble(), junction.GetProperty("y").GetDouble());
            var number = junction.GetProperty("ref").GetString()!;
            if (number.Length == 0 || !leaving.TryGetValue(split, out var links) || !through.TryGetValue(split, out var here)) continue;
            // the carriageway that arrives: the way with the split past its first point
            var arriving = here.FirstOrDefault(h => h.Index > 0);
            if (arriving.Way is null) continue;
            var link = links[0];
            // back along the carriageway, over the ways that run into one another
            (RoadSpot Spot, bool Passed)? Back(double metres)
            {
                var (way, index) = arriving;
                var left = metres;
                var passed = false;
                for (var hops = 0; hops < 400; hops++)
                {
                    if (index == 0)
                    {
                        if (!ending.TryGetValue(way.Points[0], out var previous)) return null;
                        way = previous.OrderByDescending(p => p.Text("ref") == way.Text("ref")).First();
                        index = way.Points.Length - 1;
                        continue;
                    }
                    Point a = way.Points[index - 1], b = way.Points[index];
                    double length = Math.Sqrt((b.X - a.X) * (b.X - a.X) + (b.Y - a.Y) * (b.Y - a.Y));
                    if (length >= left && length > 0.01)
                    {
                        double ux = (b.X - a.X) / length, uy = (b.Y - a.Y) / length;
                        return (new RoadSpot(b.X - ux * left, b.Y - uy * left, ux, uy), passed);
                    }
                    left -= length;
                    index--;
                    passed |= splits.Contains(way.Points[index]);
                }
                return null;
            }
            if (Back(1) is not { } start) continue;
            var at = start.Spot with { X = split.X, Y = split.Y };
            var gantry = Back(GantryBefore)?.Spot;
            var at500 = Back(500);
            var at1000 = Back(1000);
            // the nose of the split: between the two roads where they are about 4 m apart
            var gore = at with { X = split.X + at.Ux * 40, Y = split.Y + at.Uy * 40 };
            var along = 0.0;
            for (var i = 1; i < link.Points.Length; i++)
            {
                along += Math.Sqrt(Math.Pow(link.Points[i].X - link.Points[i - 1].X, 2) + Math.Pow(link.Points[i].Y - link.Points[i - 1].Y, 2));
                var off = (link.Points[i].X - split.X) * -at.Uy + (link.Points[i].Y - split.Y) * at.Ux;
                if (off < 9 && along < 120) continue;
                var ahead = (link.Points[i].X - split.X) * at.Ux + (link.Points[i].Y - split.Y) * at.Uy;
                gore = at with { X = split.X + at.Ux * ahead - at.Uy * off * 0.6, Y = split.Y + at.Uy * ahead + at.Ux * off * 0.6 };
                break;
            }

            static string[] Names(string list) => list.Split(new[] { ';', '|' }, StringSplitOptions.RemoveEmptyEntries)
                .Where(n => n != "none").Distinct().Take(3).ToArray();
            var main = arriving.Way!;
            var turns = main.Text("turn:lanes").Split('|');
            var perLane = main.Text("destination:lanes").Split('|');
            var right = turns.Length > 1 ? turns.Count(t => t.Contains("right")) : 0;
            var lanes = int.TryParse(main.Text("lanes"), out var n) ? n : 2;
            var throughLanes = right > 0 ? turns.Count(t => t.Length == 0 || t == "none" || t.Contains("through")) : lanes;
            var onward = perLane.Length > right && right > 0 ? Names(string.Join(';', perLane[..^right])) : Names(main.Text("destination"));
            var destinations = Names(link.Text("destination"));
            result.Exits.Add(new MotorwayExit(number, junction.GetProperty("name").GetString()!, main.Text("ref").Split(';')[0], link.Text("destination:ref").Split(';')[0],
                destinations.Length > 0 ? destinations : [junction.GetProperty("name").GetString()!], onward, Math.Clamp(throughLanes, 1, 4), Math.Clamp(right, 1, 2),
                at, gore, gantry, at500?.Spot, at1000 is { Passed: false } ? at1000.Value.Spot : null, gantry is { } over ? Beside(over) : null));

            BesideRoad? Beside(RoadSpot spot)
            {
                BesideRoad? best = null;
                foreach (var way in ways)
                {
                    if (way.Link || way.Text("destination").Length == 0 || !way.Tags.TryGetProperty("oneway", out var one) || !one.GetBoolean()) continue;
                    for (var i = 1; i < way.Points.Length; i++)
                    {
                        Point a = way.Points[i - 1], b = way.Points[i];
                        double dx = b.X - a.X, dy = b.Y - a.Y, length = Math.Sqrt(dx * dx + dy * dy);
                        if (length < 0.01 || (dx * spot.Ux + dy * spot.Uy) / length < 0.95) continue;
                        // where this piece crosses the line of the gantry
                        var t = ((spot.X - a.X) * spot.Ux + (spot.Y - a.Y) * spot.Uy) / (dx * spot.Ux + dy * spot.Uy);
                        if (t is < 0 or > 1) continue;
                        var offset = (a.X + dx * t - spot.X) * -spot.Uy + (a.Y + dy * t - spot.Y) * spot.Ux;
                        if (offset > -6 || offset < -18 || best is not null && offset <= best.Offset) continue;
                        best = new(offset, int.TryParse(way.Text("lanes"), out var count) ? Math.Clamp(count, 1, 3) : 2,
                            way.Text("ref").Split(';')[0], Names(way.Text("destination")));
                    }
                }
                return best;
            }
        }
        return result;
    }
}

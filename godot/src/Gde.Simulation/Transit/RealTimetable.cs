using System.Text.Json;
using Gde.Core;
using Gde.Environment;
using Gde.Terrain;

namespace Gde.Transit;

/// <summary>A departure from a real stop; <see cref="Time"/> is in clock seconds after midnight, past 86400 is tomorrow.</summary>
public readonly record struct RealDeparture(string Line, bool Train, string Destination, int Time);

/// <summary>
/// The real timetable of buses and trains in and around Groningen, offline
/// (game/data/dienstregeling_groningen.json, built from the open GTFS; game/js/echtedienst.js). Nothing is fetched.
/// Everything follows from the file and the shared clock, so every player sees the same.
/// </summary>
public sealed class RealTimetable
{
    private const int DaySeconds = 86400;
    private const double Cell = 250, MaxSnap = 60, MinCoupled = 0.5;
    /// <summary>Real seconds between two buses of one line in one direction; busier hours are thinned to this.</summary>
    public const double MinHeadway = 150;

    private sealed record Line(string Ref, bool Train);
    private sealed record Pattern(int Line, int Destination, int[] Stops, int[] At);

    private readonly string[] _names, _destinations;
    private readonly (double X, double Y)[] _stops;
    private readonly Line[] _lines;
    private readonly Pattern[] _patterns;
    private readonly int[][][] _starts;                       // [day type][pattern], sorted
    private readonly List<(int Pattern, int Position)>[] _calls; // per stop
    private readonly Dictionary<(int, int), List<int>> _grid = [];
    private readonly Dictionary<string, List<int>> _numbers = [];

    public int StopCount => _stops.Length;
    public int LineCount => _lines.Length;
    public int PatternCount => _patterns.Length;
    public int Trips(DayType type) => _starts[(int)type].Sum(s => s.Length);
    public string Name(int stop) => _names[stop];
    public (double X, double Y) Position(int stop) => _stops[stop];

    private RealTimetable(JsonElement root)
    {
        if (root.GetProperty("v").GetInt32() != 1) throw new InvalidDataException("unknown timetable version");
        var halts = root.GetProperty("haltes");
        _names = new string[halts.GetArrayLength()];
        _stops = new (double, double)[_names.Length];
        _calls = new List<(int, int)>[_names.Length];
        var i = 0;
        foreach (var h in halts.EnumerateArray())
        {
            var at = FuelStations.ToWorld(h[1].GetDouble(), h[2].GetDouble());
            (_names[i], _stops[i], _calls[i]) = (h[0].GetString()!, (at.X, at.Y), []);
            var cell = CellOf(at.X, at.Y);
            if (!_grid.TryGetValue(cell, out var list)) _grid[cell] = list = [];
            list.Add(i++);
        }
        _lines = [.. root.GetProperty("lijnen").EnumerateArray().Select(l => new Line(l[0].ToString(), l[1].GetString() == "trein"))];
        _destinations = [.. root.GetProperty("bestemmingen").EnumerateArray().Select(d => d.GetString()!)];
        _patterns = [.. root.GetProperty("patronen").EnumerateArray().Select(p =>
        {
            var at = p[4].EnumerateArray().Select(d => d.GetInt32()).ToArray();
            for (var k = 1; k < at.Length; k++) at[k] += at[k - 1];
            return new Pattern(p[0].GetInt32(), p[2].GetInt32(), [.. p[3].EnumerateArray().Select(s => s.GetInt32())], at);
        })];
        for (var p = 0; p < _patterns.Length; p++)
        {
            var pattern = _patterns[p];
            for (var k = 0; k < pattern.Stops.Length; k++) _calls[pattern.Stops[k]].Add((p, k));
            if (_lines[pattern.Line].Train) continue;
            var number = Number(_lines[pattern.Line].Ref);
            if (!_numbers.TryGetValue(number, out var list)) _numbers[number] = list = [];
            list.Add(p);
        }
        _starts = new int[3][][];
        string[] days = ["werk", "za", "zo"];
        for (var t = 0; t < 3; t++)
        {
            var lists = _patterns.Select(_ => new List<int>()).ToArray();
            foreach (var trip in root.GetProperty("ritten").GetProperty(days[t]).EnumerateArray()) lists[trip[0].GetInt32()].Add(trip[1].GetInt32());
            _starts[t] = [.. lists.Select(l => { l.Sort(); return l.ToArray(); })];
        }
    }

    public static RealTimetable Parse(string json)
    {
        using var document = JsonDocument.Parse(json);
        return new RealTimetable(document.RootElement);
    }

    public static RealTimetable Load(string path) => Parse(File.ReadAllText(path));

    /// <summary>"018" and "18" are one line; letters compare without case.</summary>
    public static string Number(string reference) =>
        reference.Trim() is var s && int.TryParse(s, out var n) ? n.ToString(System.Globalization.CultureInfo.InvariantCulture) : s.ToUpperInvariant();

    private static (int, int) CellOf(double x, double y) => ((int)Math.Floor(x / Cell), (int)Math.Floor(y / Cell));

    /// <summary>Fills <paramref name="found"/> (cleared first) with the stops within a radius.</summary>
    public void StopsNear(double x, double y, double radius, List<int> found)
    {
        found.Clear();
        var (x0, y0) = CellOf(x - radius, y - radius);
        var (x1, y1) = CellOf(x + radius, y + radius);
        for (var cx = x0; cx <= x1; cx++)
            for (var cy = y0; cy <= y1; cy++)
            {
                if (!_grid.TryGetValue((cx, cy), out var list)) continue;
                foreach (var i in list)
                    if ((_stops[i].X - x) * (_stops[i].X - x) + (_stops[i].Y - y) * (_stops[i].Y - y) <= radius * radius) found.Add(i);
            }
    }

    private static int LowerBound(int[] sorted, int value)
    {
        int low = 0, high = sorted.Length;
        while (low < high)
        {
            var mid = (low + high) >> 1;
            if (sorted[mid] < value) low = mid + 1;
            else high = mid;
        }
        return low;
    }

    /// <summary>
    /// The next departures from these stops, soonest first, running on into tomorrow. The last stop of a trip is not
    /// a departure. Returns the number of rows written.
    /// </summary>
    public int Departures(IReadOnlyList<int> stops, int day, double hour, Span<RealDeparture> rows)
    {
        var count = 0;
        var now = (int)(hour * 3600);
        // yesterday's trips run past midnight
        for (var shift = -1; shift <= 1; shift++)
        {
            var starts = _starts[(int)TrainTimetable.TypeOfDay(day + shift)];
            var offset = shift * DaySeconds;
            for (var s = 0; s < stops.Count; s++)
                foreach (var (p, k) in _calls[stops[s]])
                {
                    var pattern = _patterns[p];
                    if (k >= pattern.Stops.Length - 1) continue;
                    var list = starts[p];
                    var at = pattern.At[k];
                    for (var i = LowerBound(list, now - offset - at); i < list.Length; i++)
                    {
                        var time = list[i] + at + offset;
                        if (count == rows.Length && time >= rows[^1].Time) break;
                        var line = _lines[pattern.Line];
                        var row = new RealDeparture(line.Ref, line.Train, _destinations[pattern.Destination], time);
                        var j = count;
                        while (j > 0 && rows[j - 1].Time > time) j--;
                        // two platforms of one station list the same trip once
                        var listed = false;
                        for (var m = j - 1; m >= 0 && rows[m].Time == time; m--) listed |= rows[m] == row;
                        if (listed) continue;
                        if (count < rows.Length) count++;
                        for (var m = count - 1; m > j; m--) rows[m] = rows[m - 1];
                        rows[j] = row;
                    }
                }
        }
        return count;
    }

    /// <summary>
    /// The real departures of a line of the built world: the patterns with its number of which at least half the
    /// stops lie on its route, in order. Null when the timetable does not know this line.
    /// </summary>
    public LineSchedule? Couple(ServiceLine line, IClock clock)
    {
        if (!_numbers.TryGetValue(Number(line.Ref), out var patterns)) return null;
        var projected = new Dictionary<int, (double Along, bool On)>();
        // [day type][direction]: departures in real seconds since midnight
        var departures = new List<double>[3][];
        for (var t = 0; t < 3; t++) departures[t] = [[], []];
        var coupled = 0;
        var on = new List<double>();
        foreach (var p in patterns)
        {
            var pattern = _patterns[p];
            on.Clear();
            var first = -1;
            for (var k = 0; k < pattern.Stops.Length; k++)
            {
                var stop = pattern.Stops[k];
                if (!projected.TryGetValue(stop, out var at))
                {
                    var (along, off) = line.Route.Project(_stops[stop].X, _stops[stop].Y);
                    projected[stop] = at = (along, off <= MaxSnap);
                }
                if (!at.On) continue;
                if (first < 0) first = k;
                on.Add(at.Along);
            }
            if (on.Count < 2 || on.Count < pattern.Stops.Length * MinCoupled) continue;
            int up = 0, down = 0;
            for (var i = 1; i < on.Count; i++)
            {
                if (on[i] > on[i - 1] + 1) up++;
                else if (on[i] < on[i - 1] - 1) down++;
            }
            if (Math.Min(up, down) > (on.Count - 1) / 10) continue;
            var direction = up >= down ? 0 : 1;
            coupled++;
            for (var t = 0; t < 3; t++)
                foreach (var start in _starts[t][p])
                    // trips after midnight land in the early hours of the same day type
                    departures[t][direction].Add(DayClock.ToDaySeconds((start + pattern.At[first]) % DaySeconds / 3600.0));
        }
        if (coupled == 0) return null;
        var thinned = new double[3][][];
        for (var t = 0; t < 3; t++)
        {
            thinned[t] = new double[2][];
            for (var d = 0; d < 2; d++)
            {
                departures[t][d].Sort();
                var kept = new List<double>();
                foreach (var at in departures[t][d])
                    if (kept.Count == 0 || at - kept[^1] >= MinHeadway) kept.Add(at);
                thinned[t][d] = [.. kept];
            }
        }
        return new LineSchedule(clock, thinned);
    }
}

/// <summary>When the buses of one line leave: per day type and direction, in real seconds since midnight.</summary>
public sealed class LineSchedule(IClock clock, double[][][] departures)
{
    internal const int DayFactor = 100_000;

    public int Day => clock.Day;

    public double[] Departures(int day, int direction) => departures[(int)TrainTimetable.TypeOfDay(day)][direction > 0 ? 0 : 1];
}

using System.Text.Json;
using Gde.Environment;

namespace Gde.Transit;

public enum DayType { Weekday, Saturday, Sunday }

/// <summary>A stop of a train at a station, in seconds after midnight on the clock the player reads.</summary>
public sealed record TrainCall(string Number, int Station, string Platform, string Destination, string Line, int Arrival, int Departure, bool Terminates, bool Starts);

public readonly record struct Station(string Name, string Code);

/// <summary>One run of one train number: its calls in order. Times may run past 86400.</summary>
public sealed record TrainRun(string Number, IReadOnlyList<TrainCall> Calls);

/// <summary>A train that exists now: standing at <paramref name="From"/>, or on its way to <paramref name="To"/>.</summary>
public readonly record struct TrainState(TrainRun Run, TrainCall From, TrainCall To, double Fraction)
{
    public bool AtPlatform => ReferenceEquals(From, To);
}

/// <summary>A row of a departure board.</summary>
public readonly record struct Departure(TrainCall Call, int Time);

/// <summary>
/// The game's own timetable (game/trainschedule.json), no live data. The clock time of the game day is the
/// timetable time, on the day type of the game weekday.
/// </summary>
public sealed class TrainTimetable
{
    private const int DaySeconds = 86400;
    private const int RunGap = 9000; // two departures of one number this far apart are two runs
    private const int Waiting = 120, Staying = 60;

    private readonly List<TrainCall>[][] _departures; // per day type, per station, sorted by departure
    private readonly List<TrainRun>[] _runs;

    public IReadOnlyList<Station> Stations { get; }

    private TrainTimetable(IReadOnlyList<Station> stations, List<TrainCall>[][] departures, List<TrainRun>[] runs) =>
        (Stations, _departures, _runs) = (stations, departures, runs);

    public static DayType TypeOf(int weekday) => weekday == 0 ? DayType.Sunday : weekday == 6 ? DayType.Saturday : DayType.Weekday;

    public static DayType TypeOfDay(int day) => TypeOf(Calendar.WeekdayOf(day));

    public IReadOnlyList<TrainRun> Runs(DayType type) => _runs[(int)type];

    public int StationIndex(string name)
    {
        if (name == "Groningen Hoofdstation") name = "Groningen";
        for (var i = 0; i < Stations.Count; i++)
            if (Stations[i].Name == name) return i;
        return -1;
    }

    public static TrainTimetable Load(string path) => Parse(File.ReadAllText(path));

    public static TrainTimetable Parse(string json)
    {
        using var document = JsonDocument.Parse(json);
        var root = document.RootElement;
        if (root.GetProperty("v").GetInt32() != 1) throw new InvalidDataException("unknown timetable version");
        var stations = root.GetProperty("stations").EnumerateArray()
            .Select(s => new Station(s.GetProperty("naam").GetString()!, s.GetProperty("code").GetString()!)).ToList();
        var destinations = root.GetProperty("bestemmingen").EnumerateArray().Select(s => s.GetString()!).ToList();
        var lines = root.GetProperty("lijnen").EnumerateArray().Select(s => s.GetString()!).ToList();
        var departures = new List<TrainCall>[3][];
        var runs = new List<TrainRun>[3];
        string[] keys = ["werk", "za", "zo"];
        for (var t = 0; t < 3; t++)
        {
            departures[t] = new List<TrainCall>[stations.Count];
            for (var i = 0; i < stations.Count; i++) departures[t][i] = [];
            var byNumber = new SortedDictionary<string, List<TrainCall>>(StringComparer.Ordinal);
            foreach (var station in root.GetProperty("rit").GetProperty(keys[t]).EnumerateObject())
            {
                var si = int.Parse(station.Name);
                foreach (var row in station.Value.EnumerateArray())
                {
                    int departure = row[0].GetInt32(), arrival = row[5].GetInt32();
                    if (arrival > departure) arrival -= DaySeconds;
                    var call = new TrainCall(row[1].GetString()!, si, row[2].GetString()!, destinations[row[3].GetInt32()], lines[row[4].GetInt32()],
                        arrival, departure, row[6].GetInt32() == 1, row[6].GetInt32() == 2);
                    departures[t][si].Add(call);
                    if (!byNumber.TryGetValue(call.Number, out var list)) byNumber[call.Number] = list = [];
                    list.Add(call);
                }
            }
            foreach (var list in departures[t]) list.Sort(static (a, b) => a.Departure.CompareTo(b.Departure));
            runs[t] = BuildRuns(byNumber);
        }
        return new TrainTimetable(stations, departures, runs);
    }

    private static List<TrainRun> BuildRuns(SortedDictionary<string, List<TrainCall>> byNumber)
    {
        var runs = new List<TrainRun>();
        foreach (var (number, calls) in byNumber)
        {
            calls.Sort(static (a, b) => a.Departure.CompareTo(b.Departure));
            var parts = new List<List<TrainCall>> { new() };
            foreach (var call in calls)
            {
                if (parts[^1].Count > 0 && call.Departure - parts[^1][^1].Departure > RunGap) parts.Add([]);
                parts[^1].Add(call);
            }
            // a run over midnight shows up as an early and a late part: join them, the early part a day later
            if (parts.Count > 1 && parts[0][0].Departure + DaySeconds - parts[^1][^1].Departure <= RunGap)
            {
                parts[^1].AddRange(parts[0].Select(c => c with { Arrival = c.Arrival + DaySeconds, Departure = c.Departure + DaySeconds }));
                parts.RemoveAt(0);
            }
            foreach (var part in parts) runs.Add(new TrainRun(number, part));
        }
        return runs;
    }

    /// <summary>The next departures from a station, over midnight into the next day. Terminating trains are not listed.</summary>
    public int Board(int station, int day, double hour, Span<Departure> rows, int keepSeconds = 30)
    {
        if (station < 0 || station >= Stations.Count) return 0;
        var now = hour * 3600;
        var count = 0;
        for (var shift = 0; shift <= 1 && count < rows.Length; shift++)
        {
            var list = _departures[(int)TypeOfDay(day + shift)][station];
            for (var i = 0; i < list.Count && count < rows.Length; i++)
            {
                var time = list[i].Departure + shift * DaySeconds;
                if (list[i].Terminates || time < now - keepSeconds) continue;
                rows[count++] = new Departure(list[i], time);
            }
        }
        return count;
    }

    /// <summary>Fills <paramref name="trains"/> (cleared first) with every train in service now.</summary>
    public void Active(int day, double hour, List<TrainState> trains)
    {
        trains.Clear();
        var runs = _runs[(int)TypeOfDay(day)];
        for (var i = 0; i < runs.Count; i++)
        {
            var run = runs[i];
            var now = hour * 3600;
            if (now < run.Calls[0].Arrival - Waiting) now += DaySeconds;
            if (State(run, now) is { } state) trains.Add(state);
        }
    }

    public static TrainState? State(TrainRun run, double now)
    {
        var calls = run.Calls;
        if (now < calls[0].Arrival - Waiting || now > calls[^1].Departure + Staying) return null;
        for (var j = 0; j < calls.Count; j++)
        {
            var call = calls[j];
            if (now <= call.Departure || j == calls.Count - 1)
            {
                if (now >= call.Arrival || j == 0) return new TrainState(run, call, call, 0);
                var previous = calls[j - 1];
                double span = call.Arrival - previous.Departure;
                return new TrainState(run, previous, call, span <= 0 ? 1 : Math.Clamp((now - previous.Departure) / span, 0, 1));
            }
        }
        return null;
    }
}

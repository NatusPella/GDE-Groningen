namespace Gde.Transit;

/// <summary>Delay in seconds of one departure, or that it does not run.</summary>
public readonly record struct TrainDelay(int Seconds, bool Cancelled);

/// <summary>Delays of the real trains on the game's departure boards (game/js/livetrains.js).</summary>
public sealed class LiveTrains
{
    private const int MaxReports = 4000;
    private static readonly TimeZoneInfo Netherlands = Zone();
    private readonly Dictionary<(string Number, string Code, int Minute), TrainDelay> _delays = [];
    private readonly HashSet<string> _codes;

    public LiveTrains(IEnumerable<string> stationCodes) => _codes = [.. stationCodes.Select(c => c.ToLowerInvariant())];

    public int Count => _delays.Count;
    public void Clear() => _delays.Clear();

    private static TimeZoneInfo Zone()
    {
        try
        {
            return TimeZoneInfo.FindSystemTimeZoneById("Europe/Amsterdam");
        }
        catch (TimeZoneNotFoundException)
        {
            return TimeZoneInfo.CreateCustomTimeZone("nl", TimeSpan.FromHours(2), "nl", "nl");
        }
    }

    /// <summary>False for a damaged or empty file.</summary>
    public bool Read(byte[] data, long nowUnix)
    {
        List<TrainReport> reports;
        try
        {
            reports = GtfsReader.Trains(data, _codes);
        }
        catch (InvalidDataException)
        {
            return false;
        }
        var today = Local(nowUnix).ToString("yyyyMMdd", System.Globalization.CultureInfo.InvariantCulture);
        _delays.Clear();
        foreach (var r in reports)
        {
            if (r.Date.Length > 0 && r.Date != today) continue;
            if (_delays.Count >= MaxReports) break;
            var planned = Local(r.Time - r.Delay).TimeOfDay.TotalSeconds;
            _delays[(r.Number, r.Code, Minute(planned))] = new TrainDelay(Math.Max(0, r.Delay), r.Cancelled);
        }
        return reports.Count > 0;
    }

    private static DateTime Local(long unix) => TimeZoneInfo.ConvertTimeFromUtc(DateTimeOffset.FromUnixTimeSeconds(unix).UtcDateTime, Netherlands);

    private static int Minute(double secondsOfDay) => (int)Math.Round(secondsOfDay / 60) % 1440;

    /// <summary>The reports of one station, for a guest near it; the minute is the planned one of the day.</summary>
    public void CopyStation(string stationCode, List<(string Number, int Minute, TrainDelay Delay)> into)
    {
        foreach (var ((number, code, minute), delay) in _delays)
            if (string.Equals(code, stationCode, StringComparison.OrdinalIgnoreCase)) into.Add((number, minute, delay));
    }

    /// <summary>A report as it came from the one who asked the source.</summary>
    public void Set(string number, string stationCode, int minute, TrainDelay delay) =>
        _delays[(number, stationCode.ToLowerInvariant(), minute)] = delay;

    public TrainDelay? Delay(string number, string stationCode, int departureSeconds) =>
        _delays.TryGetValue((number, stationCode.ToLowerInvariant(), Minute(departureSeconds % 86400)), out var d) ? d : null;
}

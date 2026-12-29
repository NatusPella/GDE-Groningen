namespace Gde.Transit;

/// <summary>
/// Live trains and buses together. Only one machine per session runs this (the one that simulates); it is an
/// execution detail, not a right, and moves along when another one takes over.
/// </summary>
public sealed class LiveTransit
{
    private readonly LivePoller _busPoll, _trainPoll;
    private readonly Func<long> _now;

    public LiveBuses Buses { get; }
    public LiveTrains Trains { get; }
    public bool Enabled => _buses || _trains;
    private bool _buses, _trains;
    public int Requests => _busPoll.Requests + _trainPoll.Requests;

    /// <param name="now">Unix milliseconds.</param>
    public LiveTransit(ILiveSource source, IReadOnlyList<ServiceLine> lines, IEnumerable<string> stationCodes, Func<long> now, Func<double>? jitter = null)
    {
        _now = now;
        Buses = new LiveBuses(lines, now);
        Trains = new LiveTrains(stationCodes);
        // the bus feed refused at one request per 75 s
        _busPoll = new LivePoller(source, LiveFeed.BusPositions, 90_000, jitter);
        _trainPoll = new LivePoller(source, LiveFeed.TrainUpdates, 60_000, jitter);
    }

    public LiveState BusState => !_buses ? LiveState.Off : Buses.Count > 0 ? LiveState.Live : _busPoll.Fresh(_now()) ? LiveState.Timetable : LiveState.Loading;
    public LiveState TrainState => !_trains ? LiveState.Off : _trainPoll.Fresh(_now()) ? LiveState.Live : LiveState.Timetable;

    public void Tick(bool enabled) => Tick(enabled, enabled);

    /// <summary>Each feed has its own switch; one that is off is forgotten and not asked for.</summary>
    public void Tick(bool buses, bool trains)
    {
        if (_buses && !buses)
        {
            Buses.Clear();
            _busPoll.Reset();
        }
        if (_trains && !trains)
        {
            Trains.Clear();
            _trainPoll.Reset();
        }
        (_buses, _trains) = (buses, trains);
        if (!Enabled) return;
        var now = _now();
        if (buses) _busPoll.Tick(now, Buses.Read, Buses.Clear);
        if (!trains) return;
        _trainPoll.Tick(now, data => Trains.Read(data, now / 1000), Trains.Clear);
        // a source that has been silent too long no longer counts
        if (!_trainPoll.Fresh(now)) Trains.Clear();
    }
}

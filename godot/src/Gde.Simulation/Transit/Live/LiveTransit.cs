using Gde.Terrain;

namespace Gde.Transit;

/// <summary>The two public feeds (constitution 4f): read only, fixed address, nothing about a player.</summary>
public enum LiveFeed { BusPositions, TrainUpdates }

/// <summary>Reason: netwerk, time-out, status, te-groot; null when it went well.</summary>
public sealed record LiveResponse(byte[] Data, string? Reason = null, int Status = 0);

/// <summary>Where the bytes come from. The game gives the real one; tests give recorded or made up answers.</summary>
public interface ILiveSource
{
    Task<LiveResponse> Fetch(LiveFeed feed);
}

public enum LiveState { Off, Loading, Live, Timetable }

/// <summary>
/// The rhythm of one feed (game/js/buslive.js): at most one request at a time, a slower pace after errors, and the
/// last good answer only counts for three minutes.
/// </summary>
public sealed class LivePoller(ILiveSource source, LiveFeed feed, long interval, Func<double>? jitter = null)
{
    private const long MaxInterval = 600_000, Stale = 180_000;
    private readonly Func<double> _jitter = jitter ?? (() => 1 + (Random.Shared.NextDouble() * 2 - 1) * 0.15);
    private Task<LiveResponse>? _running;
    private long _next, _lastGood = -1;
    private int _failures;

    public int Requests { get; private set; }
    public bool Fresh(long now) => _lastGood >= 0 && now - _lastGood <= Stale;

    /// <summary>
    /// Asks when it is time and hands over an answer that has arrived. <paramref name="read"/> returns false for a
    /// damaged file; <paramref name="drop"/> throws the live data away, so the own timetable takes over at once.
    /// </summary>
    public void Tick(long now, Func<byte[], bool> read, Action drop)
    {
        if (_running is { IsCompleted: true } done)
        {
            _running = null;
            var response = done.IsCompletedSuccessfully ? done.Result : new LiveResponse([], "netwerk");
            if (response.Reason is null && read(response.Data)) (_failures, _lastGood, _next) = (0, now, now + Wait(1));
            else
            {
                _failures++;
                _next = now + (response.Status == 503 ? MaxInterval : Wait(1L << Math.Min(_failures, 6)));
                // too often asked: the source works, what we have stays valid
                if (response.Status != 429)
                {
                    _lastGood = -1;
                    drop();
                }
            }
        }
        if (_running is null && now >= _next)
        {
            _next = now + interval;
            Requests++;
            _running = source.Fetch(feed);
        }
    }

    private long Wait(long factor) => Math.Min(MaxInterval, (long)(interval * factor * _jitter()));

    public void Reset() => (_running, _next, _lastGood, _failures) = (null, 0, -1, 0);
}

using Gde.Core;

namespace Gde.Ui;

/// <summary>A temporary message. The view fills {0} with the argument's text or the amount, and puts the sender in front.</summary>
public readonly record struct Notice(TextKey Text, TextKey? Argument = null, long? Amount = null, TextKey? From = null,
    int Priority = Notice.Info)
{
    /// <summary>The order of notifyqueue.js: higher goes first.</summary>
    public const int Tip = 1, Info = 3, Mission = 7, Urgent = 9;
}

/// <summary>Which notices are shown; all of them are logged.</summary>
public enum NoticeLevel { All, Important }

/// <summary>
/// One notice at a time, with the durations of the JavaScript game (noticetiming.js) and the priorities of
/// notifyqueue.js: the most important waiting one goes first, danger cuts off what is less, and what waits too
/// long lapses (it stays in the log).
/// </summary>
public sealed partial class NoticeQueue
{
    public const int Capacity = 8, LogCapacity = 50;
    /// <summary>Waiting longer than this and it lapses, unless it is about a mission.</summary>
    public const double MaxAge = 20;
    private readonly List<(Notice Notice, double? Clock)> _log = [];
    private readonly List<(Notice Notice, double Seconds, double Age)> _waiting = [];
    private double _left;

    public NoticeLevel Level { get; set; }
    /// <summary>The setting "Leestijd": how much longer a message stays.</summary>
    public double TimeFactor { get; set; } = 1;
    /// <summary>"Geen timer": the message stays three times as long; explanation cards wait for a key.</summary>
    public bool Hold { get; set; }

    /// <summary>Every message so far, oldest first, also those that were dropped before they were shown.</summary>
    public IReadOnlyList<(Notice Notice, double? Clock)> Log => _log;
    /// <summary>The game clock in minutes, stamped on what is logged.</summary>
    public double? Clock { get; set; }
    public Notice? Current { get; private set; }
    public double Duration { get; private set; }
    public double Left => _left;
    /// <summary>1 when it appears, 0 when it goes: the running-out bar.</summary>
    public double Remaining => Duration > 0 ? Left / Duration : 0;
    public int Waiting => _waiting.Count;

    /// <summary>2 s plus 15 characters per second, rounded up to 4, 6, 9 or 10 seconds.</summary>
    public static double SecondsFor(int characters)
    {
        var seconds = 2 + characters / 15.0;
        return seconds <= 4 ? 4 : seconds <= 6 ? 6 : seconds <= 9 ? 9 : 10;
    }

    // status lines of the game itself are not messages
    private static readonly string[] Unlogged = ["ui.autosaved"];

    private void Keep(Notice notice)
    {
        if (Unlogged.Contains(notice.Text.Id) || _log.Count > 0 && _log[^1].Notice == notice) return;
        if (_log.Count >= LogCapacity) _log.RemoveAt(0);
        _log.Add((notice, Clock));
    }

    /// <summary>For the log only: something else on screen says it already.</summary>
    public void Record(Notice notice) => Keep(notice);

    public void Add(Notice notice, int characters)
    {
        // the briefing and the stage can give the same instruction: once is enough
        if (notice.Priority == Notice.Mission && notice.Amount is null && (Same(Current, notice) || _waiting.Exists(w => Same(w.Notice, notice)))) return;
        Keep(notice);
        if (Level == NoticeLevel.Important && notice.Priority < Notice.Mission) return;
        var seconds = SecondsFor(characters) * (Hold ? 3 : TimeFactor);
        if (Current is { } showing && notice.Priority >= Notice.Urgent && showing.Priority < notice.Priority)
        {
            _waiting.Insert(0, (showing, Duration, 0));
            Show(notice, seconds);
        }
        else
        {
            _waiting.Add((notice, seconds, 0));
            if (Current is null) Next();
        }
        // the oldest of the least important goes
        while (_waiting.Count > Capacity)
        {
            var drop = 0;
            for (var i = 1; i < _waiting.Count; i++)
                if (_waiting[i].Notice.Priority < _waiting[drop].Notice.Priority) drop = i;
            _waiting.RemoveAt(drop);
            Missed();
        }
    }

    private static bool Same(Notice? shown, Notice notice) =>
        shown is { Amount: null } n && n.Text == notice.Text && n.Argument == notice.Argument;

    /// <summary>A status message that cannot wait ("Opgeslagen"): it replaces what is on screen.</summary>
    public void Replace(Notice notice, int characters)
    {
        Keep(notice);
        Show(notice, SecondsFor(characters) * (Hold ? 3 : TimeFactor));
    }

    public void Clear()
    {
        _waiting.Clear();
        _log.Clear();
        (Current, Duration, _left) = (null, 0, 0);
    }

    /// <summary>Time stands still while <paramref name="held"/> (menu, pause, scene).</summary>
    public void Tick(double delta, bool held = false)
    {
        if (held) return;
        _now += delta;
        for (var i = _waiting.Count - 1; i >= 0; i--)
        {
            var (notice, seconds, age) = _waiting[i];
            if (age + delta > MaxAge && notice.Priority < Notice.Mission)
            {
                _waiting.RemoveAt(i);
                Missed();
            }
            else _waiting[i] = (notice, seconds, age + delta);
        }
        _left -= delta;
        if (Current is null ? _waiting.Count > 0 : _left <= 0) Next();
    }

    private void Show(Notice notice, double seconds)
    {
        Rhythm?.Shown(notice, _now);
        (More, _missed) = (_missed, 0);
        (Current, Duration, _left) = (notice, seconds, seconds);
    }

    private void Next()
    {
        var best = Best();
        if (best < 0)
        {
            (Current, Duration, _left) = (null, 0, 0);
            return;
        }
        var (next, length, _) = _waiting[best];
        _waiting.RemoveAt(best);
        Show(next, length);
    }
}

using Gde.Core;

namespace Gde.Ui;

/// <summary>A temporary message. The view fills {0} with the argument's text or the amount, and puts the sender in front.</summary>
public readonly record struct Notice(TextKey Text, TextKey? Argument = null, long? Amount = null, TextKey? From = null);

/// <summary>One notice at a time, with the durations of the JavaScript game (noticetiming.js).</summary>
public sealed class NoticeQueue
{
    public const int Capacity = 8, LogCapacity = 50;
    private readonly List<(Notice Notice, double? Clock)> _log = [];
    private readonly Queue<(Notice Notice, double Seconds)> _waiting = new();

    /// <summary>Every message so far, oldest first, also those that were dropped before they were shown.</summary>
    public IReadOnlyList<(Notice Notice, double? Clock)> Log => _log;
    /// <summary>The game clock in minutes, stamped on what is logged.</summary>
    public double? Clock { get; set; }
    public Notice? Current { get; private set; }
    public double Duration { get; private set; }
    public double Left { get; private set; }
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
    private static readonly string[] Unlogged = ["ui.loading", "ui.autosaved"];

    private void Keep(Notice notice)
    {
        if (Unlogged.Contains(notice.Text.Id) || _log.Count > 0 && _log[^1].Notice == notice) return;
        if (_log.Count >= LogCapacity) _log.RemoveAt(0);
        _log.Add((notice, Clock));
    }

    public void Add(Notice notice, int characters)
    {
        Keep(notice);
        if (_waiting.Count >= Capacity) _waiting.Dequeue();
        _waiting.Enqueue((notice, SecondsFor(characters)));
        if (Current is null) Next();
    }

    /// <summary>A status message that cannot wait ("Opgeslagen"): it replaces what is on screen.</summary>
    public void Replace(Notice notice, int characters)
    {
        Keep(notice);
        (Current, Duration) = (notice, SecondsFor(characters));
        Left = Duration;
    }

    public void Clear()
    {
        _waiting.Clear();
        _log.Clear();
        (Current, Duration, Left) = (null, 0, 0);
    }

    /// <summary>Time stands still while <paramref name="held"/> (menu, pause, scene).</summary>
    public void Tick(double delta, bool held = false)
    {
        if (held || Current is null) return;
        Left -= delta;
        if (Left <= 0) Next();
    }

    private void Next()
    {
        if (_waiting.TryDequeue(out var next))
        {
            (Current, Duration) = next;
            Left = Duration;
        }
        else (Current, Duration, Left) = (null, 0, 0);
    }
}

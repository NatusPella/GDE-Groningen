namespace Gde.Ui;

/// <summary>
/// The rhythm on top of the one queue (notifydirector.js): not "five messages at once and then nothing". Only
/// informational messages (tips, unlocks, chatter) wait for their turn; danger, the mission and the answer to what
/// you just did never do.
/// </summary>
public sealed class NoticeRhythm
{
    /// <summary>Seconds since any message that was no danger, and since the last informational one; at most so many a minute.</summary>
    public const double AnyGap = 10, InformationalGap = 20, Window = 60;
    public const int PerMinute = 4;

    private readonly double[] _recent = new double[PerMinute];
    private int _next;
    private double _any = -1e9, _informational = -1e9;

    public NoticeRhythm() => Array.Fill(_recent, -1e9);

    public static bool Informational(in Notice notice) => notice.Priority < Notice.Info;

    public bool May(in Notice notice, double now) =>
        !Informational(notice) || now - _any >= AnyGap && now - _informational >= InformationalGap && now - _recent[_next] >= Window;

    public void Shown(in Notice notice, double now)
    {
        if (notice.Priority >= Notice.Urgent) return;
        _any = now;
        // important ones share the gap, but only the informational ones count for the limit
        if (!Informational(notice)) return;
        _informational = now;
        _recent[_next] = now;
        _next = (_next + 1) % PerMinute;
    }
}

public sealed partial class NoticeQueue
{
    public const int MostCounted = 9;

    private double _now;
    private int _missed;

    /// <summary>Spreads the informational messages; without it everything comes as soon as there is room.</summary>
    public NoticeRhythm? Rhythm { get; set; }

    /// <summary>"en N meer": how many messages were left out before the one on screen (they stay in the log).</summary>
    public int More { get; private set; }

    /// <summary>What no longer holds goes, on screen or waiting.</summary>
    public void Drop(string id)
    {
        _waiting.RemoveAll(w => w.Notice.Text.Id == id);
        if (Current?.Text.Id == id) Next();
    }

    /// <summary>The player sends the message on screen away.</summary>
    public void Dismiss()
    {
        if (Current is not null) Next();
    }

    private void Missed() => _missed = Math.Min(MostCounted + 1, _missed + 1);

    // the most important one that may come now; -1 when everything waits for its turn
    private int Best()
    {
        var best = -1;
        for (var i = 0; i < _waiting.Count; i++)
            if ((Rhythm is null || Rhythm.May(_waiting[i].Notice, _now)) && (best < 0 || _waiting[i].Notice.Priority > _waiting[best].Notice.Priority))
                best = i;
        return best;
    }
}

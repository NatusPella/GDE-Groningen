namespace Gde.Ui;

/// <summary>
/// The one queue for calls and messages in free play (freeplayphone.js): now and then, at most once in a while, and never
/// during action. What belongs to the story or to the act of the moment does not come by here.
/// Multiplayer: every player has an own queue with an own action; nothing extra goes over the network.
/// </summary>
public sealed class FreeplayQueue<T>
{
    public const double GapSeconds = 150, CalmSeconds = 8, MaxWaitSeconds = 900;
    public const int MaxWaiting = 8;

    private readonly List<(T Item, double At)> _waiting = [];
    private double _last = double.NegativeInfinity, _calm;

    public int Count => _waiting.Count;

    /// <returns>What fell out of the queue: it goes to the messages unread.</returns>
    public T? Offer(T item, double now)
    {
        _waiting.Add((item, now));
        if (_waiting.Count <= MaxWaiting) return default;
        var oldest = _waiting[0].Item;
        _waiting.RemoveAt(0);
        return oldest;
    }

    /// <summary>One step: hands out at most one waiting item when it has been quiet long enough, plus everything that waited too long.</summary>
    public void Step(double delta, double now, bool busy, List<T> release)
    {
        while (_waiting.Count > 0 && now - _waiting[0].At > MaxWaitSeconds)
        {
            release.Add(_waiting[0].Item);
            _waiting.RemoveAt(0);
        }
        if (busy) { _calm = 0; return; }
        _calm += Math.Max(0, delta);
        if (_waiting.Count == 0 || _calm < CalmSeconds || now - _last < GapSeconds) return;
        _last = now;
        release.Add(_waiting[0].Item);
        _waiting.RemoveAt(0);
    }
}

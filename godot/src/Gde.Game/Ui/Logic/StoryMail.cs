using Gde.Core;
using Gde.Story;

namespace Gde.Ui;

/// <summary>
/// Story messages wait until the player is free and are not shown once their moment has passed (game/js/validity.js).
/// The phone keeps every message, so a dropped one can still be read there.
/// Multiplayer: every player has an own queue on their own screen; nothing extra goes over the network.
/// </summary>
public sealed class StoryMail
{
    public const double LifeSeconds = 300, GapSeconds = 4;

    private readonly Queue<(StoryMessage Message, double Until, int Step)> _waiting = [];
    private double _now, _next;

    public int Count => _waiting.Count;

    public void Offer(StoryMessage message, int step) => _waiting.Enqueue((message, _now + LifeSeconds, step));

    /// <summary>One frame; hands out at most one message, and none while the player is busy.</summary>
    public StoryMessage? Step(double delta, int step, bool busy)
    {
        _now += delta;
        while (_waiting.TryPeek(out var head) && (_now > head.Until || step > head.Step)) _waiting.Dequeue();
        if (busy || _now < _next || !_waiting.TryDequeue(out var due)) return null;
        _next = _now + GapSeconds;
        return due.Message;
    }
}

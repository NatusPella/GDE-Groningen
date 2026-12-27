using Gde.Core;

namespace Gde.Ui;

/// <summary>The big moments of bigmoment.js. "Opgepakt" is the arrest screen of the city.</summary>
public enum MomentKind { Passed, Failed, NewArea, WantedUp, WantedDown, ShiftDone, Milestone }

/// <summary>A moment: an exclamation, the Dutch line under it, and what goes with it. Title replaces the exclamation (a place or a name).</summary>
public sealed record BigMoment(MomentKind Kind, TextKey Head, TextKey Line, string? Title = null, long Reward = 0, int Stars = 0)
{
    public TextKey Small => new($"ui.moment.{Kind.ToString().ToLowerInvariant()}.small");
    public double Seconds => Kind switch
    {
        MomentKind.WantedUp or MomentKind.WantedDown => 1.8,
        MomentKind.NewArea or MomentKind.ShiftDone => 3.6,
        MomentKind.Milestone => 4.6,
        _ => 4.2,
    };
    /// <summary>A band over the screen, a card in the upper part, or a tag at the edge.</summary>
    public MomentForm Form => Kind switch
    {
        MomentKind.Passed or MomentKind.Failed => MomentForm.Band,
        MomentKind.WantedUp or MomentKind.WantedDown => MomentForm.Edge,
        _ => MomentForm.Place,
    };

    public static BigMoment Of(MomentKind kind, string? title = null, long reward = 0, int stars = 0)
    {
        var name = kind.ToString().ToLowerInvariant();
        return new(kind, new($"ui.moment.{name}.head"), new($"ui.moment.{name}.line"), title, reward, stars);
    }
}

public enum MomentForm { Band, Place, Edge }

/// <summary>
/// One moment at a time and at most three waiting. Local to one player: nothing here is sent over the network. A
/// new wanted level replaces the one before it; an area is greeted once per session.
/// </summary>
public sealed class BigMomentQueue
{
    public const int MaxWaiting = 3;

    private readonly List<BigMoment> _waiting = [];
    private readonly HashSet<string> _areas = [];
    private double _left;

    public BigMoment? Current { get; private set; }
    public int Waiting => _waiting.Count;

    /// <summary>True the first time this session.</summary>
    public bool FirstVisit(string area) => _areas.Add(area);

    public void Add(BigMoment moment)
    {
        if (moment.Form == MomentForm.Edge)
        {
            _waiting.RemoveAll(m => m.Form == MomentForm.Edge);
            if (Current?.Form == MomentForm.Edge) Current = null;
        }
        if (_waiting.Count >= MaxWaiting)
        {
            // the outcome of a mission is never the one that goes
            var drop = _waiting.FindIndex(m => m.Form != MomentForm.Band);
            if (drop < 0 && moment.Form != MomentForm.Band) return;
            _waiting.RemoveAt(Math.Max(0, drop));
        }
        _waiting.Add(moment);
        if (Current is null) Next();
    }

    /// <summary>Time stands still while <paramref name="held"/> (menu, another screen, film).</summary>
    public void Tick(double delta, bool held = false)
    {
        if (held || Current is null) return;
        if ((_left -= delta) <= 0) Next();
    }

    public void Clear()
    {
        _waiting.Clear();
        Current = null;
    }

    private void Next()
    {
        Current = null;
        if (_waiting.Count == 0) return;
        (Current, _left) = (_waiting[0], _waiting[0].Seconds);
        _waiting.RemoveAt(0);
    }
}

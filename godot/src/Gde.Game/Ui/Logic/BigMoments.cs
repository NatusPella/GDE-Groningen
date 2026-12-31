using Gde.Core;

namespace Gde.Ui;

/// <summary>The big moments of bigmoment.js. "Opgepakt" is the arrest screen of the city.</summary>
public enum MomentKind { Passed, Failed, NewArea, WantedUp, WantedDown, ShiftDone, Milestone, Recap, Started }

/// <summary>A moment: an exclamation, the Dutch line under it, and what goes with it. Title replaces the exclamation (a place or a name).</summary>
public sealed record BigMoment(MomentKind Kind, TextKey Head, TextKey Line, string? Title = null, long Reward = 0, int Stars = 0)
{
    /// <summary>An errand is not a mission: a card may say its own small line.</summary>
    public TextKey? SmallKey { get; init; }
    /// <summary>A small, short card: a talk step or an errand.</summary>
    public bool Brief { get; init; }
    /// <summary>What goes under the small line, already in words.</summary>
    public string[] Lines { get; init; } = [];
    public TextKey Small => SmallKey ?? new($"ui.moment.{Kind.ToString().ToLowerInvariant()}.small");
    public double Seconds => Brief ? 2.6 : Kind switch
    {
        MomentKind.WantedUp or MomentKind.WantedDown => 1.8,
        MomentKind.NewArea or MomentKind.ShiftDone => 3.6,
        MomentKind.Milestone => 4.6,
        // long enough to read where the story stood
        MomentKind.Recap => 9,
        MomentKind.Passed => Lines.Length > 1 ? 6 : 4.2,
        _ => 4.2,
    };
    /// <summary>
    /// The big banner, also while driving. For passing or failing a story mission and nothing else: the big notice was
    /// taken away once because trivia used it. Only <see cref="AsOutcomeOf"/> can set it (DESIGN_SYSTEM.md, "Big moments").
    /// </summary>
    public bool Banner { get; private init; }

    public BigMoment AsOutcomeOf(Gde.Story.StepDef step) =>
        this with { Banner = step.Kind == Gde.Story.StepKind.Mission && !Brief && Kind is MomentKind.Passed or MomentKind.Failed };

    /// <summary>The outcome of a mission, a place or milestone, or a flash at the edge; the first two are small cards.</summary>
    public MomentForm Form => Brief ? MomentForm.Place : Kind switch
    {
        MomentKind.Passed or MomentKind.Failed or MomentKind.Started => MomentForm.Band,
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
/// One moment at a time and at most three waiting. Local to one player: nothing here is sent over the network. The
/// wanted level has its own stars and no card; an area is greeted once per session.
/// </summary>
public sealed class BigMomentQueue
{
    public const int MaxWaiting = 3;

    private readonly List<BigMoment> _waiting = [];
    private readonly HashSet<string> _areas = [];
    private double _left;

    public BigMoment? Current { get; private set; }
    public int Waiting => _waiting.Count;
    /// <summary>A failure still has to be told: the sheet that asks for another go waits for it.</summary>
    public bool FailurePending => Current?.Kind == MomentKind.Failed || _waiting.Exists(m => m.Kind == MomentKind.Failed);

    /// <summary>True the first time this session.</summary>
    public bool FirstVisit(string area) => _areas.Add(area);

    public void Add(BigMoment moment)
    {
        // the block of stars says it: a second card would be a second message
        if (moment.Kind is MomentKind.WantedUp or MomentKind.WantedDown) return;
        // a milestone without a name is what the message already says
        if (moment.Kind == MomentKind.Milestone && moment.Title is null) return;
        if (moment.Kind == MomentKind.NewArea)
        {
            var village = PlaceNames.Village(moment.Title ?? "");
            if (village.Length == 0) return;
            moment = moment with { Title = village };
        }
        // the start card of a step that is already over is old news: a film or a drive held it back
        // a failure has no title of its own
        if (moment.Kind is MomentKind.Passed or MomentKind.Failed)
        {
            bool Over(BigMoment m) => m.Kind == MomentKind.Started && (moment.Title is null || m.Title == moment.Title);
            _waiting.RemoveAll(Over);
            if (Current is { } shown && Over(shown)) Next();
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

    /// <summary>After a journey the name of the place that was left no longer holds.</summary>
    public void Jumped()
    {
        _waiting.RemoveAll(m => m.Kind == MomentKind.NewArea);
        if (Current?.Kind == MomentKind.NewArea) Next();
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

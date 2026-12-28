using Gde.Core;

namespace Gde.Net;

/// <summary>A player fell away: the link went quiet, they did not choose to leave.</summary>
public sealed record PlayerDropped(PlayerId Player) : IEvent;

/// <summary>Stop waiting; any player may say so.</summary>
public sealed record ResumeWorldCommand(PlayerId Player) : ICommand;

/// <summary>The world stands still for this player, or goes on again.</summary>
public sealed record WorldHeld(PlayerId Player, bool Held) : IEvent;

/// <summary>
/// Waiting for somebody who fell away (the wait screen of the JavaScript game). Nothing pauses by itself: the players who are still
/// there vote for it (topic "wait:&lt;player&gt;"), and while it holds only the votes and this go on. It ends when the
/// player is back, when anybody says so, or after five minutes.
/// </summary>
public sealed class WaitSystem : ISystem, IHolds, IRunsWhileHeld
{
    public const double MaxSeconds = 300;
    private const string Prefix = "wait:";

    private PlayerId? _missing;
    private long _until;

    public string Key => "net.wait";

    public bool Held => _missing is not null;

    public static string Topic(PlayerId player) => Prefix + player.Value.ToString(System.Globalization.CultureInfo.InvariantCulture);

    public static PlayerId? Of(string topic) =>
        topic.StartsWith(Prefix, StringComparison.Ordinal) && int.TryParse(topic.AsSpan(Prefix.Length), out var id) ? new PlayerId(id) : null;

    public void Handle(ICommand command, SimContext context)
    {
        if (command is ResumeWorldCommand) Release(context);
    }

    public void Tick(SimContext context)
    {
        if (_missing is not null && context.Tick >= _until) Release(context);
    }

    public void On(IEvent happened, SimContext context)
    {
        switch (happened)
        {
            case VoteResolved { Kind: VoteKind.Group, Outcome: VoteOutcome.Yes } vote when Of(vote.Topic) is { } who:
                // only for somebody who is really gone
                if (_missing is not null || context.Find(who) is not { Connected: false }) return;
                (_missing, _until) = (who, context.Tick + (long)(MaxSeconds / context.Delta));
                context.Publish(new WorldHeld(who, true));
                break;
            case PlayerJoined joined when joined.Player == _missing:
                Release(context);
                break;
        }
    }

    private void Release(SimContext context)
    {
        if (_missing is not { } who) return;
        _missing = null;
        context.Publish(new WorldHeld(who, false));
    }

    public void Reset() => _missing = null;
}

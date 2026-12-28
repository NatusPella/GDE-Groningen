using Gde.Activities;
using Gde.Core;
using Gde.Net;

namespace Gde.Game.Multiplayer;

/// <summary>
/// The overview of an evening together (game/js/avondoverzicht.js): every player counts what they saw themselves,
/// only in memory. No free text, no money of others, and a vote to remove somebody is not part of it.
/// </summary>
public sealed class Evening
{
    private const int MaxEntries = 40;

    private readonly Dictionary<string, int> _played = new(StringComparer.Ordinal);
    private readonly Dictionary<PlayerId, int> _wins = [];
    // the same game ends once per player: one event each, counted as one time
    private readonly Dictionary<string, double> _lastSeen = new(StringComparer.Ordinal);
    private double _seconds;
    private int _decided, _rejected;

    public int Minutes => Math.Max(1, (int)Math.Round(_seconds / 60));

    public void Pass(double seconds) => _seconds += seconds;

    public void Observe(IEvent happened)
    {
        switch (happened)
        {
            case ActivityFinished done:
                if (!_lastSeen.TryGetValue(done.Activity, out var at) || _seconds - at > 5)
                    if (_played.Count < MaxEntries || _played.ContainsKey(done.Activity))
                        _played[done.Activity] = _played.GetValueOrDefault(done.Activity) + 1;
                _lastSeen[done.Activity] = _seconds;
                if (done.Place == 1) _wins[done.Player] = _wins.GetValueOrDefault(done.Player) + 1;
                break;
            case FriendlyPlayed match:
                _played[""] = _played.GetValueOrDefault("") + 1;
                if (match.For != match.Against)
                {
                    var winner = match.For > match.Against ? match.Home : match.Away;
                    _wins[winner] = _wins.GetValueOrDefault(winner) + 1;
                }
                break;
            case VoteResolved vote when vote.Kind == VoteKind.Group:
                if (vote.Outcome == VoteOutcome.Yes) _decided++;
                else if (vote.Outcome == VoteOutcome.No) _rejected++;
                break;
        }
    }

    /// <summary>At most six lines, none when nothing was done together.</summary>
    /// <param name="title">The name of an activity; "" is a friendly between clubs.</param>
    public List<string> Lines(Func<string, string> text, Func<string, string> title, Func<PlayerId, string> name)
    {
        var lines = new List<string>();
        if (_played.Count == 0 && _decided == 0 && _rejected == 0) return lines;
        lines.Add(string.Format(text("together.evening.time"), Minutes));
        foreach (var (activity, times) in _played.OrderByDescending(p => p.Value).ThenBy(p => p.Key, StringComparer.Ordinal).Take(3))
            lines.Add(string.Format(text("together.evening.played"), title(activity), times));
        if (_wins.Count > 0)
        {
            var (best, wins) = _wins.OrderByDescending(w => w.Value).ThenBy(w => w.Key.Value).First();
            lines.Add(string.Format(text("together.evening.wins"), name(best), wins));
        }
        if (_decided + _rejected > 0) lines.Add(string.Format(text("together.evening.votes"), _decided, _rejected));
        return lines;
    }
}

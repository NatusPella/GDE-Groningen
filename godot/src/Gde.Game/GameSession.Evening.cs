using System.Text.Json.Nodes;
using Gde.Activities;
using Gde.Core;
using Gde.Game.Multiplayer;
using Gde.Net;
using Gde.SideJobs;
using Gde.Story;
using Gde.Town;

namespace Gde.Game;

/// <summary>
/// "Jullie avond" (game/js/avondoverzicht.js): what was done together since the game was opened. It belongs to the group,
/// is the same for everybody and is not saved.
/// </summary>
public sealed class EveningSystem : ISystem, IPlayerState
{
    private const int MostEntries = 40, MostVotes = 12;

    private readonly List<(string Name, string Winner)> _done = [];
    private int _yes, _no;
    private long _togetherTicks;

    public string Key => "town.evening";

    /// <summary>What was done: the key of an activity, job or story step, and who won (or nobody).</summary>
    public IReadOnlyList<(string Name, string Winner)> Done => _done;
    public int Agreed => _yes;
    public int Rejected => _no;
    public int Minutes => (int)(_togetherTicks * Simulation.TickSeconds / 60);
    /// <summary>Only an evening on which something was done together has an overview.</summary>
    public bool Anything => _done.Count > 0;

    private static bool Together(SimContext context)
    {
        var connected = 0;
        for (var i = 0; i < context.Players.Count; i++)
            if (context.Players[i].Connected) connected++;
        return connected > 1;
    }

    public void Handle(ICommand command, SimContext context) { }

    public void Tick(SimContext context)
    {
        if (Together(context)) _togetherTicks++;
    }

    public void On(IEvent happened, SimContext context)
    {
        if (!Together(context)) return;
        switch (happened)
        {
            case ActivityFinished finished:
                var name = "activity:" + finished.Activity;
                if (finished.Place == 1) Add(name, context.Find(finished.Player)?.Name ?? "");
                // one line for a round, whoever finished
                else if (finished.Place == 0 && _done.LastOrDefault().Name != name) Add(name, "");
                break;
            case FriendlyPlayed match:
                var winner = match.For == match.Against ? default : match.For > match.Against ? match.Home : match.Away;
                Add("friendly", match.For == match.Against ? "" : context.Find(winner)?.Name ?? "");
                break;
            case SideJobShiftDone:
                Add("job", "");
                break;
            case StepCompleted when _done.LastOrDefault().Name != "step":
                Add("step", "");
                break;
            case VoteResolved { Kind: VoteKind.Group } vote:
                if (vote.Outcome == VoteOutcome.Yes) _yes = Math.Min(MostVotes, _yes + 1);
                else _no = Math.Min(MostVotes, _no + 1);
                break;
        }
    }

    private void Add(string name, string winner)
    {
        _done.Add((name, winner));
        if (_done.Count > MostEntries) _done.RemoveAt(0);
    }

    /// <summary>The short overview shown after a session: at most six lines, none when nothing was done together.</summary>
    /// <param name="title">The name of an entry of <see cref="Done"/>.</param>
    public List<string> Lines(Func<string, string> text, Func<string, string> title)
    {
        var lines = new List<string>();
        if (_done.Count == 0 && _yes == 0 && _no == 0) return lines;
        lines.Add(string.Format(text("together.evening.time"), Math.Max(1, Minutes)));
        foreach (var group in _done.GroupBy(d => d.Name).OrderByDescending(g => g.Count()).ThenBy(g => g.Key, StringComparer.Ordinal).Take(3))
            lines.Add(string.Format(text("together.evening.played"), title(group.Key), group.Count()));
        var best = _done.Where(d => d.Winner.Length > 0).GroupBy(d => d.Winner).OrderByDescending(g => g.Count()).ThenBy(g => g.Key, StringComparer.Ordinal).FirstOrDefault();
        if (best is not null) lines.Add(string.Format(text("together.evening.wins"), best.Key, best.Count()));
        if (_yes + _no > 0) lines.Add(string.Format(text("together.evening.votes"), _yes, _no));
        return lines;
    }

    public JsonNode Save() => new JsonObject();

    public void Load(JsonNode data) => Reset();

    public void Reset()
    {
        _done.Clear();
        (_yes, _no, _togetherTicks) = (0, 0, 0);
    }

    public JsonNode? Describe(PlayerId player) => !Anything ? null : new JsonObject
    {
        ["done"] = new JsonArray(_done.Select(d => (JsonNode)new JsonArray(d.Name, d.Winner)).ToArray()),
        ["yes"] = _yes, ["no"] = _no, ["ticks"] = _togetherTicks,
    };

    public void Mirror(PlayerId player, JsonNode? state)
    {
        Reset();
        if (state is not JsonObject o) return;
        foreach (var entry in o["done"]!.AsArray()) _done.Add(((string)entry![0]!, (string)entry[1]!));
        (_yes, _no, _togetherTicks) = ((int)o["yes"]!, (int)o["no"]!, (long)o["ticks"]!);
    }
}

public sealed partial class GameSession
{
    public EveningSystem Evening { get; } = new();
}

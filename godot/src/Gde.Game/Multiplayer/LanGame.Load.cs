using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Net;
using Gde.Saving;

namespace Gde.Game.Multiplayer;

// loading in a session: a proposal, a vote of the group, then the proposer sends the saved game (see GroupLoad)
public sealed partial class LanGame
{
    private readonly GroupLoadSystem _load = null!;
    private (string Topic, SaveDocument Document)? _proposed;
    /// <summary>The own load vote that is open; another proposal does not replace it.</summary>
    private int? _proposedVote;
    private int? _loadsSeen;

    /// <summary>Puts the running world away before the group's saved game replaces it.</summary>
    public Action? BeforeGroupLoad { get; set; }

    /// <summary>The world this side runs was replaced by a saved game: the screens take it over.</summary>
    public Action? GroupLoaded { get; set; }

    /// <summary>Puts "load this slot" of this machine to the group; any player may.</summary>
    public void ProposeLoad(int slot)
    {
        if (_proposedVote is not null) return;
        if (_session.Saves.Load(slot) is not { Document: { } document, Status: not ReadStatus.Newer }) return;
        var topic = GroupLoad.Topic(document.SavedAt);
        _proposed = (topic, document);
        Submit(new ProposeGroupVoteCommand(Me, topic));
    }

    private void SendProposed(IEvent happened)
    {
        switch (happened)
        {
            case VoteOpened v when v.Proposer == Me && v.Topic == _proposed?.Topic:
                _proposedVote = v.Vote;
                break;
            case VoteResolved v when v.Proposer == Me && v.Topic == _proposed?.Topic:
                _proposedVote = null;
                if (v.Outcome != VoteOutcome.Yes) _proposed = null;
                else if (GroupLoad.Pack(_proposed!.Value.Document.State) is { Length: > 0 } pack) Submit(new LoadGameCommand(Me, v.Vote, pack));
                break;
        }
    }

    // between two ticks of the side that runs the session
    private void LoadAgreed()
    {
        if (_load.Apply(BeforeGroupLoad) is null) return;
        GroupLoaded?.Invoke();
    }

    // a guest who proposed the game plays it from now on: that is the own game which comes back after the visit
    private void SwapOwnGame(JsonObject shared)
    {
        var data = shared["systems"]?[_load.Key];
        var count = data?["count"]?.GetValue<int>() ?? 0;
        var before = _loadsSeen;
        _loadsSeen = count;
        if (before is null || count == before) return;
        if (data!["by"]?.GetValue<int>() != Me.Value || _proposed is not var (_, document)) return;
        _proposed = null;
        _own = (JsonObject)document.State.DeepClone();
        _offlinePlayer = GroupLoad.SeatOf(_own);
        (_joined, _left) = (null, null);
        _sentOwn = true;
        _visit.Reset();
    }
}

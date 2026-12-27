using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Saving;

namespace Gde.Story;

// Story groups (game/js/storygroups.js): everything together, or everybody their own story. Every command here is
// for any player; who opened the session has no say (ADR 0069).

/// <summary>"Samen met ...": asks <see cref="To"/> to join the own group.</summary>
public sealed record InviteToGroup(PlayerId Player, PlayerId To) : ICommand;

/// <summary>Answer to <see cref="GroupInvited"/>. No answer means no.</summary>
public sealed record AnswerGroupInvite(PlayerId Player, PlayerId From, bool Accept) : ICommand;

/// <summary>"Mijn eigen verhaal": leave the group and play on alone.</summary>
public sealed record GoOwnStory(PlayerId Player) : ICommand;

public sealed record GroupInvited(PlayerId Player, PlayerId From, double Seconds) : IEvent;

/// <summary>To who asked: <see cref="By"/> answered.</summary>
public sealed record GroupAnswered(PlayerId Player, PlayerId By, bool Accepted) : IEvent;

/// <summary>
/// Who plays the story with whom. Story progress stays per player (<see cref="StorySystem"/>); a group decides who
/// is asked along on a mission, who may use its vehicle and whose clock shows its hour. Newcomers play with the first
/// group. Two missions in one group split it until the second is over.
/// </summary>
public sealed class StoryGroups(StorySystem story) : ISystem
{
    public const double InviteSeconds = 20;

    private readonly record struct Invite(PlayerId From, PlayerId To, int Group, long Until);

    // by player id
    private readonly Dictionary<int, int> _of = [];
    /// <summary>Groups split off by a second mission, and where they go back to.</summary>
    private readonly Dictionary<int, int> _auto = [];
    private readonly Dictionary<int, double> _clock = [];
    private readonly List<Invite> _invites = [];
    private int _lastGroup;

    public string Key => "story.groups";

    /// <summary>The group of a player, 0 while they have none.</summary>
    public int GroupOf(PlayerId player) => _of.GetValueOrDefault(player.Value);

    /// <summary>Somebody without a group is with everybody: a story without groups is one story.</summary>
    public bool Together(PlayerId a, PlayerId b) => GroupOf(a) is var x && GroupOf(b) is var y && (x == 0 || y == 0 || x == y);

    public bool Alone(PlayerId player)
    {
        var group = GroupOf(player);
        foreach (var (id, other) in _of)
            if (id != player.Value && other == group) return false;
        return true;
    }

    /// <summary>The hour this player's screen shows: a group with a mission hour of its own, else the world's.</summary>
    public double DisplayHour(PlayerId player, double worldHour) =>
        _clock.TryGetValue(GroupOf(player), out var offset) ? Wrap(worldHour + offset) : worldHour;

    private static double Wrap(double hour) => (hour % 24 + 24) % 24;

    /// <summary>A mission with an hour of its own, while others play elsewhere: only the group sees it.</summary>
    internal void ShowHour(PlayerId member, double hour, double worldHour)
    {
        var group = GroupOf(member);
        if (group == 0) return;
        var offset = Wrap(hour - worldHour);
        _clock[group] = offset > 12 ? offset - 24 : offset;
    }

    internal void ShowWorldHour(PlayerId member) => _clock.Remove(GroupOf(member));

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case InviteToGroup invite: Ask(invite, context); break;
            case AnswerGroupInvite answer: Answer(answer, context); break;
            case GoOwnStory own: Leave(own.Player, context); break;
        }
    }

    public void On(IEvent happened, SimContext context)
    {
        switch (happened)
        {
            case PlayerJoined joined:
                Ensure(joined.Player);
                break;
            case PlayerLeft left:
                // they keep their place: they may come back
                Withdraw(left.Player);
                break;
        }
    }

    /// <summary>Voted out of the session: no place is kept.</summary>
    public void Forget(PlayerId player)
    {
        _of.Remove(player.Value);
        Withdraw(player);
        Tidy();
    }

    // apart, so that the closure costs nothing for the other events
    private void Withdraw(PlayerId player) => _invites.RemoveAll(i => i.From == player || i.To == player);

    private void Ensure(PlayerId player)
    {
        if (_of.ContainsKey(player.Value)) return;
        var first = 0;
        foreach (var (_, group) in _of)
            if (!_auto.ContainsKey(group) && (first == 0 || group < first)) first = group;
        _of[player.Value] = first != 0 ? first : ++_lastGroup;
    }

    private void Ask(InviteToGroup invite, SimContext context)
    {
        var (from, to) = (invite.Player, invite.To);
        if (from == to || context.Find(to) is not { Connected: true }) return;
        Ensure(from);
        Ensure(to);
        if (GroupOf(from) == GroupOf(to)) return;
        foreach (var i in _invites)
            if (i.From == from && i.To == to) return;
        _invites.Add(new Invite(from, to, GroupOf(from), context.Tick + (long)Math.Round(InviteSeconds / Simulation.TickSeconds)));
        context.Publish(new GroupInvited(to, from, InviteSeconds));
    }

    private void Answer(AnswerGroupInvite answer, SimContext context)
    {
        var at = _invites.FindIndex(i => i.To == answer.Player && i.From == answer.From);
        if (at < 0) return;
        var invite = _invites[at];
        _invites.RemoveAt(at);
        var accepted = answer.Accept && GroupOf(invite.From) == invite.Group;
        if (accepted) Join(answer.Player, invite.Group, context);
        context.Publish(new GroupAnswered(invite.From, answer.Player, accepted));
    }

    private void Join(PlayerId player, int group, SimContext context)
    {
        // a mission shared with others stays with them; this player's own step is kept by its checkpoint
        if (story.MissionOf(player) is { } mine)
        {
            foreach (var member in mine.Members)
                if (GroupOf(member) != group)
                {
                    story.Handle(new LeaveMission(player), context);
                    break;
                }
        }
        _of[player.Value] = group;
        _auto.Remove(group); // chosen on purpose: this group does not go back by itself
        Tidy();
        if (story.MissionOf(player) is not null) return;
        foreach (var (id, other) in _of)
            if (other == group && id != player.Value && story.MissionOf(new PlayerId(id)) is { } running)
            {
                story.Handle(new JoinMission(player, running.Id, true), context);
                return;
            }
    }

    private void Leave(PlayerId player, SimContext context)
    {
        Ensure(player);
        if (Alone(player)) return;
        var old = GroupOf(player);
        _of[player.Value] = ++_lastGroup;
        if (_clock.TryGetValue(old, out var offset)) _clock[_lastGroup] = offset;
        // in the middle of a mission the one who leaves plays on where it was, in a run of their own
        story.Fork(player, this, context);
        Tidy();
    }

    public void Tick(SimContext context)
    {
        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
            if (players[i].Connected) Ensure(players[i].Id);
        for (var i = _invites.Count - 1; i >= 0; i--)
            if (context.Tick >= _invites[i].Until)
            {
                context.Publish(new GroupAnswered(_invites[i].From, _invites[i].To, false));
                _invites.RemoveAt(i);
            }
        SplitRivals(context);
        Return(context);
    }

    // somebody started a mission of their own while the group was on one: two missions are two stories
    private void SplitRivals(SimContext context)
    {
        var missions = story.Missions;
        for (var i = 1; i < missions.Count; i++)
        {
            var run = missions[i];
            var group = 0;
            for (var m = 0; m < run.Members.Count && group == 0; m++)
                if (context.Find(run.Members[m]) is { Connected: true }) group = GroupOf(run.Members[m]);
            if (group == 0 || !Rival(missions, i, group)) continue;
            var split = ++_lastGroup;
            _auto[split] = group;
            // the hour that was just staged is that of the mission that split off
            if (_clock.Remove(group, out var offset)) _clock[split] = offset;
            foreach (var member in run.Members)
                if (GroupOf(member) == group) _of[member.Value] = split;
        }
    }

    private bool Rival(IReadOnlyList<StoryRun> missions, int before, int group)
    {
        for (var i = 0; i < before; i++)
            for (var m = 0; m < missions[i].Members.Count; m++)
                if (GroupOf(missions[i].Members[m]) == group) return true;
        return false;
    }

    private void Return(SimContext context)
    {
        foreach (var (group, origin) in _auto)
        {
            var busy = false;
            foreach (var (id, other) in _of)
                if (other == group && story.MissionOf(new PlayerId(id)) is not null) busy = true;
            if (busy) continue;
            var there = false;
            foreach (var (_, other) in _of) there |= other == origin;
            if (there)
                foreach (var id in _of.Keys.ToArray())
                    if (_of[id] == group) _of[id] = origin;
            _auto.Remove(group);
            Tidy();
            break; // the list changed; the next one next tick
        }
        // a group without a mission is back on the world's clock
        foreach (var (group, _) in _clock)
        {
            var busy = false;
            foreach (var (id, other) in _of)
                if (other == group && story.MissionOf(new PlayerId(id)) is not null) busy = true;
            if (busy) continue;
            _clock.Remove(group);
            break;
        }
    }

    // nothing remembered about groups nobody is in
    private void Tidy()
    {
        foreach (var group in _auto.Keys.ToArray())
            if (!_of.ContainsValue(group)) _auto.Remove(group);
        foreach (var group in _clock.Keys.ToArray())
            if (!_of.ContainsValue(group)) _clock.Remove(group);
    }

    public void Reset()
    {
        _of.Clear();
        _auto.Clear();
        _clock.Clear();
        _invites.Clear();
        _lastGroup = 0;
    }

    // travels with the shared save: guests read it, and it survives a change of host
    public JsonNode Save()
    {
        var of = new JsonArray();
        foreach (var (player, group) in _of.OrderBy(p => p.Key)) of.Add(new JsonObject { ["player"] = player, ["group"] = group });
        var auto = new JsonArray();
        foreach (var (group, origin) in _auto) auto.Add(new JsonObject { ["group"] = group, ["origin"] = origin });
        var clock = new JsonArray();
        foreach (var (group, offset) in _clock) clock.Add(new JsonObject { ["group"] = group, ["offset"] = offset });
        return new JsonObject { ["last"] = _lastGroup, ["of"] = of, ["auto"] = auto, ["clock"] = clock };
    }

    public void Load(JsonNode data)
    {
        Reset();
        _lastGroup = data["last"].Int();
        foreach (var n in data["of"].Items()) _of[n["player"].Int()] = n["group"].Int();
        foreach (var n in data["auto"].Items()) _auto[n["group"].Int()] = n["origin"].Int();
        foreach (var n in data["clock"].Items()) _clock[n["group"].Int()] = n["offset"].Num();
    }
}

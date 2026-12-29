using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Net;

public enum VoteKind : byte
{
    /// <summary>A group decision by majority; a tie goes to the proposer.</summary>
    Group = 1,
    /// <summary>A majority of the others removes a player; the target does not vote.</summary>
    Kick,
    /// <summary>"Meedoen?": everybody decides for themself, no answer is no.</summary>
    Participation,
}

public enum VoteOutcome : byte { Open, Yes, No, Lapsed }

public sealed record ProposeGroupVoteCommand(PlayerId Player, string Topic) : ICommand;

public sealed record ProposeKickCommand(PlayerId Player, PlayerId Target) : ICommand;

public sealed record StartParticipationCommand(PlayerId Player, string Activity) : ICommand;

public sealed record CastVoteCommand(PlayerId Player, int Vote, bool Yes) : ICommand;

public sealed record VoteOpened(int Vote, VoteKind Kind, PlayerId Proposer, PlayerId Target, string Topic, double Seconds) : IEvent;

public sealed record VoteResolved(int Vote, VoteKind Kind, PlayerId Proposer, PlayerId Target, string Topic, VoteOutcome Outcome) : IEvent;

public sealed record PlayerVotedOut(PlayerId Player) : IEvent;

public sealed record ParticipationClosed(int Vote, string Activity, IReadOnlyList<PlayerId> Participants) : IEvent;

public sealed record VoteRefused(PlayerId Player, TextKey Reason) : IEvent;

/// <summary>Somebody took a seat that did not exist before; stays with whoever runs the session.</summary>
internal sealed record SeatTaken(PlayerId Player) : IEvent;

/// <summary>The counting rule of every yes/no vote; the proposer always counts as yes.</summary>
public static class VoteRules
{
    public static VoteOutcome Decided(int yes, int no, int waiting)
    {
        var total = yes + no + waiting;
        if (total == 0) return VoteOutcome.Open;
        if (yes * 2 >= total) return VoteOutcome.Yes;
        return (total - no) * 2 < total ? VoteOutcome.No : VoteOutcome.Open;
    }

    public static VoteOutcome Expired(int yes, int no, int waiting)
    {
        var total = yes + no + waiting;
        return total > 0 && yes * 2 >= total ? VoteOutcome.Yes : VoteOutcome.No;
    }
}

/// <summary>
/// Votes are part of the simulation, not of the host: no player has extra rights, a dedicated server works the
/// same and a running vote survives a host change.
/// </summary>
public sealed class VoteSystem : ISystem, IRunsWhileHeld
{
    public const double Seconds = 10;
    public const double KickCooldown = 180;
    public const double KickTwoPlayerWait = 60;
    /// <summary>A new seat is a stranger for this long: it cannot propose a kick, nor help one pass.</summary>
    public const double NewSeatWait = 60;
    private const int MaxOpen = 8, MaxTopic = 64;

    private sealed class Vote
    {
        public int Id;
        public VoteKind Kind;
        public PlayerId Proposer, Target;
        public string Topic = "";
        public long Deadline;
        public readonly Dictionary<PlayerId, bool?> Answers = [];
    }

    private readonly List<Vote> _open = [];
    // not saved: cooldowns stay in the memory of who runs the session (ADR 0069)
    private readonly Dictionary<PlayerId, long> _kickProposedAt = [];
    private readonly Dictionary<PlayerId, long> _seatedAt = [];
    private int _nextId = 1;
    private long _lastVoteTick;

    public string Key => "net.votes";

    public int OpenCount => _open.Count;

    private static long Ticks(double seconds) => (long)Math.Round(seconds / Simulation.TickSeconds);

    private static TextKey Refusal(string why) => new("net.vote." + why);

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case ProposeGroupVoteCommand c:
                if (c.Topic.Length is 0 or > MaxTopic) return;
                if (HasMajorityVote()) context.Publish(new VoteRefused(c.Player, Refusal("busy")));
                else Open(VoteKind.Group, c.Player, default, c.Topic, context);
                break;
            case ProposeKickCommand c:
                if (KickRefusal(c, context) is { } why) context.Publish(new VoteRefused(c.Player, why));
                else
                {
                    _kickProposedAt[c.Player] = context.Tick;
                    Open(VoteKind.Kick, c.Player, c.Target, "", context);
                }
                break;
            case StartParticipationCommand c:
                if (c.Activity.Length is 0 or > MaxTopic || _open.Count >= MaxOpen) return;
                foreach (var v in _open)
                    if (v.Kind == VoteKind.Participation && (v.Topic == c.Activity || v.Proposer == c.Player)) return;
                Open(VoteKind.Participation, c.Player, default, c.Activity, context);
                break;
            case CastVoteCommand c:
                foreach (var v in _open)
                {
                    if (v.Id != c.Vote || !v.Answers.TryGetValue(c.Player, out var answer) || answer is not null) continue;
                    v.Answers[c.Player] = c.Yes && !(v.Kind == VoteKind.Kick && IsStranger(c.Player, context));
                    Settle(v, context, expired: false);
                    break;
                }
                break;
        }
    }

    private bool IsStranger(PlayerId player, SimContext context) =>
        _seatedAt.TryGetValue(player, out var at) && context.Tick - at < Ticks(NewSeatWait);

    private bool HasMajorityVote()
    {
        foreach (var v in _open)
            if (v.Kind != VoteKind.Participation) return true;
        return false;
    }

    private TextKey? KickRefusal(ProposeKickCommand c, SimContext context)
    {
        if (HasMajorityVote()) return Refusal("busy");
        if (c.Target == c.Player) return Refusal("self");
        if (context.Find(c.Target) is not { Connected: true }) return Refusal("gone");
        var connected = 0;
        for (var i = 0; i < context.Players.Count; i++)
            if (context.Players[i].Connected) connected++;
        // with two players the proposer decides alone, so not right after joining or after another vote
        if (IsStranger(c.Player, context) || connected < 3 && context.Tick - _lastVoteTick < Ticks(KickTwoPlayerWait)) return Refusal("wait");
        if (_kickProposedAt.TryGetValue(c.Player, out var at) && context.Tick - at < Ticks(KickCooldown)) return Refusal("cooldown");
        return null;
    }

    private void Open(VoteKind kind, PlayerId proposer, PlayerId target, string topic, SimContext context)
    {
        var vote = new Vote { Id = _nextId++, Kind = kind, Proposer = proposer, Target = target, Topic = topic, Deadline = context.Tick + Ticks(Seconds) };
        for (var i = 0; i < context.Players.Count; i++)
        {
            var p = context.Players[i];
            if (p.Connected && !(kind == VoteKind.Kick && p.Id == target)) vote.Answers[p.Id] = p.Id == proposer ? true : null;
        }
        _open.Add(vote);
        context.Publish(new VoteOpened(vote.Id, kind, proposer, target, topic, Seconds));
        Settle(vote, context, expired: false);
    }

    public void Tick(SimContext context)
    {
        for (var i = _open.Count - 1; i >= 0; i--)
        {
            var v = _open[i];
            if (context.Tick >= v.Deadline) Settle(v, context, expired: true);
        }
    }

    public void On(IEvent happened, SimContext context)
    {
        if (happened is SeatTaken taken)
        {
            _seatedAt[taken.Player] = context.Tick;
            // coming back without the old token looks like this: the new seat starts with the running cooldown
            long latest = long.MinValue;
            foreach (var at in _kickProposedAt.Values) latest = Math.Max(latest, at);
            if (latest != long.MinValue && context.Tick - latest < Ticks(KickCooldown)) _kickProposedAt[taken.Player] = latest;
            return;
        }
        if (happened is not PlayerLeft left) return;
        // it may have come back before the event was delivered
        if (context.Find(left.Player) is { Connected: true }) return;
        for (var i = _open.Count - 1; i >= 0; i--)
        {
            var v = _open[i];
            if (v.Kind == VoteKind.Kick && v.Target == left.Player) Close(v, VoteOutcome.Lapsed, context);
            else if (v.Kind != VoteKind.Participation && v.Proposer == left.Player) Close(v, VoteOutcome.Lapsed, context);
            else if (v.Answers.Remove(left.Player)) Settle(v, context, expired: false);
        }
    }

    private void Settle(Vote v, SimContext context, bool expired)
    {
        int yes = 0, no = 0, waiting = 0;
        foreach (var answer in v.Answers.Values)
            if (answer is null) waiting++;
            else if (answer.Value) yes++;
            else no++;

        if (v.Kind == VoteKind.Participation)
        {
            if (!expired && waiting > 0) return;
            var participants = v.Answers.Where(a => a.Value == true).Select(a => a.Key).OrderBy(p => p.Value).ToArray();
            context.Publish(new ParticipationClosed(v.Id, v.Topic, participants));
            Close(v, participants.Length > 0 ? VoteOutcome.Yes : VoteOutcome.No, context);
            return;
        }

        if (v.Answers.Count == 0) Close(v, VoteOutcome.Lapsed, context);
        else if (expired) Close(v, VoteRules.Expired(yes, no, waiting), context);
        else if (VoteRules.Decided(yes, no, waiting) is var outcome && outcome != VoteOutcome.Open) Close(v, outcome, context);
    }

    private void Close(Vote v, VoteOutcome outcome, SimContext context)
    {
        if (!_open.Remove(v)) return;
        if (v.Kind != VoteKind.Participation) _lastVoteTick = context.Tick;
        context.Publish(new VoteResolved(v.Id, v.Kind, v.Proposer, v.Target, v.Topic, outcome));
        if (v.Kind == VoteKind.Kick && outcome == VoteOutcome.Yes) context.Publish(new PlayerVotedOut(v.Target));
    }

    /// <summary>Cooldowns belong to the game that was running: its ticks mean nothing in a loaded one.</summary>
    public void Reset()
    {
        _kickProposedAt.Clear();
        _seatedAt.Clear();
    }

    public JsonNode Save()
    {
        var votes = new JsonArray();
        foreach (var v in _open)
        {
            var answers = new JsonArray();
            foreach (var (player, answer) in v.Answers) answers.Add(new JsonObject { ["player"] = player.Value, ["yes"] = answer });
            votes.Add(new JsonObject
            {
                ["id"] = v.Id, ["kind"] = (int)v.Kind, ["proposer"] = v.Proposer.Value, ["target"] = v.Target.Value,
                ["topic"] = v.Topic, ["deadline"] = v.Deadline, ["answers"] = answers,
            });
        }
        return new JsonObject { ["next"] = _nextId, ["last"] = _lastVoteTick, ["open"] = votes };
    }

    public void Load(JsonNode data)
    {
        _nextId = data["next"]?.GetValue<int>() ?? 0;
        _lastVoteTick = data["last"]?.GetValue<long>() ?? 0;
        _open.Clear();
        foreach (var n in (data["open"] as JsonArray ?? []).OfType<JsonNode>())
        {
            var v = new Vote
            {
                Id = n["id"]?.GetValue<int>() ?? 0, Kind = (VoteKind)(n["kind"]?.GetValue<int>() ?? 0),
                Proposer = new PlayerId(n["proposer"]?.GetValue<int>() ?? 0), Target = new PlayerId(n["target"]?.GetValue<int>() ?? 0),
                Topic = n["topic"]?.GetValue<string>() ?? "", Deadline = n["deadline"]?.GetValue<long>() ?? 0,
            };
            foreach (var a in (n["answers"] as JsonArray ?? []).OfType<JsonNode>()) v.Answers[new PlayerId(a["player"]?.GetValue<int>() ?? 0)] = a["yes"]?.GetValue<bool>();
            _open.Add(v);
        }
    }
}

internal static class VoteCodecs
{
    public static void Register(NetRegistry registry)
    {
        registry.Command<ProposeGroupVoteCommand>("net.proposeGroup", static (w, c) => w.String(c.Topic),
            static (ref PacketReader r, PlayerId p) => new ProposeGroupVoteCommand(p, r.String(128)));
        registry.Command<ProposeKickCommand>("net.proposeKick", static (w, c) => w.Player(c.Target),
            static (ref PacketReader r, PlayerId p) => new ProposeKickCommand(p, r.Player()));
        registry.Command<StartParticipationCommand>("net.participation", static (w, c) => w.String(c.Activity),
            static (ref PacketReader r, PlayerId p) => new StartParticipationCommand(p, r.String(128)));
        registry.Command<CastVoteCommand>("net.cast", static (w, c) => { w.I32(c.Vote); w.Bool(c.Yes); },
            static (ref PacketReader r, PlayerId p) =>
            {
                var vote = r.I32();
                return new CastVoteCommand(p, vote, r.Bool());
            });

        registry.Event<VoteOpened>("net.voteOpened",
            static (w, e) => { w.I32(e.Vote); w.Byte((byte)e.Kind); w.Player(e.Proposer); w.Player(e.Target); w.String(e.Topic); w.F32((float)e.Seconds); },
            static (ref PacketReader r) => new VoteOpened(r.I32(), (VoteKind)r.Byte(), r.Player(), r.Player(), r.String(), r.F32()));
        registry.Event<VoteResolved>("net.voteResolved",
            static (w, e) => { w.I32(e.Vote); w.Byte((byte)e.Kind); w.Player(e.Proposer); w.Player(e.Target); w.String(e.Topic); w.Byte((byte)e.Outcome); },
            static (ref PacketReader r) => new VoteResolved(r.I32(), (VoteKind)r.Byte(), r.Player(), r.Player(), r.String(), (VoteOutcome)r.Byte()));
        registry.Event<PlayerVotedOut>("net.votedOut", static (w, e) => w.Player(e.Player), static (ref PacketReader r) => new PlayerVotedOut(r.Player()));
        registry.Event<ParticipationClosed>("net.participationClosed",
            static (w, e) =>
            {
                w.I32(e.Vote);
                w.String(e.Activity);
                w.Byte((byte)e.Participants.Count);
                foreach (var p in e.Participants) w.Player(p);
            },
            static (ref PacketReader r) =>
            {
                var vote = r.I32();
                var activity = r.String();
                var participants = new PlayerId[r.Byte()];
                for (var i = 0; i < participants.Length; i++) participants[i] = r.Player();
                return new ParticipationClosed(vote, activity, participants);
            });
        registry.Event<VoteRefused>("net.voteRefused",
            static (w, e) => { w.Player(e.Player); w.String(e.Reason.Id); },
            static (ref PacketReader r) => new VoteRefused(r.Player(), new TextKey(r.String())));
    }
}

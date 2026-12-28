using Gde.Atlas;
using Gde.Core;

namespace Gde.Game.Multiplayer;

public enum ClubProposalKind { Friendly, Gift }

/// <summary>Sends the own waypoint to somebody else, who chooses whether to follow it.</summary>
public sealed record ShareGoalCommand(PlayerId Player, PlayerId To) : ICommand;

/// <summary>Travels to another player: free, on foot, and nobody else's clock moves.</summary>
public sealed record JoinPlayerCommand(PlayerId Player, PlayerId Target) : ICommand;

/// <summary>The station just picked in a vehicle. The driver's counts, a passenger's is only a wish.</summary>
public sealed record TuneRadioCommand(PlayerId Player, string Channel) : ICommand;

/// <summary>A friendly between the two clubs, or money from the own wallet for the other's club.</summary>
public sealed record ProposeClubCommand(PlayerId Player, PlayerId To, ClubProposalKind Kind, long Amount = 0) : ICommand;

public sealed record AnswerClubCommand(PlayerId Player, int Proposal, bool Yes) : ICommand;

public sealed record GoalOffered(PlayerId Player, PlayerId From, double X, double Y) : IEvent;
public sealed record RadioShared(PlayerId Player, PlayerId From, string Channel, bool Wish) : IEvent;
public sealed record ClubProposed(int Proposal, PlayerId Player, PlayerId From, ClubProposalKind Kind, long Amount) : IEvent;
public sealed record ClubAnswered(PlayerId Player, PlayerId From, ClubProposalKind Kind, bool Yes) : IEvent;
public sealed record FriendlyPlayed(PlayerId Home, PlayerId Away, int For, int Against) : IEvent;
public sealed record TogetherRefused(PlayerId Player, string Why) : IEvent;

/// <summary>
/// What players do with each other (game/js/multiplayergoal.js, multiplayergelijken.js, radiogroup.js and
/// voetbalclubsamen.js): sharing a goal, travelling to somebody, one station per vehicle and proposals between
/// clubs. Every player can do each of these; nothing happens to another without that player's yes. Nothing is saved.
/// </summary>
public sealed class TogetherSystem(GameSession session) : ISystem
{
    public const double GoalEvery = 5, TravelEvery = 5, TuneEvery = 1.5, ProposalSeconds = 120;
    public const double BesideOnFoot = 2.2, BesideVehicle = 4.5;
    public const long MinGift = 10, MaxGift = 5000;
    private const int MaxChannel = 24, MaxOpen = 3, StationTicks = 30;

    private sealed record Proposal(int Id, PlayerId From, PlayerId To, ClubProposalKind Kind, long Amount, long Until);

    private readonly Dictionary<(PlayerId Player, int What), long> _last = [];
    private readonly List<Proposal> _proposals = [];
    // the station of a vehicle is its driver's last pick; told is who already got it
    private readonly Dictionary<EntityId, string> _stations = [];
    private readonly Dictionary<PlayerId, EntityId> _told = [];
    private int _nextId = 1;

    public string Key => "multiplayer.together";

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case ShareGoalCommand share: Share(share, context); break;
            case JoinPlayerCommand join: Travel(join, context); break;
            case TuneRadioCommand tune: Tune(tune, context); break;
            case ProposeClubCommand propose: Propose(propose, context); break;
            case AnswerClubCommand answer: Answer(answer, context); break;
        }
    }

    private bool Paced(PlayerId player, int what, double seconds, SimContext context)
    {
        if (_last.TryGetValue((player, what), out var at) && (context.Tick - at) * context.Delta < seconds) return false;
        _last[(player, what)] = context.Tick;
        return true;
    }

    private static bool Other(PlayerId me, PlayerId other, SimContext context) =>
        other != me && context.Find(other) is { Connected: true };

    private void Share(ShareGoalCommand c, SimContext context)
    {
        if (!Other(c.Player, c.To, context)) return;
        if (session.Map.Waypoint(c.Player) is not { } at) context.Publish(new TogetherRefused(c.Player, "together.goal.none"));
        else if (Paced(c.Player, 0, GoalEvery, context)) context.Publish(new GoalOffered(c.To, c.Player, at.X, at.Y));
    }

    private void Travel(JoinPlayerCommand c, SimContext context)
    {
        if (context.Find(c.Player) is not { Connected: true } me) return;
        if (!Other(c.Player, c.Target, context) || context.Find(c.Target) is not { } target || target.Position == default)
        {
            context.Publish(new TogetherRefused(c.Player, "together.travel.gone"));
            return;
        }
        var blocked = session.Map.TravelBlock?.Invoke(c.Player)?.Id
            ?? (session.Combat.IsDowned(c.Player) ? "together.travel.down"
                : session.Activities.RunOf(c.Player) is { Done: false } || session.Interiors.InsideOf(c.Player) != 0 ? "together.travel.busy"
                : null);
        var car = session.Vehicles.VehicleOf(c.Target);
        // nobody to stand beside: indoors, on the water or in the air
        if (blocked is null && (session.Interiors.InsideOf(c.Target) != 0
            || car is not null && (!car.OnGround || car.Spec.Family == Gde.Vehicles.VehicleFamily.Boat)))
            blocked = "together.travel.place";
        if (blocked is null && !Paced(c.Player, 1, TravelEvery, context)) blocked = "together.travel.wait";
        if (blocked is not null)
        {
            context.Publish(new TogetherRefused(c.Player, blocked));
            return;
        }
        // the golden angle: everybody lands on their own side
        var angle = c.Player.Value * 2.399963;
        var far = car is null ? BesideOnFoot : BesideVehicle;
        var at = target.Position;
        var from = me.Position;
        me.Position = new WorldPos(at.X + Math.Cos(angle) * far, at.Y + Math.Sin(angle) * far, at.Height);
        context.Publish(new Travelled(c.Player, me.Position, from));
    }

    private static bool Channel(string id)
    {
        if (id is null || id.Length is 0 or > MaxChannel) return false;
        foreach (var c in id)
            if (!char.IsAsciiLetterLower(c) && !char.IsAsciiDigit(c) && c is not ('_' or '-')) return false;
        return true;
    }

    private void Tune(TuneRadioCommand c, SimContext context)
    {
        if (!Channel(c.Channel) || session.Vehicles.VehicleOf(c.Player) is not { } car || !Paced(c.Player, 2, TuneEvery, context)) return;
        if (car.Driver != c.Player)
        {
            if (car.Driver is { } driver) context.Publish(new RadioShared(driver, c.Player, c.Channel, true));
            return;
        }
        _stations[car.Id] = c.Channel;
        foreach (var seat in car.Occupants)
            if (seat is { } rider && rider != c.Player)
            {
                _told[rider] = car.Id;
                context.Publish(new RadioShared(rider, c.Player, c.Channel, false));
            }
    }

    // who gets in later hears what the vehicle is tuned to
    public void Tick(SimContext context)
    {
        if (_stations.Count == 0 || context.Tick % StationTicks != 0) return;
        for (var i = 0; i < context.Players.Count; i++)
        {
            var id = context.Players[i].Id;
            if (session.Vehicles.VehicleOf(id) is not { } car || car.Driver == id)
            {
                _told.Remove(id);
                continue;
            }
            if (_told.TryGetValue(id, out var told) && told == car.Id || !_stations.TryGetValue(car.Id, out var channel)) continue;
            _told[id] = car.Id;
            context.Publish(new RadioShared(id, car.Driver ?? id, channel, false));
        }
    }

    private void Propose(ProposeClubCommand c, SimContext context)
    {
        if (!Enum.IsDefined(c.Kind) || !Other(c.Player, c.To, context)) return;
        _proposals.RemoveAll(p => context.Tick > p.Until);
        var why = session.Football.Career(c.To) is null ? "together.club.no_other"
            : c.Kind == ClubProposalKind.Friendly && session.Football.Career(c.Player) is null ? "together.club.no_own"
            : c.Kind == ClubProposalKind.Gift && c.Amount is < MinGift or > MaxGift ? "together.club.amount"
            : _proposals.Count(p => p.From == c.Player) >= MaxOpen || _proposals.Exists(p => p.From == c.Player && p.To == c.To && p.Kind == c.Kind)
                ? "together.club.open" : null;
        if (why is not null)
        {
            context.Publish(new TogetherRefused(c.Player, why));
            return;
        }
        var amount = c.Kind == ClubProposalKind.Gift ? c.Amount : 0;
        var proposal = new Proposal(_nextId++, c.Player, c.To, c.Kind, amount, context.Tick + (long)(ProposalSeconds / context.Delta));
        _proposals.Add(proposal);
        context.Publish(new ClubProposed(proposal.Id, c.To, c.Player, c.Kind, amount));
    }

    private void Answer(AnswerClubCommand c, SimContext context)
    {
        var at = _proposals.FindIndex(p => p.Id == c.Proposal && p.To == c.Player);
        if (at < 0) return;
        var p = _proposals[at];
        _proposals.RemoveAt(at);
        if (context.Tick > p.Until || context.Find(p.From) is not { Connected: true }) return;
        context.Publish(new ClubAnswered(p.From, c.Player, p.Kind, c.Yes));
        if (!c.Yes) return;
        if (p.Kind == ClubProposalKind.Gift)
        {
            if (session.Football.Career(p.To) is not { } club || !session.Economy.Wallet.TrySpend(p.From, p.Amount, new TextKey("together.club.gift"), context)) return;
            club.ClubCash += p.Amount;
            context.Publish(new Gde.Football.FootballCareerChanged(p.To));
        }
        else if (session.Football.Career(p.From) is not null && session.Football.Career(p.To) is not null)
        {
            var (scored, conceded) = Result(Strength(p.From), Strength(p.To), (ulong)context.Tick * 31 + (ulong)p.Id);
            context.Publish(new FriendlyPlayed(p.From, p.To, scored, conceded));
        }
    }

    private int Strength(PlayerId player)
    {
        var career = session.Football.Career(player)!;
        var squad = session.Football.Squad(player, career.Owned ?? career.Club);
        return squad.Count == 0 ? 40 : (int)squad.Average(p => p.Rating);
    }

    /// <summary>A stronger club scores more often, never more than six; the one who proposed plays at home.</summary>
    public static (int For, int Against) Result(int home, int away, ulong seed)
    {
        var state = seed * 0x9E3779B97F4A7C15UL + 1;
        double Next()
        {
            state ^= state << 13;
            state ^= state >> 7;
            state ^= state << 17;
            return (state >> 11) * (1.0 / (1UL << 53));
        }
        int Goals(int own, int other)
        {
            var expected = Math.Clamp(1.3 + (own - other) / 40.0, 0.4, 3);
            var goals = 0;
            for (var i = 0; i < 6; i++)
                if (Next() < expected / 6 + 0.02) goals++;
            return goals;
        }
        return (Goals(home + 2, away), Goals(away, home + 2));
    }

    public void Reset()
    {
        _last.Clear();
        _proposals.Clear();
        _stations.Clear();
        _told.Clear();
    }
}

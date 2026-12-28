using Gde.Activities;
using Gde.Core;
using Gde.Net;

namespace Gde.Game.Multiplayer;

public sealed record LeaveCrewCommand(PlayerId Player) : ICommand;

/// <summary>This player is in a crew of <see cref="Owner"/>; Role counts in the order of joining.</summary>
public sealed record CrewJoined(PlayerId Player, PlayerId Owner, string Kind, int Role) : IEvent;
public sealed record CrewLeft(PlayerId Player, string Kind) : IEvent;
public sealed record CrewBonus(PlayerId Player, string Kind, long Amount) : IEvent;

/// <summary>
/// Working together in a club, on a farm, on a ship, in a fleet or in the air (game/js/loopbaansamen.js): the owner
/// asks through the "Meedoen?" vote, and every time the owner earns in that work a team bonus of new money is split
/// over who takes part. Nobody pays in and nobody gets less than alone; the host has no say in it.
/// </summary>
public sealed class CrewSystem(IWallet wallet) : ISystem
{
    public const string Prefix = "crew:";
    public const int MaxMembers = 4, MaxExtra = 3, MaxAmount = 5000;
    public const double TeamBonus = 0.15;

    public static readonly string[] Kinds = ["club", "erf", "bemanning", "wagenpark", "luchtploeg"];

    private static readonly TextKey Money = new("multiplayer.crew.money");

    private sealed class Crew
    {
        public required string Kind;
        public readonly List<PlayerId> Members = [];
    }

    private readonly Dictionary<PlayerId, Crew> _crews = [];
    private readonly Dictionary<int, PlayerId> _asked = [];

    public string Key => "multiplayer.crew";

    /// <summary>The members of the crew this player owns, the owner first.</summary>
    public IReadOnlyList<PlayerId> Members(PlayerId owner) => _crews.TryGetValue(owner, out var crew) ? crew.Members : [];

    private static bool Earns(string kind, string reason) => kind switch
    {
        "club" => reason is "football.money.salary" or "football.money.bonus" or "football.money.champion" or "football.money.cup",
        "erf" => reason is "economy.reason.farm" or "economy.reason.contract",
        "bemanning" => reason is "economy.reason.freight",
        "wagenpark" => reason is "economy.reason.freight" or "transit.shift.wage",
        _ => false,
    };

    public void Handle(ICommand command, SimContext context)
    {
        if (command is LeaveCrewCommand leave) Leave(leave.Player, context);
    }

    public void On(IEvent happened, SimContext context)
    {
        switch (happened)
        {
            case VoteOpened { Kind: VoteKind.Participation } asked when asked.Topic.StartsWith(Prefix, StringComparison.Ordinal):
                _asked[asked.Vote] = asked.Proposer;
                break;
            case ParticipationClosed closed when _asked.Remove(closed.Vote, out var owner):
                Form(owner, closed.Activity[Prefix.Length..], closed.Participants, context);
                break;
            case MoneyChanged { Delta: > 0 } money when _crews.TryGetValue(money.Player, out var crew) && Earns(crew.Kind, money.Reason.Id):
                Share(money.Player, crew, money.Delta, context);
                break;
            case ActivityFinished { Reward: > 0 } flight when flight.Activity is "hoogvlieger" or "vliegschool"
                && _crews.TryGetValue(flight.Player, out var crew) && crew.Kind == "luchtploeg":
                Share(flight.Player, crew, flight.Reward, context);
                break;
            case PlayerLeft left:
                Leave(left.Player, context);
                break;
        }
    }

    private void Form(PlayerId owner, string kind, IReadOnlyList<PlayerId> yes, SimContext context)
    {
        if (!Kinds.Contains(kind) || context.Find(owner) is not { Connected: true }) return;
        var joining = yes.Where(p => p != owner).ToList();
        if (joining.Count == 0) return;
        // a crew of another kind makes way; its members hear that first
        if (_crews.TryGetValue(owner, out var old) && old.Kind != kind) Leave(owner, context);
        if (!_crews.TryGetValue(owner, out var crew))
        {
            Leave(owner, context);
            _crews[owner] = crew = new Crew { Kind = kind };
            crew.Members.Add(owner);
            context.Publish(new CrewJoined(owner, owner, kind, 0));
        }
        foreach (var player in joining)
        {
            if (crew.Members.Count >= MaxMembers || crew.Members.Contains(player)) continue;
            Leave(player, context);
            crew.Members.Add(player);
            context.Publish(new CrewJoined(player, owner, kind, crew.Members.Count - 1));
        }
    }

    // one player is in one crew: leaving your own ends it
    private void Leave(PlayerId player, SimContext context)
    {
        if (_crews.Remove(player, out var own))
            foreach (var member in own.Members) context.Publish(new CrewLeft(member, own.Kind));
        foreach (var (owner, crew) in _crews)
        {
            if (!crew.Members.Remove(player)) continue;
            context.Publish(new CrewLeft(player, crew.Kind));
            if (crew.Members.Count > 1) return;
            _crews.Remove(owner);
            context.Publish(new CrewLeft(owner, crew.Kind));
            return;
        }
    }

    public static long Bonus(long amount, int members) => members > 1
        ? (long)Math.Round(Math.Min(amount, MaxAmount) * TeamBonus * Math.Min(MaxExtra, members - 1), MidpointRounding.AwayFromZero)
        : 0;

    // equal shares, the odd euros to the first in line
    private void Share(PlayerId owner, Crew crew, long amount, SimContext context)
    {
        var present = crew.Members.Where(m => context.Find(m) is { Connected: true }).ToList();
        var bonus = Bonus(amount, present.Count);
        for (var i = 0; i < present.Count; i++)
        {
            var part = bonus / present.Count + (i < bonus % present.Count ? 1 : 0);
            if (part <= 0) continue;
            wallet.Earn(present[i], part, Money, context);
            context.Publish(new CrewBonus(present[i], crew.Kind, part));
        }
    }

    public void Tick(SimContext context) { }

    public void Reset()
    {
        _crews.Clear();
        _asked.Clear();
    }
}

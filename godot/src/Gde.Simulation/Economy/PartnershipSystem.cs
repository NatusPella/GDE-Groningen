using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Economy;

public sealed record FoundPartnershipCommand(PlayerId Player) : ICommand;
public sealed record InvitePartnerCommand(PlayerId Player, PlayerId Other) : ICommand;
public sealed record AnswerPartnershipCommand(PlayerId Player, bool Join) : ICommand;
public sealed record LeavePartnershipCommand(PlayerId Player) : ICommand;
/// <summary>Put money into the shared fund; a negative amount takes out, never more than one's own share.</summary>
public sealed record PartnershipFundCommand(PlayerId Player, long Amount) : ICommand;

public sealed record PartnerInvited(PlayerId Player, PlayerId By) : IEvent;
public sealed record PartnershipChanged(PlayerId Player, PlayerId Who, bool Joined) : IEvent;

/// <summary>
/// Farming together (partnership.js): members work each other's parcels, use each other's machines and split what a
/// delivery brings in. Each member keeps the own land and the own share of the fund; nobody is in charge (ADR 0069),
/// anyone may invite and everyone leaves when they like. An absent member keeps the share.
/// </summary>
public sealed class PartnershipSystem(WalletSystem wallet) : ISystem
{
    public const int MaxMembers = 8;

    private sealed class Group
    {
        public readonly SortedDictionary<int, long> Members = [];   // player id to the own part of the fund
    }

    private readonly List<Group> _groups = [];
    private readonly Dictionary<PlayerId, PlayerId> _invites = [];   // invited to who asked

    public string Key => "economy.partnership";

    private Group? Of(PlayerId player) => _groups.Find(g => g.Members.ContainsKey(player.Value));

    /// <summary>The members, the player included; empty without a partnership.</summary>
    public IReadOnlyList<PlayerId> Members(PlayerId player) => Of(player) is { } g ? [.. g.Members.Keys.Select(i => new PlayerId(i))] : [];

    public long Share(PlayerId player) => Of(player)?.Members[player.Value] ?? 0;
    public long Fund(PlayerId player) => Of(player)?.Members.Values.Sum() ?? 0;
    public PlayerId? InvitedBy(PlayerId player) => _invites.TryGetValue(player, out var by) ? by : null;

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case FoundPartnershipCommand f:
                if (Of(f.Player) is not null) context.Publish(new Refused(f.Player, Texts.Owned));
                else
                {
                    var made = new Group();
                    made.Members[f.Player.Value] = 0;
                    _groups.Add(made);
                    context.Publish(new PartnershipChanged(f.Player, f.Player, true));
                }
                break;
            case InvitePartnerCommand i:
                if (Of(i.Player) is not { } mine || i.Other == i.Player || context.Find(i.Other) is not { Connected: true }) context.Publish(new Refused(i.Player, Texts.Unknown));
                else if (Of(i.Other) is not null || mine.Members.Count >= MaxMembers) context.Publish(new Refused(i.Player, Texts.Full));
                else
                {
                    _invites[i.Other] = i.Player;
                    context.Publish(new PartnerInvited(i.Other, i.Player));
                }
                break;
            case AnswerPartnershipCommand a:
                if (!_invites.Remove(a.Player, out var by) || !a.Join) break;
                if (Of(by) is not { } group || Of(a.Player) is not null || group.Members.Count >= MaxMembers) context.Publish(new Refused(a.Player, Texts.Unknown));
                else
                {
                    group.Members[a.Player.Value] = 0;
                    Tell(group, a.Player, true, context);
                }
                break;
            case LeavePartnershipCommand l:
                if (Of(l.Player) is not { } left) break;
                var share = left.Members[l.Player.Value];
                Tell(left, l.Player, false, context);
                left.Members.Remove(l.Player.Value);
                if (share > 0) wallet.Earn(l.Player, share, Texts.Farm, context);
                if (left.Members.Count == 0) _groups.Remove(left);
                break;
            case PartnershipFundCommand m:
                if (Of(m.Player) is not { } fund || m.Amount == 0) context.Publish(new Refused(m.Player, Texts.Unknown));
                else if (m.Amount > 0)
                {
                    if (wallet.TrySpend(m.Player, m.Amount, Texts.Farm, context)) fund.Members[m.Player.Value] += m.Amount;
                    else context.Publish(new Refused(m.Player, Texts.NoMoney));
                }
                else
                {
                    var take = m.Amount == long.MinValue ? fund.Members[m.Player.Value] : Math.Min(-m.Amount, fund.Members[m.Player.Value]);
                    if (take <= 0) context.Publish(new Refused(m.Player, Texts.NoMoney));
                    else
                    {
                        fund.Members[m.Player.Value] -= take;
                        wallet.Earn(m.Player, take, Texts.Farm, context);
                    }
                }
                break;
        }
    }

    private static void Tell(Group group, PlayerId who, bool joined, SimContext context)
    {
        foreach (var member in group.Members.Keys) context.Publish(new PartnershipChanged(new PlayerId(member), who, joined));
    }

    /// <summary>Pays what a delivery brought in: equal parts, the rest to the one who delivered.</summary>
    public long Split(PlayerId deliverer, long amount, SimContext context)
    {
        if (Of(deliverer) is not { } g || g.Members.Count < 2 || amount <= 0) return amount;
        var part = amount / g.Members.Count;
        if (part > 0)
            foreach (var member in g.Members.Keys)
                if (member != deliverer.Value) wallet.Earn(new PlayerId(member), part, Texts.Farm, context);
        return amount - part * (g.Members.Count - 1);
    }

    public void Tick(SimContext context) { }

    public void On(IEvent happened, SimContext context)
    {
        if (happened is PlayerLeft left) _invites.Remove(left.Player);
    }

    public void Reset() => _invites.Clear();

    public JsonNode Save() => new JsonObject
    {
        ["groups"] = new JsonArray([.. _groups.Select(g => (JsonNode)new JsonArray([.. g.Members.Select(m => (JsonNode)new JsonArray(m.Key, m.Value))]))]),
    };

    public void Load(JsonNode data)
    {
        _groups.Clear();
        _invites.Clear();
        foreach (var members in (SaveJson.Reparse(data)["groups"] as JsonArray ?? []).OfType<JsonArray>())
        {
            var group = new Group();
            foreach (var m in members.OfType<JsonArray>().Take(MaxMembers))
                if (m.Count == 2 && SaveJson.Int(m[0]) is var id && Of(new PlayerId(id)) is null)
                    group.Members[id] = Math.Clamp(SaveJson.Long(m[1]), 0, EconomyMath.MaxMoney);
            if (group.Members.Count > 0) _groups.Add(group);
        }
    }
}

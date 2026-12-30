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
/// The share is the player's own money, not the group's: it is kept per player and goes along with a guest into another
/// game and home again (<see cref="Saving.IAdoptsPlayer"/>), so it can be taken out also without a partnership.
/// </summary>
public sealed class PartnershipSystem(WalletSystem wallet) : ISystem, Gde.Saving.IAdoptsPlayer
{
    public const int MaxMembers = 8;

    private sealed class Group
    {
        public readonly SortedSet<int> Members = [];
    }

    private readonly List<Group> _groups = [];
    private readonly SortedDictionary<int, long> _shares = [];   // player id to the own part of the fund
    private readonly Dictionary<PlayerId, PlayerId> _invites = [];   // invited to who asked

    public string Key => "economy.partnership";

    private Group? Of(PlayerId player) => _groups.Find(g => g.Members.Contains(player.Value));

    /// <summary>The members, the player included; empty without a partnership.</summary>
    public IReadOnlyList<PlayerId> Members(PlayerId player) => Of(player) is { } g ? [.. g.Members.Select(i => new PlayerId(i))] : [];

    public long Share(PlayerId player) => _shares.GetValueOrDefault(player.Value);
    /// <summary>What the members together have in the pot.</summary>
    public long Fund(PlayerId player) => Of(player)?.Members.Sum(m => _shares.GetValueOrDefault(m)) ?? 0;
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
                    made.Members.Add(f.Player.Value);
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
                    group.Members.Add(a.Player.Value);
                    Tell(group, a.Player, true, context);
                }
                break;
            case LeavePartnershipCommand l:
                if (Of(l.Player) is not { } left) break;
                Tell(left, l.Player, false, context);
                left.Members.Remove(l.Player.Value);
                TakeOut(l.Player, long.MaxValue, context);
                if (left.Members.Count == 0) _groups.Remove(left);
                break;
            case PartnershipFundCommand m:
                if (m.Amount == 0 || m.Amount > 0 && Of(m.Player) is null) context.Publish(new Refused(m.Player, Texts.Unknown));
                else if (m.Amount > 0)
                {
                    if (wallet.TrySpend(m.Player, m.Amount, Texts.Farm, context)) _shares[m.Player.Value] = Share(m.Player) + m.Amount;
                    else context.Publish(new Refused(m.Player, Texts.NoMoney));
                }
                else if (!TakeOut(m.Player, m.Amount == long.MinValue ? long.MaxValue : -m.Amount, context)) context.Publish(new Refused(m.Player, Texts.NoMoney));
                break;
        }
    }

    // never more than one's own share; the entry stays, so that taking out travels home with a guest too
    private bool TakeOut(PlayerId player, long amount, SimContext context)
    {
        var take = Math.Min(amount, Share(player));
        if (take <= 0) return false;
        _shares[player.Value] -= take;
        wallet.Earn(player, take, Texts.Farm, context);
        return true;
    }

    private static void Tell(Group group, PlayerId who, bool joined, SimContext context)
    {
        foreach (var member in group.Members) context.Publish(new PartnershipChanged(new PlayerId(member), who, joined));
    }

    /// <summary>Pays what a delivery brought in: equal parts, the rest to the one who delivered.</summary>
    public long Split(PlayerId deliverer, long amount, SimContext context)
    {
        if (Of(deliverer) is not { } g || g.Members.Count < 2 || amount <= 0) return amount;
        var part = amount / g.Members.Count;
        if (part > 0)
            foreach (var member in g.Members)
                if (member != deliverer.Value) wallet.Earn(new PlayerId(member), part, Texts.Farm, context);
        return amount - part * (g.Members.Count - 1);
    }

    public void Tick(SimContext context) { }

    public void On(IEvent happened, SimContext context)
    {
        if (happened is PlayerLeft left) _invites.Remove(left.Player);
    }

    public void Reset() => _invites.Clear();

    public JsonNode Save()
    {
        var shares = new JsonObject();
        foreach (var (player, money) in _shares) shares[player.ToString(System.Globalization.CultureInfo.InvariantCulture)] = new JsonObject { ["money"] = money };
        var invites = new JsonArray([.. _invites.OrderBy(i => i.Key.Value).Select(i => (JsonNode)new JsonArray(i.Key.Value, i.Value.Value))]);
        return new JsonObject
        {
            // a guest sees the invitation in this
            ["invites"] = invites,
            ["groups"] = new JsonArray([.. _groups.Select(g => (JsonNode)new JsonArray([.. g.Members.Select(m => (JsonNode)m)]))]),
            ["shares"] = shares,
        };
    }

    public void Adopt(PlayerId player, JsonObject share) =>
        _shares[player.Value] = Math.Clamp(SaveJson.Long(SaveJson.Reparse(share)["money"]), 0, EconomyMath.MaxMoney);

    public void Load(JsonNode data)
    {
        _groups.Clear();
        _shares.Clear();
        _invites.Clear();
        var saved = SaveJson.Reparse(data);
        foreach (var row in (saved["invites"] as JsonArray ?? []).OfType<JsonArray>().Where(r => r.Count == 2))
            _invites[new PlayerId((int)SaveJson.Long(row[0]))] = new PlayerId((int)SaveJson.Long(row[1]));
        foreach (var members in (saved["groups"] as JsonArray ?? []).OfType<JsonArray>())
        {
            var group = new Group();
            foreach (var m in members.Take(MaxMembers))
            {
                // a save from before the shares were kept per player has [id, share]
                var pair = m as JsonArray;
                if (pair is { Count: not 2 } || m is null) continue;
                var id = SaveJson.Int(pair is null ? m : pair[0]);
                if (Of(new PlayerId(id)) is not null) continue;
                group.Members.Add(id);
                if (pair is not null) _shares[id] = Math.Clamp(SaveJson.Long(pair[1]), 0, EconomyMath.MaxMoney);
            }
            if (group.Members.Count > 0) _groups.Add(group);
        }
        foreach (var (key, entry) in saved["shares"] as JsonObject ?? [])
            if (int.TryParse(key, System.Globalization.CultureInfo.InvariantCulture, out var id))
                _shares[id] = Math.Clamp(SaveJson.Long((entry as JsonObject)?["money"]), 0, EconomyMath.MaxMoney);
    }
}

using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Economy;

public enum PerkKind { Repair, Fare, Safehouse, Land, JobPay, FreeFare }

/// <summary>A lasting advantage in Bezit, on sale from the act of the story it belongs to.</summary>
public sealed record ActPerk(string Id, int Act, PerkKind Kind, long Price)
{
    public TextKey Name => new($"perk.{Id}.name");
    public TextKey Effect => new($"perk.{Id}.effect");
}

public sealed record BuyActPerkCommand(PlayerId Player, string Perk) : ICommand;

public sealed record ActPerkBought(PlayerId Player, string Perk) : IEvent;

/// <summary>
/// The unlocks of Bezit, one per act of the story (#1597), next to the savings goals. Every price stays under that of
/// the vehicle of the same act, so it is the step on the way. Multiplayer: per player, bought by whoever gets the
/// advantage; nothing of it works for somebody else, and a guest takes theirs home.
/// </summary>
public sealed class ActPerkSystem(WalletSystem wallet) : ISystem
{
    public const double RepairFactorWith = 0.75, FareFactorWith = 0.5, LandFactorWith = 0.9, JobFactorWith = 1.15;

    public static readonly IReadOnlyList<ActPerk> All =
    [
        new("stamkaart", 1, PerkKind.Repair, 120),
        new("reiskaart", 2, PerkKind.Fare, 150),
        new("reservesleutel", 3, PerkKind.Safehouse, 900),
        new("notaris", 4, PerkKind.Land, 750),
        new("referentie", 5, PerkKind.JobPay, 600),
        new("jaarkaart", 6, PerkKind.FreeFare, 400),
    ];

    private readonly Dictionary<PlayerId, HashSet<string>> _owned = [];

    public string Key => "economy.perks";

    /// <summary>The act the own story of a player is in; a finished story counts as past the last one.</summary>
    public Func<PlayerId, int> Act { get; set; } = static _ => 1;

    /// <summary>Gives the player a safehouse of their own; false when there is none left to give.</summary>
    public Func<PlayerId, bool>? GrantSafehouse { get; set; }

    public static ActPerk? Find(string id) => All.FirstOrDefault(p => p.Id == id);

    public bool Has(PlayerId player, string id) => _owned.TryGetValue(player, out var owned) && owned.Contains(id);

    private bool Has(PlayerId player, PerkKind kind)
    {
        foreach (var perk in All)
            if (perk.Kind == kind && Has(player, perk.Id)) return true;
        return false;
    }

    public double RepairFactor(PlayerId player) => Has(player, PerkKind.Repair) ? RepairFactorWith : 1;
    public double FareFactor(PlayerId player) => Has(player, PerkKind.FreeFare) ? 0 : Has(player, PerkKind.Fare) ? FareFactorWith : 1;
    public double LandFactor(PlayerId player) => Has(player, PerkKind.Land) ? LandFactorWith : 1;
    public double JobFactor(PlayerId player) => Has(player, PerkKind.JobPay) ? JobFactorWith : 1;

    /// <summary>A ticket for this player; a fare that is not free never drops under one euro.</summary>
    public long Fare(PlayerId player, long price) => price <= 0 || FareFactor(player) <= 0 ? 0 : Math.Max(1, EconomyMath.Round(price * FareFactor(player)));

    /// <summary>The ones still to buy whose act the player has reached.</summary>
    public IEnumerable<ActPerk> ForSale(PlayerId player) => All.Where(p => p.Act <= Act(player) && !Has(player, p.Id));

    public void Handle(ICommand command, SimContext context)
    {
        if (command is not BuyActPerkCommand buy) return;
        if (Find(buy.Perk) is not { } perk) context.Publish(new Refused(buy.Player, Texts.Unknown));
        else if (Has(buy.Player, perk.Id)) context.Publish(new Refused(buy.Player, Texts.Owned));
        else if (Act(buy.Player) < perk.Act) context.Publish(new Refused(buy.Player, Texts.Locked));
        else if (wallet.Balance(buy.Player) < perk.Price) context.Publish(new Refused(buy.Player, Texts.NoMoney));
        // the key is only paid for when there is a house to hand over
        else if (perk.Kind == PerkKind.Safehouse && GrantSafehouse?.Invoke(buy.Player) != true) context.Publish(new Refused(buy.Player, Texts.Owned));
        else if (wallet.TrySpend(buy.Player, perk.Price, Texts.Purchase, context))
        {
            if (!_owned.TryGetValue(buy.Player, out var owned)) _owned[buy.Player] = owned = new(StringComparer.Ordinal);
            owned.Add(perk.Id);
            context.Publish(new ActPerkBought(buy.Player, perk.Id));
        }
    }

    public void Tick(SimContext context) { }

    public void On(IEvent happened, SimContext context) { }

    /// <summary>What a player owns as one bit per perk, for a guest.</summary>
    public int Mask(PlayerId player)
    {
        var mask = 0;
        for (var i = 0; i < All.Count; i++)
            if (Has(player, All[i].Id)) mask |= 1 << i;
        return mask;
    }

    /// <summary>On a guest, whose own system never buys: what the host says this player owns.</summary>
    public void Mirror(PlayerId player, int mask) =>
        _owned[player] = new(All.Where((_, i) => (mask & (1 << i)) != 0).Select(p => p.Id), StringComparer.Ordinal);

    public JsonNode Save() => SaveJson.Players(_owned, owned => new JsonObject { ["have"] = SaveJson.Strings(owned) });

    public void Load(JsonNode data) => SaveJson.Players(SaveJson.Reparse(data), _owned,
        o => SaveJson.Strings(o["have"]).Where(id => Find(id) is not null).ToHashSet(StringComparer.Ordinal));
}

using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Economy;

public sealed record BuyPolicyCommand(PlayerId Player, string Policy) : ICommand;

public sealed record PolicyDef(string Id, int Price)
{
    public TextKey Name => new($"eco.policy.{Id}.name");
    public TextKey Text => new($"eco.policy.{Id}.text");
}

/// <summary>
/// The council policy shop (beleidswinkel.js): a measure bought once that stays. Per player, in that player's own
/// state: nobody else gets anything of it.
/// </summary>
public sealed class PolicySystem(WalletSystem wallet) : ISystem
{
    public const string Speeding = "flits", Subsidy = "subsidie";
    public const double SubsidyFactor = 1.05, FineShare = 0.75;

    public static readonly IReadOnlyList<PolicyDef> Policies = [new(Speeding, 250), new(Subsidy, 350)];

    private readonly Dictionary<PlayerId, HashSet<string>> _bought = [];

    public string Key => "economy.policy";

    public bool Has(PlayerId player, string policy) => _bought.TryGetValue(player, out var set) && set.Contains(policy);

    private static PolicyDef? Find(string id)
    {
        foreach (var p in Policies)
            if (p.Id == id) return p;
        return null;
    }

    public void Handle(ICommand command, SimContext context)
    {
        if (command is not BuyPolicyCommand c) return;
        if (Find(c.Policy) is not { } def) context.Publish(new Refused(c.Player, Texts.Unknown));
        else if (Has(c.Player, def.Id)) context.Publish(new Refused(c.Player, Texts.Owned));
        else if (!wallet.TrySpend(c.Player, def.Price, Texts.Purchase, context)) context.Publish(new Refused(c.Player, Texts.NoMoney));
        else
        {
            if (!_bought.TryGetValue(c.Player, out var set)) _bought[c.Player] = set = new(StringComparer.Ordinal);
            set.Add(def.Id);
        }
    }

    public void Tick(SimContext context) { }

    /// <summary>What was bought from the policy counter of the old game (beleidswinkel.js).</summary>
    public void Import(PlayerId player, IEnumerable<string> bought)
    {
        var known = bought.Where(id => Find(id) is not null).ToList();
        if (known.Count == 0) return;
        if (!_bought.TryGetValue(player, out var set)) _bought[player] = set = new(StringComparer.Ordinal);
        set.UnionWith(known);
    }

    public JsonNode Save() => SaveJson.Players(_bought, set => new JsonObject { ["bought"] = SaveJson.Strings(set) });

    public void Load(JsonNode data) => SaveJson.Players(SaveJson.Reparse(data), _bought,
        o => new HashSet<string>(SaveJson.Strings(o["bought"]).Where(id => Find(id) is not null), StringComparer.Ordinal));
}

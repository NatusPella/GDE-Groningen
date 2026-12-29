using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Economy;

namespace Gde.Business;

/// <summary>A snack bar on the map, with the spot of its counter.</summary>
public sealed record SnackBarDef(string Id, WorldPos Counter);

public sealed class SnackBar
{
    public string Id { get; internal init; } = "";
    public int Level { get; internal set; }
    public double Till { get; internal set; }
}

/// <summary>
/// The snack bar chain per player: bars earn into their till while the player is connected, up to a cap,
/// and are emptied in person.
/// </summary>
public sealed class SnackChainSystem(BusinessCatalog catalog, IWallet wallet) : ISystem
{
    private readonly Dictionary<PlayerId, List<SnackBar>> _chains = [];
    private readonly Dictionary<string, SnackBarDef> _bars = new(StringComparer.Ordinal);
    private readonly ChainRules _rules = catalog.Chain;

    public string Key => "business.chain";

    public void AddBar(SnackBarDef bar) => _bars[bar.Id] = bar;

    public IReadOnlyList<SnackBar> Owned(PlayerId player) => _chains.TryGetValue(player, out var c) ? c : [];

    public SnackBar? Find(PlayerId player, string bar)
    {
        foreach (var b in Owned(player))
            if (b.Id == bar) return b;
        return null;
    }

    private long Cost(int count) => EconomyMath.Round(_rules.BaseCost * Math.Pow(_rules.CostGrowth, count) / 10) * 10;
    public long NextPrice(PlayerId player) => Cost(Owned(player).Count);
    public long UpgradeCost(int level) => EconomyMath.Round(_rules.UpgradeBase * Math.Pow(_rules.UpgradeGrowth, level) / 10) * 10;

    private double Raw(SnackBar bar, int count) =>
        _rules.BaseIncomePerMinute * (1 + _rules.LevelBoost * bar.Level) * (1 + _rules.NetworkBonus * (count - 1));

    /// <summary>The chain total bends towards its cap above the knee.</summary>
    private double Share(List<SnackBar> chain)
    {
        var total = 0.0;
        foreach (var b in chain) total += Raw(b, chain.Count);
        if (!(total > _rules.Knee)) return 1;
        var over = total - _rules.Knee;
        return (_rules.Knee + over / (1 + over / (_rules.Cap - _rules.Knee))) / total;
    }

    public double IncomePerMinute(PlayerId player)
    {
        if (!_chains.TryGetValue(player, out var chain)) return 0;
        var total = 0.0;
        foreach (var b in chain) total += Raw(b, chain.Count);
        return total * Share(chain);
    }

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case BuySnackBarCommand c:
                if (!AtCounter(c.Player, c.Bar, context)) return;
                var price = NextPrice(c.Player);
                if (Find(c.Player, c.Bar) is not null) Refuse(c.Player, Economy.Texts.Owned, context);
                else if (OwnedByOther(c.Player, c.Bar, context)) Refuse(c.Player, Economy.Texts.Claimed, context);
                else if (Owned(c.Player).Count >= _rules.MaxOutlets) Refuse(c.Player, Economy.Texts.Full, context);
                else if (!wallet.TrySpend(c.Player, price, Texts.Chain, context)) Refuse(c.Player, Economy.Texts.NoMoney, context);
                else
                {
                    if (!_chains.TryGetValue(c.Player, out var chain)) _chains[c.Player] = chain = [];
                    chain.Add(new SnackBar { Id = c.Bar });
                    context.Publish(new PropertyTraded(c.Player, c.Bar, price, false));
                    context.Publish(new SnackBarOpened(c.Player, c.Bar));
                }
                break;
            case UpgradeSnackBarCommand c:
                if (!AtCounter(c.Player, c.Bar, context) || Require(c.Player, c.Bar, context) is not { } up) return;
                if (up.Level >= _rules.MaxLevel) Refuse(c.Player, Texts.MaxLevel, context);
                else if (!wallet.TrySpend(c.Player, UpgradeCost(up.Level), Texts.Chain, context)) Refuse(c.Player, Economy.Texts.NoMoney, context);
                else up.Level++;
                break;
            case CollectTillCommand c:
                if (!AtCounter(c.Player, c.Bar, context) || Require(c.Player, c.Bar, context) is not { } full) return;
                var euros = (long)Math.Floor(full.Till);
                wallet.Earn(c.Player, euros, Texts.Chain, context);
                full.Till -= euros;
                break;
            case SellSnackBarCommand c:
                if (Require(c.Player, c.Bar, context) is not { } sold) return;
                var refund = (long)Math.Floor(Cost(Owned(c.Player).Count - 1) * _rules.SellBack) + (long)Math.Floor(sold.Till);
                _chains[c.Player].Remove(sold);
                wallet.Earn(c.Player, refund, Texts.Chain, context);
                context.Publish(new PropertyTraded(c.Player, c.Bar, refund, true));
                break;
        }
    }

    private static void Refuse(PlayerId player, TextKey why, SimContext context) => context.Publish(new Refused(player, why));

    private SnackBar? Require(PlayerId player, string bar, SimContext context)
    {
        var b = Find(player, bar);
        if (b is null) Refuse(player, Economy.Texts.NotOwned, context);
        return b;
    }

    private bool AtCounter(PlayerId player, string bar, SimContext context)
    {
        if (!_bars.TryGetValue(bar, out var def)) Refuse(player, Economy.Texts.Unknown, context);
        else if (context.Find(player)!.Position.DistanceTo(def.Counter) > _rules.UseRadius) Refuse(player, Texts.TooFar, context);
        else return true;
        return false;
    }

    private bool OwnedByOther(PlayerId player, string bar, SimContext context)
    {
        foreach (var other in context.Players)
            if (other.Connected && other.Id != player && Find(other.Id, bar) is not null) return true;
        return false;
    }

    public void Tick(SimContext context)
    {
        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
        {
            if (!players[i].Connected || !_chains.TryGetValue(players[i].Id, out var chain) || chain.Count == 0) continue;
            var share = Share(chain);
            foreach (var bar in chain)
            {
                var perMinute = Raw(bar, chain.Count) * share;
                var cap = perMinute * _rules.CapMinutes;
                if (bar.Till < cap) bar.Till = Math.Min(cap, bar.Till + perMinute * context.Delta / 60);
            }
        }
    }

    /// <summary>A snack bar of the old chain (snackrules.js), with its level and what is in the till.</summary>
    public void Import(PlayerId player, string bar, int level, double till)
    {
        if (bar.Length is 0 or > 60 || Find(player, bar) is not null || Owned(player).Count >= _rules.MaxOutlets) return;
        if (!_chains.TryGetValue(player, out var chain)) _chains[player] = chain = [];
        chain.Add(new SnackBar { Id = bar, Level = Math.Clamp(level, 0, _rules.MaxLevel), Till = double.IsFinite(till) ? Math.Clamp(till, 0, 1e6) : 0 });
    }

    public JsonNode Save() => SaveJson.Players(_chains, chain => new JsonArray(chain.Select(b =>
        (JsonNode)new JsonObject { ["id"] = b.Id, ["level"] = b.Level, ["till"] = b.Till }).ToArray()));

    public void Load(JsonNode data)
    {
        _chains.Clear();
        foreach (var (key, value) in SaveJson.Reparse(data))
        {
            if (!int.TryParse(key, System.Globalization.CultureInfo.InvariantCulture, out var id) || value is not JsonArray list) continue;
            _chains[new PlayerId(id)] = list.OfType<JsonObject>().Take(_rules.MaxOutlets).Select(n => new SnackBar
            {
                Id = SaveJson.String(n["id"]) ?? "", Level = Math.Clamp(SaveJson.Int(n["level"]), 0, _rules.MaxLevel),
                Till = Math.Clamp(SaveJson.Double(n["till"]), 0, 1e6),
            }).ToList();
        }
    }
}

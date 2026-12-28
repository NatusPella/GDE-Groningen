using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Economy;
using Gde.Interiors;

namespace Gde.Business;

/// <summary>
/// One name per player from 0 to 100. A high name gives a discount in shops and better paid jobs, a low one more police
/// attention and worse pay. The discount is paid back after a purchase; the job system
/// asks for the pay factor.
/// </summary>
public sealed class ReputationSystem(BusinessCatalog catalog, IWallet wallet) : ISystem
{
    private sealed class State
    {
        public double Score;
        public int Stars;
    }

    private readonly Dictionary<PlayerId, State> _states = [];
    private readonly NeighbourMemory _neighbours = new();
    private readonly ReputationRules _rules = catalog.Rules.Reputation;

    public string Key => "business.reputation";

    private State Get(PlayerId player)
    {
        if (!_states.TryGetValue(player, out var s)) _states[player] = s = new State { Score = _rules.Neutral };
        return s;
    }

    public double Score(PlayerId player) => _states.TryGetValue(player, out var s) ? s.Score : _rules.Neutral;

    private TierRule TierOf(double score)
    {
        var tier = _rules.Tiers[0];
        foreach (var t in _rules.Tiers)
            if (score >= t.Min) tier = t;
        return tier;
    }

    public TextKey Tier(PlayerId player) => new(TierOf(Score(player)).Name);

    private static double Round2(double v) => Math.Round(v, 2, MidpointRounding.AwayFromZero);

    /// <summary>Share of the price paid in shops: 1 below 60, down to 0.9 at 100.</summary>
    public double ShopFactor(PlayerId player)
    {
        var s = Score(player);
        return s < 60 ? 1 : Round2(1 - Math.Min(_rules.ShopDiscountMax, (s - 60) / 40 * _rules.ShopDiscountMax));
    }

    public long DiscountedPrice(PlayerId player, long price) =>
        price <= 0 ? price : Math.Max(1, EconomyMath.Round(price * ShopFactor(player)));

    public double JobFactor(PlayerId player)
    {
        var s = Score(player);
        if (s >= 60) return Round2(1 + (s - 60) / 40 * _rules.JobBonusMax);
        return s < 30 ? Round2(1 - (30 - s) / 30 * _rules.JobMalusMax) : 1;
    }

    /// <summary>For the police: how much heavier an offence counts.</summary>
    public double HeatFactor(PlayerId player)
    {
        var s = Score(player);
        return s >= 40 ? 1 : Round2(1 + (40 - s) / 40 * (_rules.HeatMax - 1));
    }

    /// <summary>For pedestrians: multiplier on the chance of a greeting.</summary>
    public double GreetFactor(PlayerId player)
    {
        var s = Score(player);
        return s >= 60 ? Round2(1 + (s - 60) / 40) : s < 30 ? 0.3 : 1;
    }

    public double StareChance(PlayerId player)
    {
        var s = Score(player);
        return s >= 30 ? 0 : Round2(0.25 + (30 - s) / 30 * 0.35);
    }

    /// <summary>One event moves the score at most StepMax.</summary>
    public void Adjust(PlayerId player, double delta, SimContext context)
    {
        if (!double.IsFinite(delta)) return;
        Set(player, Score(player) + Math.Clamp(delta, -_rules.StepMax, _rules.StepMax), context);
    }

    private void Set(PlayerId player, double score, SimContext context)
    {
        var before = Score(player);
        var next = Math.Round(Math.Clamp(score, 0, 100), 1);
        if (next == before) return;
        Get(player).Score = next;
        context.Publish(new ReputationChanged(player, next, new TextKey(TierOf(next).Name), TierOf(next) != TierOf(before)));
    }

    /// <summary>A new day: below the middle a name recovers one point.</summary>
    internal void Drift(PlayerId player, SimContext context)
    {
        var s = Score(player);
        if (s < _rules.Neutral) Set(player, Math.Min(_rules.Neutral, s + 1), context);
    }

    public void Tick(SimContext context) { }

    public void On(IEvent happened, SimContext context)
    {
        switch (happened)
        {
            case ReputationDeed d: Adjust(d.Player, d.Delta, context); break;
            case BurglaryNoise n when _neighbours.Note(n.Player, n.Where, context.Tick * context.Delta) is { } seen:
                Adjust(n.Player, seen.Delta, context);
                context.Publish(new NeighboursNoticed(n.Player, seen.Times));
                break;
            case PlayerArrested a: Adjust(a.Player, _rules.Arrest, context); break;
            case WantedChanged w:
                var state = Get(w.Player);
                if (w.Stars > state.Stars) Adjust(w.Player, _rules.Star, context);
                state.Stars = w.Stars;
                break;
            // every paid round counts; the factor on the pay itself is applied by the job system, inside its cap
            case JobPaid p: Adjust(p.Player, _rules.Job, context); break;
            case ItemBought b:
                var discount = b.Price - DiscountedPrice(b.Player, b.Price);
                if (discount > 0) wallet.Earn(b.Player, discount, Texts.Reputation, context);
                break;
        }
    }

    /// <summary>The name made in the old game (reputation.js); one already earned here stays.</summary>
    public void Import(PlayerId player, double score)
    {
        if (double.IsFinite(score) && Score(player) == _rules.Neutral) Get(player).Score = Math.Clamp(score, 0, 100);
    }

    public JsonNode Save() => SaveJson.Players(_states, s => new JsonObject { ["score"] = s.Score, ["stars"] = s.Stars });

    public void Load(JsonNode data) => SaveJson.Players(SaveJson.Reparse(data), _states, o => new State
    {
        Score = Math.Clamp(SaveJson.Double(o["score"], _rules.Neutral), 0, 100),
        Stars = Math.Clamp(SaveJson.Int(o["stars"]), 0, 5),
    });
}

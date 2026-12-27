using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Economy;

namespace Gde.Business;

/// <summary>The answer to Jelle's trick that waits: the id of one of its choices.</summary>
public sealed record AnswerRivalCommand(PlayerId Player, string Choice) : ICommand;

/// <summary>A trick or a bid of Us Mem Snacks that waits for an answer.</summary>
public sealed record RivalMove(string Kind, int Id, int Wagon, string Spot, double Depth, long Price, bool Bribed, int Quote, int Day, int Deadline);

/// <summary>What a trick still does: "dicht" (no sales), "omzet" (times Mult) or "rep" (plus Delta on the name).</summary>
public sealed record RivalMod(string Kind, int Wagon, int Until, double Mult, double Delta, int Move);

public sealed record PriceWar(int Until, double Depth, bool Matched, bool Softened, int Move);

public sealed partial class SnackBusiness
{
    /// <summary>Pitches Us Mem took on top of its opening ones.</summary>
    internal readonly HashSet<string> RivalGained = new(StringComparer.Ordinal);
    public int RivalPremises { get; internal set; } = 3;
    public int RivalChain { get; internal set; } = 1;
    public double RivalMood { get; internal set; } = 20;
    public double RivalRep { get; internal set; } = SnackWagonSystem.RivalRepStart;
    internal int LastExpand, LastBid, LastTrick, MoveSeq;
    internal readonly List<RivalMod> Mods = [];
    public RivalMove? Move { get; internal set; }
    public PriceWar? War { get; internal set; }
    public int DisputesWon { get; internal set; }
    public int DisputesLost { get; internal set; }
}

/// <summary>
/// Jelle's tricks (game/js/rival.js and jellebaas.js): Us Mem Snacks grows, bids on your pitches and plays the business
/// with a smile: a broken fryer, a bad day, a false review, a price war, a bought-away seller and trouble with the
/// permit. Paper and money, never violence. Allies are the neighbourhoods you helped. Every player has an own Us Mem
/// (the multiplayer rule): only the pitches held by other players limit its growth.
/// </summary>
public sealed partial class SnackWagonSystem
{
    public const double RivalRepStart = 60;
    public const long LeviesPay = 400, LeviesLoss = 300;
    public const int TrickRest = 3, AllyAfter = 3, RivalShareSpots = 6;

    /// <summary>The act of the player's story (1 to 6), 0 without one: who of Jelle's people is seen at a trick.</summary>
    public Func<PlayerId, int>? Act { get; set; }

    private static readonly Dictionary<string, (string Id, long Cost)[]> RivalChoices = new(StringComparer.Ordinal)
    {
        ["storing"] = [("repareer", 350), ("wacht", 0)],
        ["pech"] = [("sleep", 250), ("wacht", 0)],
        ["recensie"] = [("actie", 200), ("reageer", 0), ("negeer", 0)],
        ["oorlog"] = [("reclame", 600), ("meeprijzen", 0), ("negeer", 0)],
        ["overkoop"] = [("loon", 0), ("laatgaan", 0)],
        ["bod"] = [("verkoop", 0), ("weiger", 0)],
        ["vergunning"] = [("bondgenoten", 0), ("beroep", 0), ("betaal", LeviesPay)],
    };

    private static readonly (string Kind, int Weight)[] Tricks =
        [("storing", 3), ("pech", 2), ("recensie", 3), ("oorlog", 2), ("overkoop", 1), ("vergunning", 2)];

    public static IReadOnlyList<(string Id, long Cost)> ChoicesOf(string kind) => RivalChoices.GetValueOrDefault(kind) ?? [];

    /// <summary>How many pitches Us Mem holds in this player's game.</summary>
    public int RivalCount(PlayerId player) => _rules.Spots.Count(s => RivalHolds(player, s.Id));

    /// <summary>The neighbourhoods that stand behind the player: three helps in the same part of the province.</summary>
    public IReadOnlyList<string> Allies(PlayerId player) => Of(player) is { } b ? AlliesOf(b) : [];

    private List<string> AlliesOf(SnackBusiness b) =>
        b.Helps.GroupBy(h => _spots[h.Key].Cluster, h => h.Value).Where(g => g.Sum() >= AllyAfter).Select(g => g.Key)
            .Order(StringComparer.Ordinal).ToList();

    private static double NameOf(SnackBusiness b, double score) =>
        Math.Clamp(score + b.Mods.Where(m => m.Kind == "rep" && m.Until >= b.Day).Sum(m => m.Delta), 0, 100);

    // a price war reaches the city and Haren; regulars hold on to you
    private (double Demand, double Price) WarAt(SnackBusiness b, SpotDef spot, double price)
    {
        if (b.War is not { } war || war.Until < b.Day || spot.Cluster is not ("stad" or "zuid")) return (1, price);
        if (war.Matched) return (1 - 0.1 * war.Depth, price * (1 - war.Depth));
        var shield = 1 - 0.6 * Math.Clamp(b.LoyalAt(spot.Id), 0, 100) / 100;
        return (1 - (war.Softened ? 0.4 : 0.8) * war.Depth * shield, price);
    }

    // every pitch of Us Mem in the same part takes another 3 percent, at most 15
    private double NearRival(PlayerId player, SpotDef spot) =>
        Math.Min(0.15, 0.03 * _rules.Spots.Count(s => s.Id != spot.Id && s.Cluster == spot.Cluster && RivalHolds(player, s.Id)));

    /// <summary>One day of Us Mem, before the wagons of that day sell.</summary>
    private void RivalDay(PlayerId player, SnackBusiness b, SimContext context)
    {
        b.RivalMood = Math.Clamp(b.RivalMood - 2, 5, 100);
        var d = b.Day;
        if (d % 20 == 0) b.RivalPremises = Math.Min(24, b.RivalPremises + 1);
        if (d % 45 == 0) b.RivalChain = Math.Min(4, b.RivalChain + 1);
        Expand(player, b, context);
        Expire(player, b, context);
        b.Mods.RemoveAll(m => m.Until < d);
        if (b.War is { } war && war.Until < d) b.War = null;
        if (b.Move is not null) return;
        if (!Bid(player, b, context)) Trick(player, b, context);
    }

    private void Expand(PlayerId player, SnackBusiness b, SimContext context)
    {
        var wait = 9 + (int)(BusinessMath.Unit("usmem.wacht", b.Day / 7) * 6);
        // only who has a business of his own has a competitor that grows
        if (b.Own is null && b.Permits.Count == 0 || b.Day - b.LastExpand < wait || RivalCount(player) >= RivalShareSpots) return;
        b.LastExpand = b.Day;
        var free = _rules.Spots.Where(s => !RivalHolds(player, s.Id) && !Held(b, s.Id) && !OtherHolds(player, s.Id, context))
            .OrderByDescending(s => s.Foot).ThenBy(s => s.Id, StringComparer.Ordinal).FirstOrDefault();
        if (free is null) return;
        b.TakenOver.Remove(free.Id);
        b.RivalGained.Add(free.Id);
        context.Publish(new BusinessNotice(player, new TextKey("business.rival.expanded")));
    }

    // every 18 to 25 days he bids on the busiest pitch you hold
    private bool Bid(PlayerId player, SnackBusiness b, SimContext context)
    {
        var wait = 18 + (int)(BusinessMath.Unit("usmem.bod", b.Day / 5) * 8);
        if (b.Day - b.LastBid < wait) return false;
        var best = _rules.Spots.Where(s => Held(b, s.Id)).OrderByDescending(s => s.Foot).ThenBy(s => s.Id, StringComparer.Ordinal).FirstOrDefault();
        if (best is null) return false;
        var price = EconomyMath.Round(PermitCost(best.Id, 0) * (1.8 + 0.4 * BusinessMath.Unit("usmem.bodprijs", BusinessMath.Text(best.Id), b.Day)) / 50) * 50;
        b.LastBid = b.Day;
        b.Move = new RivalMove("bod", ++b.MoveSeq, 0, best.Id, 0, price, false, 0, b.Day, b.Day + 3);
        context.Publish(new BusinessNotice(player, QuoteOf(b.Move)));
        return true;
    }

    /// <summary>The chance of a trick today: his mood, your share and what protects you.</summary>
    public static double TrickChance(double mood, double rivalRep, double share, double protect)
    {
        var own = Math.Clamp(0.7 + 0.3 * rivalRep / RivalRepStart, 0.7, 1.2);
        return Math.Clamp((0.05 + 0.12 * Math.Clamp(mood, 0, 100) / 100 + (share > 0.5 ? 0.04 : 0)) * (1 - Math.Clamp(protect, 0, 0.6)) * own, 0, 0.22);
    }

    private void Trick(PlayerId player, SnackBusiness b, SimContext context)
    {
        var wagons = new List<Wagon>();
        if (b.Own?.Spot is not null) wagons.Add(b.Own);
        wagons.AddRange(b.Fleet.Where(w => w.Spot is not null));
        if (wagons.Count == 0 || b.Day - b.LastTrick < TrickRest) return;
        var mine = HeldCount(b);
        var theirs = RivalCount(player);
        var share = mine + theirs == 0 ? 0 : mine / (double)(mine + theirs);
        var protect = (b.Upgrades.Contains("pan") ? 0.25 : 0) + NameOf(b, reputation.Score(player)) / 100 * 0.2;
        if (BusinessMath.Unit("usmem.streek", b.Day, player.Value) >= TrickChance(b.RivalMood, b.RivalRep, share, protect)) return;
        var staffed = wagons.Where(w => w.Id != 0).ToList();
        var pool = new List<string>();
        foreach (var (kind, weight) in Tricks)
            if (kind != "overkoop" || staffed.Count > 0)
                for (var i = 0; i < weight; i++) pool.Add(kind);
        var picked = pool[(int)(BusinessMath.Unit("usmem.soort", b.Day, player.Value) * pool.Count)];
        var from = picked == "overkoop" ? staffed : wagons;
        var wagon = from[(int)(BusinessMath.Unit("usmem.wagen", b.Day, player.Value) * from.Count)];
        var depth = picked == "oorlog" ? Math.Round(0.12 + 0.02 * b.RivalChain + 0.06 * BusinessMath.Unit("usmem.diepte", b.Day), 2) : 0;
        var bribed = picked == "vergunning" && BusinessMath.Unit("usmem.envelop", b.Day, player.Value) < 0.35;
        // every trick has two things Jelle says
        var quote = 1 + (int)(BusinessMath.Unit("usmem.zin", b.Day, player.Value) * 2);
        Raise(player, b, picked, wagon.Id, wagon.Spot!, depth, bribed, quote, context);
    }

    /// <summary>Puts a trick on the table. Its default takes effect at once; an answer can still better it.</summary>
    internal void Raise(PlayerId player, SnackBusiness b, string kind, int wagon, string spot, double depth, bool bribed, int quote, SimContext context)
    {
        b.LastTrick = b.Day;
        var move = new RivalMove(kind, ++b.MoveSeq, wagon, spot, depth, 0, bribed, quote, b.Day, b.Day + (kind == "vergunning" ? 5 : 3));
        b.Move = move;
        // while the dispute runs the customers wait for the papers
        if (kind == "vergunning") b.Mods.Add(new RivalMod("omzet", wagon, move.Deadline, 0.7, 0, move.Id));
        else if (kind != "overkoop") Apply(player, b, move, "", context);
        context.Publish(new BusinessNotice(player, QuoteOf(move)));
        // somebody of his crew is seen at it (jellebaas.js)
        if (Act?.Invoke(player) is >= 1 and <= 5 and var act)
            context.Publish(new BusinessNotice(player, new TextKey($"business.rival.crew.{act}.{kind}")));
    }

    public static TextKey QuoteOf(RivalMove move) => new(move.Kind == "bod" ? "business.rival.quote.bod"
        : $"business.rival.quote.{move.Kind}{(move.Bribed ? ".bribed" : "")}.{move.Quote}");

    // what an answer (or none, "") does to the wagon and the name
    private void Apply(PlayerId player, SnackBusiness b, RivalMove move, string choice, SimContext context)
    {
        var day = b.Day;
        switch (move.Kind)
        {
            case "storing":
                b.Mods.Add(choice == "repareer" ? new RivalMod("omzet", move.Wagon, day, 0.6, 0, move.Id) : new RivalMod("omzet", move.Wagon, day + 1, 0.3, 0, move.Id));
                break;
            case "pech":
                b.Mods.Add(new RivalMod("dicht", move.Wagon, choice == "sleep" ? day : day + 1, 1, 0, move.Id));
                break;
            case "recensie":
                var (delta, days, rep) = choice switch { "actie" => (-2.0, 4, 3.0), "reageer" => (-4.0, 6, 1.0), _ => (-8.0, 6, 0.0) };
                b.Mods.Add(new RivalMod("rep", 0, day + days, 1, delta, move.Id));
                if (rep > 0) reputation.Adjust(player, rep, context);
                break;
            case "oorlog":
                b.War = new PriceWar(day + 8, move.Depth, choice == "meeprijzen", choice == "reclame", move.Id);
                if (choice == "reclame") reputation.Adjust(player, 4, context);
                break;
            case "overkoop":
                if (b.Fleet.Find(w => w.Id == move.Wagon) is not { Employee: { } seller } wagon) break;
                if (choice == "loon") wagon.WageUp = Math.Min(100, wagon.WageUp + 20);
                else
                {
                    b.Mods.Add(new RivalMod("dicht", wagon.Id, day + 1, 1, 0, move.Id));
                    var staff = catalog.Staff;
                    wagon.WageUp = 0;
                    wagon.Employee = seller with
                    {
                        Id = $"w{wagon.Id}d{day}", Name = staff.Names[(int)(BusinessMath.Unit("usmem.nieuw", day, wagon.Id) * staff.Names.Length)],
                        Skill = (int)EconomyMath.Round(staff.SkillMin + BusinessMath.Unit("usmem.vak", day, wagon.Id) * staff.SkillRange),
                    };
                }
                break;
        }
    }

    private static void Drop(SnackBusiness b, int move)
    {
        b.Mods.RemoveAll(m => m.Move == move);
        if (b.War?.Move == move) b.War = null;
    }

    private void Answer(PlayerId player, string choice, SimContext context)
    {
        if (Of(player) is not { Move: { } move } b || RivalChoices[move.Kind].FirstOrDefault(c => c.Id == choice) is not { Id: not null } picked)
        {
            Refuse(player, Economy.Texts.Unknown, context);
            return;
        }
        if (choice == "bondgenoten" && AlliesOf(b).Count == 0)
        {
            Refuse(player, new TextKey("business.no.allies"), context);
            return;
        }
        if (choice == "verkoop" && !Held(b, move.Spot))
        {
            Refuse(player, Economy.Texts.NotOwned, context);
            return;
        }
        if (picked.Cost > 0 && !Pay(player, picked.Cost, Texts.Wagon, context)) return;
        b.Move = null;
        switch (move.Kind)
        {
            case "vergunning":
                Drop(b, move.Id);
                if (choice == "betaal") Say(player, "vergunning.betaal", context);
                else Dispute(player, b, move, choice == "bondgenoten", context);
                break;
            case "bod":
                if (choice == "verkoop")
                {
                    b.Permits.Remove(move.Spot);
                    b.TakenOver.Remove(move.Spot);
                    b.RivalGained.Add(move.Spot);
                    b.RivalMood = Math.Clamp(b.RivalMood - 10, 0, 100);
                    if (b.Own?.Spot == move.Spot) b.Own.Spot = null;
                    foreach (var w in b.Fleet)
                        if (w.Spot == move.Spot) w.Spot = null;
                    wallet.Earn(player, move.Price, Texts.Wagon, context);
                    Say(player, "bod.verkoop", context);
                }
                else
                {
                    reputation.Adjust(player, 1, context);
                    Say(player, "bod.weiger", context);
                }
                break;
            default:
                Drop(b, move.Id);
                Apply(player, b, move, choice, context);
                Say(player, $"{move.Kind}.{choice}", context);
                break;
        }
    }

    private static void Say(PlayerId player, string what, SimContext context) =>
        context.Publish(new BusinessNotice(player, new TextKey("business.rival.done." + what)));

    /// <summary>
    /// The permit dispute: your goodwill, regulars, allies and name against his rules, mood and, one time in three, an
    /// envelope that can blow up in his face. Losing costs levies and three slow days; the pitch stays yours.
    /// </summary>
    public static (bool Win, bool BribeFailed, double Yours, double His) Judge(double goodwill, double loyal, int allies, bool allyCall,
        double name, double mood, bool bribed, int day, string spot)
    {
        allies = Math.Clamp(allies, 0, 4);
        var noise = (BusinessMath.Unit("geschil", BusinessMath.Text(spot), day) - 0.5) * 8;
        var yours = 0.35 * Math.Clamp(goodwill, 0, 100) + 0.25 * Math.Clamp(loyal, 0, 100) + 8 * allies + (allyCall && allies > 0 ? 20 : 0)
            + 0.15 * Math.Clamp(name, 0, 100) + noise;
        var failed = bribed && BusinessMath.Unit("omkoping", BusinessMath.Text(spot), day)
            < Math.Clamp(0.3 + 0.4 * Math.Clamp(goodwill, 0, 100) / 100 + 0.1 * allies, 0, 0.9);
        var his = 45 + 0.15 * Math.Clamp(mood, 0, 100) + (bribed && !failed ? 25 : 0) - (failed ? 10 : 0);
        return (failed || yours >= his, failed, yours, his);
    }

    private void Dispute(PlayerId player, SnackBusiness b, RivalMove move, bool allyCall, SimContext context)
    {
        var verdict = Judge(b.Goodwill, b.LoyalAt(move.Spot), AlliesOf(b).Count, allyCall, reputation.Score(player), b.RivalMood,
            move.Bribed, b.Day, move.Spot);
        b.RivalRep = Math.Clamp(b.RivalRep + (verdict.BribeFailed ? -15 : verdict.Win ? -8 : 2), 0, 100);
        if (verdict.Win)
        {
            b.DisputesWon++;
            b.Goodwill = Math.Min(100, b.Goodwill + 4);
        }
        else
        {
            b.DisputesLost++;
            b.Goodwill = Math.Max(0, b.Goodwill - 2);
            wallet.Charge(player, LeviesLoss, Texts.Wagon, context);
            b.Mods.Add(new RivalMod("omzet", move.Wagon, b.Day + 2, 0.5, 0, move.Id));
        }
        Say(player, verdict.BribeFailed ? "dispute.bribe" : verdict.Win ? "dispute.won" : "dispute.lost", context);
    }

    // nobody answered in time: the cheapest way, and a dispute runs as an appeal
    private void Expire(PlayerId player, SnackBusiness b, SimContext context)
    {
        if (b.Move is not { } move || b.Day <= move.Deadline) return;
        b.Move = null;
        if (move.Kind == "vergunning")
        {
            Drop(b, move.Id);
            Dispute(player, b, move, false, context);
        }
        else if (move.Kind == "overkoop") Apply(player, b, move, "laatgaan", context);
        else if (move.Kind == "bod") Say(player, "bod.expired", context);
    }

    private static JsonObject WriteRival(SnackBusiness b) => new()
    {
        ["gained"] = SaveJson.Strings(b.RivalGained), ["premises"] = b.RivalPremises, ["chain"] = b.RivalChain, ["mood"] = b.RivalMood,
        ["rep"] = b.RivalRep, ["expand"] = b.LastExpand, ["bid"] = b.LastBid, ["trick"] = b.LastTrick, ["seq"] = b.MoveSeq,
        ["won"] = b.DisputesWon, ["lost"] = b.DisputesLost,
        ["move"] = b.Move is { } m ? new JsonArray(m.Kind, m.Id, m.Wagon, m.Spot, m.Depth, m.Price, m.Bribed, m.Quote, m.Day, m.Deadline) : null,
        ["war"] = b.War is { } w ? new JsonArray(w.Until, w.Depth, w.Matched, w.Softened, w.Move) : null,
        ["mods"] = new JsonArray(b.Mods.Select(x => (JsonNode)new JsonArray(x.Kind, x.Wagon, x.Until, x.Mult, x.Delta, x.Move)).ToArray()),
    };

    private void ReadRival(SnackBusiness b, JsonNode? node)
    {
        if (node is not JsonObject o) return;
        b.RivalGained.UnionWith(SaveJson.Strings(o["gained"]).Where(_spots.ContainsKey));
        b.RivalPremises = Math.Clamp(SaveJson.Int(o["premises"], 3), 0, 99);
        b.RivalChain = Math.Clamp(SaveJson.Int(o["chain"], 1), 1, 4);
        b.RivalMood = Math.Clamp(SaveJson.Double(o["mood"], 20), 0, 100);
        b.RivalRep = Math.Clamp(SaveJson.Double(o["rep"], RivalRepStart), 0, 100);
        (b.LastExpand, b.LastBid, b.LastTrick, b.MoveSeq) = (SaveJson.Int(o["expand"]), SaveJson.Int(o["bid"]), SaveJson.Int(o["trick"]), SaveJson.Int(o["seq"]));
        (b.DisputesWon, b.DisputesLost) = (SaveJson.Int(o["won"]), SaveJson.Int(o["lost"]));
        if (o["move"] is JsonArray { Count: 10 } m && SaveJson.String(m[0]) is { } kind && RivalChoices.ContainsKey(kind)
            && SaveJson.String(m[3]) is { } spot && _spots.ContainsKey(spot))
            b.Move = new RivalMove(kind, SaveJson.Int(m[1]), SaveJson.Int(m[2]), spot, Math.Clamp(SaveJson.Double(m[4]), 0, 0.5),
                Math.Clamp(SaveJson.Long(m[5]), 0, EconomyMath.MaxMoney), SaveJson.Bool(m[6]), Math.Clamp(SaveJson.Int(m[7]), 0, 2),
                SaveJson.Int(m[8]), SaveJson.Int(m[9]));
        if (o["war"] is JsonArray { Count: 5 } w)
            b.War = new PriceWar(SaveJson.Int(w[0]), Math.Clamp(SaveJson.Double(w[1]), 0, 0.5), SaveJson.Bool(w[2]), SaveJson.Bool(w[3]), SaveJson.Int(w[4]));
        foreach (var x in (o["mods"] as JsonArray ?? []).Take(32))
            if (x is JsonArray { Count: 6 } a && SaveJson.String(a[0]) is "dicht" or "omzet" or "rep")
                b.Mods.Add(new RivalMod(SaveJson.String(a[0])!, SaveJson.Int(a[1]), SaveJson.Int(a[2]), Math.Clamp(SaveJson.Double(a[3], 1), 0, 2),
                    Math.Clamp(SaveJson.Double(a[4]), -20, 20), SaveJson.Int(a[5])));
    }
}

using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Saving;

namespace Gde.Football;

/// <summary>Join the sports day of the season; Scores 0 to 1 per event, missing ones count 0.7.</summary>
public sealed record PlaySportsDay(PlayerId Player, double[] Scores) : ICommand;
/// <summary>Extend the contract of a signed player with one to two seasons, paid from the club purse.</summary>
public sealed record RenewFootballer(PlayerId Player, string Id, int Seasons = 1) : ICommand;
/// <summary>Offer one of your club's players to the club of another player, for club money.</summary>
public sealed record OfferClubTrade(PlayerId Player, PlayerId To, string Id, long Price) : ICommand;
/// <summary>The answer names the offer it was given to, so a newer one cannot slip in under a "yes".</summary>
public sealed record AnswerClubTrade(PlayerId Player, bool Accept, int From, string Id, long Price) : ICommand;

/// <summary>An offer waiting for an answer.</summary>
public sealed record ClubOffer(int From, string Id, string Name, long Price);

public sealed record FootballBeat(PlayerId Player, int Beat, TextKey Line) : IEvent;
public sealed record FootballRankUp(PlayerId Player, int Rank, TextKey[] Lines) : IEvent;
public sealed record FootballSportsDay(PlayerId Player, int Total, int Medal, long Amount) : IEvent;
public sealed record FootballContractEnded(PlayerId Player, string Name) : IEvent;
public sealed record ClubTradeOffered(PlayerId Player, PlayerId From, string Name, long Price) : IEvent;
public sealed record ClubTradeDone(PlayerId Player, PlayerId Other, string Name, long Price, bool Accepted) : IEvent;

/// <summary>
/// The rank arc of the career (game/js/footballrank.js, voetbalbeats.js, voetbalsportdag.js, voetbaltransfers.js): the six
/// ranks with their moments, the story beats, captain and trainer, the sports day, contracts, the transfers of the other
/// clubs and the trade between the clubs of two players. All of it per player.
/// </summary>
public sealed partial class FootballCareerSystem
{
    public const int ContractMax = 3, SquadMax = 22, SquadMin = 13;
    private const double TradeTax = 0.1;
    private static readonly TextKey SportsMoney = new("football.money.sportsday"), ContractMoney = new("football.money.contract");
    private static readonly (int Min, long Amount)[] SportsMedals = [(80, 120), (65, 80), (50, 50), (0, 20)];

    /// <summary>The other players with a club of their own, to trade with.</summary>
    public IEnumerable<(PlayerId Player, string Club)> Owners(PlayerId except) =>
        _careers.Where(c => c.Key != except.Value && c.Value.Owned is not null).OrderBy(c => c.Key)
            .Select(c => (new PlayerId(c.Key), c.Value.Owned!));

    /// <summary>1 sub, 2 debut, 3 promoted, 4 wanted, 5 captain, 6 trainer, manager or in the top division.</summary>
    public static int Rank(FootballCareer c)
    {
        var rank = c.Matches >= 1 ? 2 : 1;
        if (c.Promotions >= 1) rank = 3;
        if (c.Bid || c.Moved) rank = Math.Max(rank, 4);
        if (c.Captain) rank = Math.Max(rank, 5);
        return c.Trainer || c.Owned is not null || c.Division == "kroon" ? 6 : rank;
    }

    // a career from before this arc never gets the moments of the ranks it already has
    private void Climb(PlayerId player, FootballCareer c, SimContext context)
    {
        var now = Rank(c);
        if (c.RankSeen == 0) { c.RankSeen = now; return; }
        for (var r = c.RankSeen + 1; r <= now; r++)
            context.Publish(new FootballRankUp(player, r, [new($"football.rank.{r}.0"), new($"football.rank.{r}.1"), new($"football.rank.{r}.2")]));
        c.RankSeen = Math.Max(c.RankSeen, now);
    }

    private static bool Ready(FootballCareer c, int beat) => beat switch
    {
        1 => true,
        2 => c.Trained,
        3 => c.Matches >= 1,
        4 => c.Goals >= 1,
        5 => c.Promotions >= 1,
        6 => c.Season >= 2 && c.Bid,
        7 => c.Cups > 0,
        8 => c.Season >= 3 && c.Captain,
        9 => c.Trainer,
        10 => c.Owned is not null,
        _ => false,
    };

    /// <summary>The next beat whose moment has come; a beat does not wait for an earlier one.</summary>
    private void NextBeat(PlayerId player, FootballCareer c, SimContext context)
    {
        for (var beat = 1; beat <= 10; beat++)
        {
            if ((c.Beats & (1 << beat)) != 0 || !Ready(c, beat)) continue;
            c.Beats |= 1 << beat;
            context.Publish(new FootballBeat(player, beat, new TextKey($"football.beat.B{beat}.{c.Character}")));
            return;
        }
    }

    // the roles the squad and the board hand out in the break
    private void Promote(PlayerId player, FootballCareer c, int rank)
    {
        if (c.Season >= 3 && !c.Captain)
        {
            var squad = Squad(player, c.Club);
            squad.Sort((a, b) => b.Rating - a.Rating);
            if (Hero(c).Rating >= squad[squad.Count / 2].Rating || rank <= 4) c.Captain = true;
        }
        if (c.Captain && c.Season >= 4) c.Trainer = true;
    }

    /// <summary>The four events of a season's sports day: one of the five attributes drops out.</summary>
    public static Attribute[] SportsEvents(int season) =>
        [.. Enumerable.Range(0, 5).Where(i => i != (int)(Hash("sportdag", (ulong)season) % 5)).Select(i => (Attribute)i)];

    private void Sports(FootballCareer c, PlaySportsDay s, SimContext context)
    {
        if (c.SportsSeason == c.Season) { Refuse(s.Player, "sports_done", context); return; }
        if (c.InjuredDays > 0) { Refuse(s.Player, "injured", context); return; }
        var random = new DeterministicRandom(Hash("sportdag-score" + c.Season + c.Club, c.Seed));
        var events = SportsEvents(c.Season);
        double sum = 0;
        for (var i = 0; i < events.Length; i++)
        {
            var score = s.Scores is { } all && i < all.Length && double.IsFinite(all[i]) ? Math.Clamp(all[i], 0, 1) : 0.7;
            var attribute = Math.Clamp(c.Attributes[(int)events[i]], 1, 100);
            var jitter = Math.Round((random.NextDouble() - 0.5) * 16);
            sum += Math.Clamp(Math.Round(attribute * 0.6 + score * 40 + jitter), 0, 100);
        }
        var total = (int)Math.Round(sum / events.Length);
        var place = System.Array.FindIndex(SportsMedals, m => total >= m.Min);
        c.SportsSeason = c.Season;
        wallet.Earn(s.Player, SportsMedals[place].Amount, SportsMoney, context);
        context.Publish(new FootballSportsDay(s.Player, total, 3 - place, SportsMedals[place].Amount));
    }

    public static long SalaryOf(SquadPlayer p) => p.Price / 10;

    private void Renew(FootballCareer c, RenewFootballer r, SimContext context)
    {
        if (c.Signed.Find(p => p.Id == r.Id) is not { } signed) { Refuse(r.Player, "unknown", context); return; }
        var now = c.Contracts.GetValueOrDefault(r.Id, 1);
        var extra = Math.Min(Math.Clamp(r.Seasons, 1, ContractMax), ContractMax - now);
        if (extra <= 0) { Refuse(r.Player, "contract_full", context); return; }
        var cost = SalaryOf(signed) * extra;
        if (cost > c.ClubCash) { Refuse(r.Player, "no_money", context); return; }
        c.ClubCash -= cost;
        c.Contracts[r.Id] = now + extra;
        context.Publish(new FootballCareerChanged(r.Player));
    }

    private void Expire(PlayerId player, FootballCareer c, SimContext context)
    {
        for (var i = c.Signed.Count - 1; i >= 0; i--)
        {
            var p = c.Signed[i];
            // a player signed before contracts has none and stays
            if (!c.Contracts.TryGetValue(p.Id, out var left)) continue;
            if (left > 1) { c.Contracts[p.Id] = left - 1; continue; }
            c.Contracts.Remove(p.Id);
            c.Signed.RemoveAt(i);
            context.Publish(new FootballContractEnded(player, p.Name));
        }
    }

    // in the break every other club takes the best free player for its weakest role, if that one is better
    private void AiTransfers(PlayerId player, FootballCareer c)
    {
        var market = Market(player);
        foreach (var club in data.Clubs.Where(k => k.Division != "europa" && k.Id != c.Owned).OrderBy(k => Hash("buy" + k.Id + c.Season, c.Seed)))
        {
            var squad = Squad(player, club.Id);
            if (squad.Count >= SquadMax) continue;
            var weakest = squad.GroupBy(p => p.Role).OrderBy(g => g.Average(p => p.Rating)).First();
            var signing = market.Where(p => p.Role == weakest.Key && p.Price <= club.Budget / 4 && p.Rating > weakest.Min(x => x.Rating) + 5)
                .OrderByDescending(p => p.Rating).ThenBy(p => p.Id, StringComparer.Ordinal).FirstOrDefault();
            if (signing is null) continue;
            market.Remove(signing);
            if (!c.Imports.TryGetValue(club.Id, out var list)) c.Imports[club.Id] = list = [];
            list.Add(signing);
            // the one he replaces leaves, so a squad never grows without end
            var out_ = weakest.OrderBy(p => p.Rating).ThenBy(p => p.Id, StringComparer.Ordinal).First();
            if (list.RemoveAll(p => p.Id == out_.Id) == 0) c.Gone.Add(out_.Id);
        }
    }

    private void Offer(FootballCareer c, OfferClubTrade t, SimContext context)
    {
        if (t.To == t.Player || c.Owned is null || Career(t.To)?.Owned is null) { Refuse(t.Player, "not_owner", context); return; }
        var squad = Squad(t.Player, c.Owned);
        if (squad.Find(p => p.Id == t.Id) is not { } offered || t.Price < 0) { Refuse(t.Player, "unknown", context); return; }
        if (squad.Count <= SquadMin) { Refuse(t.Player, "squad", context); return; }
        Career(t.To)!.Incoming = new ClubOffer(t.Player.Value, t.Id, offered.Name, t.Price);
        context.Publish(new ClubTradeOffered(t.To, t.Player, offered.Name, t.Price));
    }

    private void Answer(FootballCareer buyer, AnswerClubTrade a, SimContext context)
    {
        if (buyer.Incoming is not { } trade || trade.From != a.From || trade.Id != a.Id || trade.Price != a.Price)
        {
            Refuse(a.Player, "no_offer", context);
            return;
        }
        buyer.Incoming = null;
        var from = new PlayerId(trade.From);
        if (Career(from) is not { Owned: { } owned } seller || buyer.Owned is null
            || Squad(from, owned).Find(p => p.Id == trade.Id) is not { } moving) { Refuse(a.Player, "no_offer", context); return; }
        if (!a.Accept) { context.Publish(new ClubTradeDone(from, a.Player, moving.Name, trade.Price, false)); return; }
        if (trade.Price > buyer.ClubCash) { Refuse(a.Player, "no_money", context); return; }
        if (Squad(a.Player, buyer.Owned).Count >= SquadMax) { Refuse(a.Player, "squad", context); return; }
        if (Squad(from, owned).Count <= SquadMin) { Refuse(a.Player, "squad", context); return; }
        buyer.ClubCash -= trade.Price;
        // a tenth is lost, so two clubs cannot make money by passing a player around
        seller.ClubCash += trade.Price - (long)(trade.Price * TradeTax);
        seller.Signed.RemoveAll(p => p.Id == moving.Id);
        seller.Contracts.Remove(moving.Id);
        seller.Sold.Add(moving.Id);
        // the id gets the seller in it: both careers may use the same ids for their own squads
        var arrived = moving with { Id = $"trade{trade.From}:{moving.Id}" };
        buyer.Signed.Add(arrived);
        buyer.Contracts[arrived.Id] = 2;
        context.Publish(new ClubTradeDone(a.Player, from, moving.Name, trade.Price, true));
        context.Publish(new ClubTradeDone(from, a.Player, moving.Name, trade.Price, true));
    }

    private static JsonObject Squadded(SquadPlayer p) =>
        new() { ["id"] = p.Id, ["name"] = p.Name, ["role"] = (int)p.Role, ["skills"] = Array([p.Pace, p.Shot, p.Pass, p.Stamina, p.Defend]) };

    private static SquadPlayer Squadded(JsonNode p) =>
        new(p["id"].Text(), p["name"].Text(), (Role)p["role"].Int(), p["skills"].At(0).Int(), p["skills"].At(1).Int(), p["skills"].At(2).Int(), p["skills"].At(3).Int(), p["skills"].At(4).Int());

    private static void SaveRank(FootballCareer c, JsonObject to)
    {
        var contracts = new JsonObject();
        foreach (var (id, seasons) in c.Contracts.OrderBy(k => k.Key, StringComparer.Ordinal)) contracts[id] = seasons;
        var imports = new JsonObject();
        foreach (var (club, list) in c.Imports.OrderBy(k => k.Key, StringComparer.Ordinal))
            imports[club] = new JsonArray(list.Select(p => (JsonNode)Squadded(p)).ToArray());
        to["rank"] = new JsonObject
        {
            ["data"] = Array([c.Captain ? 1 : 0, c.Trainer ? 1 : 0, c.Bid ? 1 : 0, c.Moved ? 1 : 0, c.Trained ? 1 : 0, c.Promotions, c.RankSeen, c.Beats, c.SportsSeason]),
            ["contracts"] = contracts, ["imports"] = imports,
            ["offer"] = c.Incoming is { } offer ? new JsonArray(offer.From, offer.Id, offer.Name, offer.Price) : null,
            ["gone"] = new JsonArray(c.Gone.Order(StringComparer.Ordinal).Select(o => (JsonNode)o!).ToArray()),
        };
    }

    private static void LoadRank(FootballCareer c, JsonNode n)
    {
        if (n["rank"] is not { } r) return;
        var d = r["data"];
        (c.Captain, c.Trainer, c.Bid, c.Moved, c.Trained) = (d.At(0).Int() == 1, d.At(1).Int() == 1, d.At(2).Int() == 1, d.At(3).Int() == 1, d.At(4).Int() == 1);
        (c.Promotions, c.RankSeen, c.Beats, c.SportsSeason) = (d.At(5).Int(), d.At(6).Int(), d.At(7).Int(), d.At(8).Int());
        if (r["contracts"] is JsonObject contracts)
            foreach (var (id, seasons) in contracts) c.Contracts[id] = seasons.Int();
        if (r["imports"] is JsonObject imports)
            foreach (var (club, list) in imports) c.Imports[club] = [.. list.Items().Select(Squadded)];
        foreach (var id in r["gone"].Items()) c.Gone.Add(id.Text());
        if (r["offer"] is JsonArray offer) c.Incoming = new ClubOffer(offer[0]!.Int(), offer[1]!.Text(), offer[2]!.Text(), offer[3]!.GetValue<long>());
    }
}

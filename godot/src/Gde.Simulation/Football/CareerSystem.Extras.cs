using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Saving;

namespace Gde.Football;

/// <summary>A knock-out of sixteen clubs (game/js/voetbalseason.js): a draw by hash, penalties after a draw.</summary>
public sealed class Knockout
{
    public List<string> Alive { get; } = [];
    public int Round;
    public string? Winner => Alive.Count == 1 ? Alive[0] : null;

    public string? Opponent(string club)
    {
        if (Alive.Count < 2) return null;
        var i = Alive.IndexOf(club);
        return i < 0 || (i ^ 1) >= Alive.Count ? null : Alive[i ^ 1];
    }
}

public enum SponsorGoal { Score, Unbeaten, Promotion }

/// <summary>A sponsor slot of a season. The invented name is football.sponsor.{Sort}.a{First} plus .b{Second}.</summary>
public sealed class Sponsor
{
    public required string Sort { get; init; }
    public required int First { get; init; }
    public required int Second { get; init; }
    public required SponsorGoal Goal { get; init; }
    public required long Amount { get; init; }
    public bool Accepted, Paid;
    /// <summary>The premises that carries its name, 0 while none is found.</summary>
    public long Building;
}

/// <summary>Sign a sponsor of this season; it pays once when its goal is met.</summary>
public sealed record AcceptSponsor(PlayerId Player, int Slot) : ICommand;
/// <summary>Have a player of the market looked at; the free tip once a season picks the best one itself.</summary>
public sealed record ScoutFootballer(PlayerId Player, string Id, bool Free = false) : ICommand;

public sealed record FootballScouted(PlayerId Player, string Id, int Rating, int Ceiling) : IEvent;
public sealed record FootballSponsorPaid(PlayerId Player, int Slot, long Amount) : IEvent;
public sealed record FootballCupTie(PlayerId Player, bool Europe, int Round, int For, int Against, bool Through, bool Won) : IEvent;

public sealed partial class FootballCareerSystem
{
    public const long ScoutCost = 150;
    public const int CoachFromSeason = 4;
    private const long CupPrize = 400, EuropePrize = 1000, CupWin = 100, CupPlayed = 40, EuropeWin = 220, EuropePlayed = 100;
    private static readonly TextKey SponsorMoney = new("football.money.sponsor"), CupMoney = new("football.money.cup"),
        ScoutMoney = new("football.money.scout");
    // the round of the league after which each knock-out round is due
    private static readonly int[] CupAfter = [3, 6, 9, 12], EuropeAfter = [2, 5, 8, 11];
    public static readonly string[] SponsorSorts = ["zuivel", "bakker", "bouwmarkt", "auto", "snackbar", "bank", "supermarkt", "fiets", "energie"];

    /// <summary>The knock-out whose tie this player plays next, or null when the league is next.</summary>
    public (Knockout Cup, bool Europe)? DueTie(FootballCareer c)
    {
        if (Due(c.Europe, c, EuropeAfter)) return (c.Europe!, true);
        return Due(c.Cup, c, CupAfter) ? (c.Cup!, false) : null;

        static bool Due(Knockout? k, FootballCareer c, int[] after) =>
            k is not null && k.Opponent(c.Club) is not null && k.Round < after.Length && c.Round >= after[k.Round];
    }

    public bool CanCoach(PlayerId player) => Career(player) is { Season: >= CoachFromSeason } && NextOpponent(player) is not null;

    private void NewSeason(FootballCareer c)
    {
        c.Sponsors.Clear();
        var random = new DeterministicRandom(Hash("sponsor" + c.Club + c.Season, c.Seed));
        var count = 2 + random.Below(2);
        var sorts = SponsorSorts.OrderBy(s => Hash(s, random.Next())).Take(count).ToArray();
        var goal = random.Below(3);
        var (low, high) = c.Division == "kroon" ? (400, 800) : (250, 500);
        for (var i = 0; i < count; i++)
            c.Sponsors.Add(new Sponsor
            {
                Sort = sorts[i], First = random.Below(4), Second = random.Below(3), Goal = (SponsorGoal)((goal + i) % 3),
                Amount = (low + random.Below(high - low + 1)) / 10 * 10,
            });
        c.SeasonGoals = c.Unbeaten = 0;
        // the first season is the light one: no cup yet
        c.Cup = c.Season >= 2 ? Draw("dijkbeker", c, data.Clubs.Where(k => k.Division != "europa" && k.Id != c.Club)) : null;
        c.Europe = c.EuropeNext ? Draw("waddenbeker", c, data.Clubs.Where(k => k.Division == "europa")) : null;
        c.EuropeNext = false;
    }

    private static Knockout Draw(string name, FootballCareer c, IEnumerable<Club> others)
    {
        var seed = Hash(name + c.Season, c.Seed);
        var field = others.OrderBy(k => Hash(k.Id, seed)).Take(15).Select(k => k.Id).Append(c.Club).OrderBy(id => Hash("draw" + id, seed));
        var cup = new Knockout();
        cup.Alive.AddRange(field);
        return cup;
    }

    // one round of a knock-out; the own tie is given, the others are calculated
    private void PlayRound(PlayerId player, Knockout cup, string? own, int scored, int conceded, bool through, DeterministicRandom random)
    {
        var next = new List<string>(cup.Alive.Count / 2 + 1);
        for (var i = 0; i < cup.Alive.Count; i += 2)
        {
            if (i + 1 >= cup.Alive.Count) { next.Add(cup.Alive[i]); break; }
            string a = cup.Alive[i], b = cup.Alive[i + 1];
            if (a == own || b == own) { next.Add(through ? own! : a == own ? b : a); continue; }
            double sa = Strength(player, a), sb = Strength(player, b);
            int x = Poisson(1.35 * sa / sb, random), y = Poisson(1.35 * sb / sa, random);
            next.Add(x > y || (x == y && random.NextDouble() < 0.5 + (sa - sb) * 0.001) ? a : b);
        }
        cup.Alive.Clear();
        cup.Alive.AddRange(next);
        cup.Round++;
    }

    private void BookTie(PlayerId player, FootballCareer c, Knockout cup, bool europe, int scored, int conceded, FootballMatchFinished? played, SimContext context)
    {
        // a draw goes to penalties
        var through = scored > conceded || (scored == conceded && context.Random.NextDouble() < 0.5);
        PlayRound(player, cup, c.Club, scored, conceded, through, context.Random);
        if (played is not null) c.PlayedByHand++;
        if (played is not null) wallet.Earn(player, (europe ? EuropePlayed : CupPlayed) + (scored > conceded ? europe ? EuropeWin : CupWin : 0), CupMoney, context);
        var round = cup.Round;
        var won = cup.Winner == c.Club;
        if (won)
        {
            c.Cups++;
            if (PlayedHalf(c)) wallet.Earn(player, europe ? EuropePrize : CupPrize, CupMoney, context);
        }
        if (!through)
            while (cup.Alive.Count > 1) PlayRound(player, cup, null, 0, 0, false, context.Random);
        Played(c, scored, conceded, played);
        c.Fatigue = Math.Min(100, c.Fatigue + 35);
        context.Publish(new FootballCupTie(player, europe, round, scored, conceded, through, won));
        Settle(player, c, promoted: false, context);
    }

    private static void Played(FootballCareer c, int scored, int conceded, FootballMatchFinished? played)
    {
        c.Matches++;
        c.Goals += played?.Goals ?? 0;
        c.Assists += played?.Assists ?? 0;
        c.SeasonGoals += played?.Goals ?? 0;
        c.Unbeaten = scored >= conceded ? c.Unbeaten + 1 : 0;
    }

    private void Settle(PlayerId player, FootballCareer c, bool promoted, SimContext context)
    {
        for (var i = 0; i < c.Sponsors.Count; i++)
        {
            var s = c.Sponsors[i];
            if (s.Accepted && s.Building == 0) s.Building = PremisesFor(player, c, i);
            var met = s.Goal switch { SponsorGoal.Score => c.SeasonGoals >= 1, SponsorGoal.Unbeaten => c.Unbeaten >= 3, _ => promoted };
            if (!s.Accepted || s.Paid || !met) continue;
            s.Paid = true;
            wallet.Earn(player, s.Amount, SponsorMoney, context);
            context.Publish(new FootballSponsorPaid(player, i, s.Amount));
        }
    }

    /// <summary>How far a player of the market can still grow; known to the player only after scouting.</summary>
    public int Ceiling(PlayerId player, SquadPlayer p) => Math.Min(99, Math.Max(p.Rating, p.Rating + (int)(Hash("ceiling" + p.Id, Career(player)!.Seed) % 31) - 4));

    private void Scout(FootballCareer c, ScoutFootballer s, SimContext context)
    {
        var market = Market(s.Player);
        var p = s.Free
            ? market.Where(m => !c.Scouted.Contains(m.Id)).OrderByDescending(m => Ceiling(s.Player, m)).ThenBy(m => m.Id, StringComparer.Ordinal).FirstOrDefault()
            : market.Find(m => m.Id == s.Id);
        if (p is null) { Refuse(s.Player, "unknown", context); return; }
        if (c.Scouted.Contains(p.Id)) { Refuse(s.Player, "scouted", context); return; }
        if (s.Free)
        {
            if (c.TipSeason == c.Season) { Refuse(s.Player, "tip_used", context); return; }
            c.TipSeason = c.Season;
        }
        else if (!wallet.TrySpend(s.Player, ScoutCost, ScoutMoney, context)) { Refuse(s.Player, "no_money", context); return; }
        c.Scouted.Add(p.Id);
        context.Publish(new FootballScouted(s.Player, p.Id, p.Rating, Ceiling(s.Player, p)));
    }

    /// <summary>Finds the premises of a sponsor near the club: player, sort, park, and the ids the others took.</summary>
    public Func<PlayerId, string, (double X, double Y), IReadOnlyList<long>, long>? SponsorPremises { get; set; }

    private long PremisesFor(PlayerId player, FootballCareer c, int slot)
    {
        if (SponsorPremises is not { } find) return 0;
        var park = data.Find(c.Club)?.Park is { } p ? (p.X, p.Y) : (StadiumX, StadiumY);
        return find(player, c.Sponsors[slot].Sort, park, [.. c.Sponsors.Select(o => o.Building).Where(b => b != 0)]);
    }

    /// <summary>
    /// What a shop takes while its owner's next match is at home and it is the premises of a sponsor: at most a
    /// tenth more, and only that shop (game/js/voetbalsponsors.js ownerBonus).
    /// </summary>
    public double SponsorTakings(PlayerId player, long building) =>
        Career(player) is { } c && c.Sponsors.Any(s => s.Accepted && s.Building == building) && AtHome(player, c)
            ? 1 + Math.Min(0.1, 0.04 + c.Unbeaten * 0.02) : 1;

    private void Accept(FootballCareer c, AcceptSponsor s, SimContext context)
    {
        if (s.Slot < 0 || s.Slot >= c.Sponsors.Count || c.Sponsors[s.Slot].Accepted) { Refuse(s.Player, "unknown", context); return; }
        c.Sponsors[s.Slot].Accepted = true;
        c.Sponsors[s.Slot].Building = PremisesFor(s.Player, c, s.Slot);
        context.Publish(new FootballCareerChanged(s.Player));
    }

    private static void SaveExtras(FootballCareer c, JsonObject to)
    {
        static JsonNode? Cup(Knockout? k) => k is null ? null : new JsonObject
        {
            ["round"] = k.Round, ["alive"] = new JsonArray(k.Alive.Select(o => (JsonNode)o!).ToArray()),
        };
        to["extra"] = Array([c.SeasonGoals, c.Unbeaten, c.Cups, c.TipSeason, c.EuropeNext ? 1 : 0]);
        to["cup"] = Cup(c.Cup);
        to["europe"] = Cup(c.Europe);
        to["scouted"] = new JsonArray(c.Scouted.Order(StringComparer.Ordinal).Select(o => (JsonNode)o!).ToArray());
        var sponsors = new JsonArray();
        foreach (var s in c.Sponsors)
            sponsors.Add(new JsonObject
            {
                ["sort"] = s.Sort, ["pand"] = s.Building, ["data"] = Array([s.First, s.Second, (int)s.Goal, (int)s.Amount, s.Accepted ? 1 : 0, s.Paid ? 1 : 0]),
            });
        to["sponsors"] = sponsors;
    }

    // a save from before these extras loads with none of them; the next season brings them
    private static void LoadExtras(FootballCareer c, JsonNode n)
    {
        static Knockout? Cup(JsonNode? node)
        {
            if (node is null) return null;
            var k = new Knockout { Round = node["round"].Int() };
            foreach (var id in node["alive"].Items()) k.Alive.Add(id.Text());
            return k;
        }
        var extra = n["extra"];
        (c.SeasonGoals, c.Unbeaten, c.Cups, c.TipSeason, c.EuropeNext) =
            (extra.At(0).Int(), extra.At(1).Int(), extra.At(2).Int(), extra.At(3).Int(), extra.At(4).Int() == 1);
        c.Cup = Cup(n["cup"]);
        c.Europe = Cup(n["europe"]);
        foreach (var id in n["scouted"].Items()) c.Scouted.Add(id.Text());
        foreach (var s in n["sponsors"].Items())
        {
            var d = s["data"];
            c.Sponsors.Add(new Sponsor
            {
                Sort = s["sort"].Text(), First = d.At(0).Int(), Second = d.At(1).Int(), Goal = (SponsorGoal)d.At(2).Int(),
                Amount = d.At(3).Int(), Accepted = d.At(4).Int() == 1, Paid = d.At(5).Int() == 1,
                Building = Gde.Economy.SaveJson.Long(s["pand"]),
            });
        }
    }
}

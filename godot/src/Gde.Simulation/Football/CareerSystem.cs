using Gde.Saving;
using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Football;

/// <summary>
/// The football career, one per player: training, a double round robin per season with promotion and relegation,
/// offers from better clubs and owning a club with its transfers. Fixtures are played in the "voetbal" activity
/// (option 2) or simulated. Nothing here is a host right.
/// </summary>
public sealed partial class FootballCareerSystem(FootballData data, IWallet wallet) : ISystem, IFootballFixtures
{
    private const int SquadSize = 18, ClubsPerDivision = 8;
    /// <summary>The kick-off spot of the stadium (game/js/voetbal.js), for a club without a park of its own.</summary>
    public const double StadiumX = 1797.3, StadiumY = 1549.5;
    private static readonly TextKey Salary = new("football.money.salary"), Bonus = new("football.money.bonus"),
        ChampionMoney = new("football.money.champion"), ClubMoney = new("football.money.club");

    private readonly SortedDictionary<int, FootballCareer> _careers = [];

    public string Key => "football";
    public FootballData Data => data;

    public FootballCareer? Career(PlayerId player) => _careers.GetValueOrDefault(player.Value);

    // --- squads ---

    private static ulong Hash(string text, ulong seed)
    {
        var h = 14695981039346656037UL ^ seed;
        foreach (var c in text) h = unchecked((h ^ c) * 1099511628211UL);
        return h;
    }

    private SquadPlayer Make(DeterministicRandom random, string id, Role role, int level)
    {
        int Skill(double offset) => (int)Math.Clamp(Math.Round(level + offset + random.Below(19) - 9), 1, 100);
        var (pace, shot, pass, stamina, defend) = role switch
        {
            Role.Aanvaller => (2.0, 6.0, 0.0, -4.0, -6.0),
            Role.Middenvelder => (-2.0, -4.0, 6.0, 2.0, -2.0),
            Role.Verdediger => (0.0, -6.0, 0.0, 0.0, 8.0),
            _ => (-6.0, -6.0, 0.0, 0.0, 14.0),
        };
        return new SquadPlayer(id, data.InventName(random), role, Skill(pace), Skill(shot), Skill(pass), Skill(stamina), Skill(defend));
    }

    private List<SquadPlayer> BaseSquad(string club, ulong seed)
    {
        var random = new DeterministicRandom(Hash(club, seed));
        var level = data.Find(club)!.Strength;
        var squad = new List<SquadPlayer>(SquadSize);
        for (var i = 0; i < SquadSize; i++)
            squad.Add(Make(random, $"{club}:{i + 1}", i < 2 ? Role.Keeper : i < 8 ? Role.Verdediger : i < 14 ? Role.Middenvelder : Role.Aanvaller, level));
        return squad;
    }

    /// <summary>The squad of a club in this career, with the transfers in it. The career player is not listed.</summary>
    public List<SquadPlayer> Squad(PlayerId player, string club)
    {
        var career = Career(player)!;
        var squad = BaseSquad(club, career.Seed);
        if (club != career.Owned)
        {
            if (career.Gone.Count > 0) squad.RemoveAll(p => career.Gone.Contains(p.Id));
            if (career.Imports.TryGetValue(club, out var bought)) squad.AddRange(bought);
            return squad;
        }
        squad.RemoveAll(p => career.Sold.Contains(p.Id));
        squad.AddRange(career.Signed);
        return squad;
    }

    /// <summary>The players without a club this season.</summary>
    public List<SquadPlayer> Market(PlayerId player)
    {
        var career = Career(player)!;
        var random = new DeterministicRandom(Hash("market" + career.Season, career.Seed));
        var list = new List<SquadPlayer>(14);
        for (var i = 0; i < 14; i++)
        {
            var p = Make(random, $"free{career.Season}:{i}", i % 7 == 0 ? Role.Keeper : (Role)(1 + random.Below(3)), 30 + random.Below(46));
            if (!career.Signed.Exists(s => s.Id == p.Id) && !career.Sold.Contains(p.Id) && !career.Imports.Values.Any(l => l.Exists(s => s.Id == p.Id))) list.Add(p);
        }
        return list;
    }

    public SquadPlayer Hero(FootballCareer career)
    {
        int A(int i) => (int)Math.Floor(career.Attributes[i]);
        return new SquadPlayer(career.Character, career.Character == "tessa" ? "Tessa" : "Tammo",
            career.Character == "tessa" ? Role.Aanvaller : Role.Middenvelder, A(0), A(1), A(2), A(3), A(4));
    }

    private int Strength(PlayerId player, string club)
    {
        var career = Career(player)!;
        if (club != career.Owned && !career.Imports.ContainsKey(club)) return data.Find(club)!.Strength;
        var squad = Squad(player, club);
        squad.Sort((a, b) => b.Rating - a.Rating);
        var n = Math.Min(11, squad.Count);
        var sum = 0;
        for (var i = 0; i < n; i++) sum += squad[i].Rating;
        return n == 0 ? 1 : sum / n;
    }

    private MatchSide Side(PlayerId player, string club, int size, SquadPlayer? hero, double form)
    {
        var squad = Squad(player, club);
        squad.Sort((a, b) => b.Rating != a.Rating ? b.Rating - a.Rating : string.CompareOrdinal(a.Id, b.Id));
        var formation = data.Formation(size);
        var factors = new Factors[formation.Count];
        var names = new string[formation.Count];
        var taken = new HashSet<string>();
        for (var i = 0; i < formation.Count; i++)
        {
            var pick = hero is not null && i == formation.Count - 1 ? hero
                : squad.Find(p => p.Role == formation[i].Role && !taken.Contains(p.Id)) ?? squad.Find(p => !taken.Contains(p.Id));
            if (pick is null) { factors[i] = new Factors(); names[i] = ""; continue; }
            taken.Add(pick.Id);
            factors[i] = pick.Factors(pick == hero ? form : 1);
            names[i] = pick.Name;
        }
        return new MatchSide(factors, names, Strength(player, club));
    }

    // --- fixtures ---

    private static List<(string Home, string Away)> Fixtures(FootballCareer career, int round)
    {
        // the circle method, twice
        var ids = career.Table.ConvertAll(r => r.Club);
        ids.Sort(string.CompareOrdinal);
        var n = ids.Count;
        for (var r = 0; r < round % (n - 1); r++)
        {
            var last = ids[n - 1];
            ids.RemoveAt(n - 1);
            ids.Insert(1, last);
        }
        var duels = new List<(string, string)>(n / 2);
        for (var i = 0; i < n / 2; i++)
            duels.Add(round >= n - 1 ? (ids[n - 1 - i], ids[i]) : (ids[i], ids[n - 1 - i]));
        return duels;
    }

    public string? NextOpponent(PlayerId player)
    {
        if (Career(player) is not { } c) return null;
        if (DueTie(c) is { } tie) return tie.Cup.Opponent(c.Club);
        foreach (var (home, away) in Fixtures(c, c.Round))
        {
            if (home == c.Club) return away;
            if (away == c.Club) return home;
        }
        return null;
    }

    public MatchPlan? PlanFor(PlayerId player)
    {
        if (Career(player) is not { InjuredDays: 0 } c || NextOpponent(player) is not { } opponent) return null;
        var form = c.Fatigue >= 75 ? 0.9 : 1;
        return new MatchPlan(c.Club, opponent, Side(player, c.Club, 11, Hero(c), form), Side(player, opponent, 11, null, 1))
        {
            Park = VenueFor(player)?.Park,
        };
    }

    // the fixture list says who is at home; in a knock-out the first of the pair
    private bool AtHome(PlayerId player, FootballCareer c)
    {
        if (DueTie(c) is { } tie) return tie.Cup.Alive.IndexOf(c.Club) % 2 == 0;
        foreach (var (home, away) in Fixtures(c, c.Round))
        {
            if (home == c.Club) return true;
            if (away == c.Club) return false;
        }
        return true;
    }

    public MatchVenue? VenueFor(PlayerId player)
    {
        if (Career(player) is not { } c || NextOpponent(player) is not { } opponent) return null;
        var home = AtHome(player, c) ? c.Club : opponent;
        if (data.Find(home)?.Park is not { } park) return null;
        var travel = home != c.Club && data.Find(c.Club)?.Park is { } own
            && new WorldPos(own.X, own.Y).DistanceTo(new WorldPos(park.X, park.Y)) > MatchVenue.NearTrip;
        return new MatchVenue(home, park, travel);
    }

    /// <summary>The table, best first.</summary>
    public static List<TableRow> Ranking(FootballCareer career)
    {
        var rows = new List<TableRow>(career.Table);
        rows.Sort((a, b) => a.Points != b.Points ? b.Points - a.Points : a.Difference != b.Difference ? b.Difference - a.Difference
            : a.For != b.For ? b.For - a.For : string.CompareOrdinal(a.Club, b.Club));
        return rows;
    }

    private static int Poisson(double mean, DeterministicRandom random)
    {
        double limit = Math.Exp(-mean), p = 1;
        var k = 0;
        do { k++; p *= random.NextDouble(); } while (p > limit && k < 12);
        return k - 1;
    }

    private void NewTable(FootballCareer career)
    {
        var clubs = data.Division(career.Division).ToList();
        if (!clubs.Exists(c => c.Id == career.Club))
        {
            // a promoted club replaces the weakest, a relegated one the strongest
            clubs.Sort((a, b) => a.Strength - b.Strength);
            clubs.RemoveAt(career.Division == "kroon" ? 0 : clubs.Count - 1);
            clubs.Add(data.Find(career.Club)!);
        }
        career.Table.Clear();
        foreach (var c in clubs.Take(ClubsPerDivision)) career.Table.Add(new TableRow { Club = c.Id });
        career.Round = 0;
        NewSeason(career);
    }

    private void Book(PlayerId player, int scored, int conceded, FootballMatchFinished? played, SimContext context)
    {
        var c = Career(player)!;
        if (DueTie(c) is { } tie)
        {
            BookTie(player, c, tie.Cup, tie.Europe, scored, conceded, played, context);
            return;
        }
        var random = context.Random;
        foreach (var (home, away) in Fixtures(c, c.Round))
        {
            var h = c.Table.Find(r => r.Club == home)!;
            var a = c.Table.Find(r => r.Club == away)!;
            int x, y;
            if (home == c.Club) (x, y) = (scored, conceded);
            else if (away == c.Club) (x, y) = (conceded, scored);
            else
            {
                double sh = Strength(player, home), sa = Strength(player, away);
                (x, y) = (Poisson(1.35 * sh / sa, random), Poisson(1.35 * sa / sh, random));
            }
            h.Book(x, y);
            a.Book(y, x);
        }
        // a simulated match skips time and pays nothing; a played one pays the allowance, the bonus only for who was on the pitch
        var (allowance, win, draw) = c.Division switch { "kroon" => (90, 300, 110), "terp" => (60, 250, 85), _ => (25, 160, 55) };
        if (played is not null) wallet.Earn(player, allowance, Salary, context);
        if (played is not null) c.PlayedByHand++;
        if (played is { Minutes: > 0 } && scored >= conceded) wallet.Earn(player, scored > conceded ? win : draw, Bonus, context);
        Played(c, scored, conceded, played);
        if (played is { Minutes: > 0 })
        {
            Grow(c, Attribute.Shot, played.Goals * 1.2 + played.Shots * 0.35);
            Grow(c, Attribute.Pass, played.Assists + played.Passes * 0.06);
            Grow(c, Attribute.Defend, played.Tackles * 0.5);
            Grow(c, Attribute.Stamina, Math.Min(2.5, played.Minutes / 4));
            Grow(c, Attribute.Pace, 1);
        }
        else if (played is null)
            for (var i = 0; i < 5; i++) Grow(c, (Attribute)i, 0.5);
        c.Fatigue = Math.Min(100, c.Fatigue + 35);
        if (played is { Minutes: > 0 } && c.Fatigue >= 80 && random.NextDouble() < 0.1)
        {
            c.InjuredDays = 1 + random.Below(3);
            context.Publish(new FootballInjury(player, c.InjuredDays));
        }
        if (c.Owned is not null)
        {
            var squad = Squad(player, c.Owned);
            c.ClubCash += Strength(player, c.Owned) * 60 + (scored > conceded ? 500 : 0) - squad.Sum(p => p.Price) / 200;
        }
        var rank = Ranking(c).FindIndex(r => r.Club == c.Club) + 1;
        context.Publish(new FootballRoundPlayed(player, c.Round + 1, scored, conceded, rank));
        Settle(player, c, promoted: false, context);
        PayShares(player, c, context);
        if (++c.Round >= 2 * (c.Table.Count - 1)) EndSeason(player, c, rank, context);
        Climb(player, c, context);
    }

    private void EndSeason(PlayerId player, FootballCareer c, int rank, SimContext context)
    {
        var champion = rank == 1;
        context.Publish(new FootballSeasonEnded(player, c.Season, rank, c.Division, champion));
        if (champion)
        {
            c.Titles++;
            if (c.Division != "talent" && PlayedHalf(c)) wallet.Earn(player, c.Division == "kroon" ? 1200 : 500, ChampionMoney, context);
        }
        c.EuropeNext = champion && c.Division == "kroon";
        if (champion && c.Division != "kroon")
        {
            c.Division = c.Division == "talent" ? "terp" : "kroon";
            c.Promotions++;
            if (PlayedHalf(c)) wallet.Earn(player, 200, ChampionMoney, context);
            Settle(player, c, promoted: true, context);
        }
        else if (rank == c.Table.Count && c.Division != "talent") c.Division = c.Division == "kroon" ? "terp" : "talent";
        Promote(player, c, rank);
        Expire(player, c, context);
        AiTransfers(player, c);
        c.Season++;
        c.PlayedByHand = 0;
        var rating = Hero(c).Rating;
        c.Offers.Clear();
        var own = data.Find(c.Club)!.Strength;
        foreach (var club in data.Clubs)
            if (club.Division != "europa" && club.Id != c.Club && club.Strength <= rating + 6 && club.Strength > own && c.Offers.Count < 3)
                c.Offers.Add(club.Id);
        c.Bid |= c.Offers.Count > 0;
        NewTable(c);
    }

    /// <summary>At least half of the league rounds of this season played by the player.</summary>
    private static bool PlayedHalf(FootballCareer c) => c.PlayedByHand * 2 >= 2 * (c.Table.Count - 1);

    // --- growth ---

    private static void Grow(FootballCareer c, Attribute attribute, double experience)
    {
        var i = (int)attribute;
        var main = c.Character == "tessa" ? attribute is Attribute.Shot or Attribute.Pace or Attribute.Pass : attribute is Attribute.Pass or Attribute.Stamina;
        var cap = Math.Clamp(c.Potential + (main ? 5 : -8), 1, 100);
        var have = c.Attributes[i];
        if (have >= cap) return;
        var slow = Math.Max(0.15, 1 - Math.Pow(have / cap, 3));
        c.Attributes[i] = Math.Min(cap, have + experience * 0.9 * slow * 0.2);
    }

    // --- commands ---

    private void Refuse(PlayerId player, string reason, SimContext context) =>
        context.Publish(new FootballRefused(player, new TextKey("football.refused." + reason)));

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case BeginFootballCareer begin: Begin(begin, context); break;
            case SimulateFixture s when Need(s.Player, context) is { } c:
            {
                if (NextOpponent(s.Player) is not { } opponent) break;
                double mine = Strength(s.Player, c.Club), theirs = Strength(s.Player, opponent);
                Book(s.Player, Poisson(1.35 * mine / theirs, context.Random), Poisson(1.35 * theirs / mine, context.Random), null, context);
                break;
            }
            case SimulateSeason s when Need(s.Player, context) is { } c:
            {
                // every match left of this season at once (voetbalseizoensim.js); the last one closes the season
                var season = c.Season;
                for (var i = 0; i < 80 && c.Season == season && NextOpponent(s.Player) is { } next; i++)
                {
                    double own = Strength(s.Player, c.Club), other = Strength(s.Player, next);
                    Book(s.Player, Poisson(1.35 * own / other, context.Random), Poisson(1.35 * other / own, context.Random), null, context);
                }
                break;
            }
            case TrainFootball t when Need(t.Player, context) is { } c: Train(c, t.Player, t.Attribute, t.Score, context); break;
            case AcceptClubOffer o when Need(o.Player, context) is { } c:
                if (!c.Offers.Contains(o.Club)) Refuse(o.Player, "no_offer", context);
                else
                {
                    c.Club = o.Club;
                    c.Division = data.Find(o.Club)!.Division;
                    c.Offers.Clear();
                    c.Moved = true;
                    NewTable(c);
                    Climb(o.Player, c, context);
                    context.Publish(new FootballCareerChanged(o.Player));
                }
                break;
            case DeclineClubOffer d when Need(d.Player, context) is { } c:
                if (c.Offers.Remove(d.Club)) context.Publish(new FootballCareerChanged(d.Player));
                break;
            case BuyFootballClub b when Need(b.Player, context) is { } c:
            {
                var club = data.Find(c.Club)!;
                if (c.Owned is not null) Refuse(b.Player, "exists", context);
                else if (!wallet.TrySpend(b.Player, club.Budget, ClubMoney, context)) Refuse(b.Player, "no_money", context);
                else
                {
                    c.Owned = club.Id;
                    c.ClubCash = club.Budget / 2;
                    Climb(b.Player, c, context);
                    context.Publish(new FootballCareerChanged(b.Player));
                }
                break;
            }
            case SignFootballer s when Need(s.Player, context) is { } c: Sign(c, s, context); break;
            case SellFootballer s when Need(s.Player, context) is { } c: Sell(c, s, context); break;
            case PlaySportsDay s when Need(s.Player, context) is { } c: Sports(c, s, context); break;
            case RenewFootballer r when Need(r.Player, context) is { } c: Renew(c, r, context); break;
            case OfferClubTrade t when Need(t.Player, context) is { } c: Offer(c, t, context); break;
            case AnswerClubTrade a when Need(a.Player, context) is { } c: Answer(c, a, context); break;
            case AcceptSponsor s when Need(s.Player, context) is { } c: Accept(c, s, context); break;
            case ScoutFootballer s when Need(s.Player, context) is { } c: Scout(c, s, context); break;
            case BuyClubShare s when Need(s.Player, context) is { } c: BuyShare(c, s, context); break;
            case SellClubShare s when Need(s.Player, context) is { } c: SellShare(c, s, context); break;
            case BuildClubStand s when Need(s.Player, context) is { } c: BuildStand(c, s, context); break;
            case SetFootballOffside s when Need(s.Player, context) is { } c:
                c.Offside = s.On;
                context.Publish(new FootballCareerChanged(s.Player));
                break;
            case QuitFootballCareer q:
                if (_careers.Remove(q.Player.Value)) context.Publish(new FootballCareerChanged(q.Player));
                break;
        }
    }

    private void Train(FootballCareer c, PlayerId player, int attribute, double result, SimContext context)
    {
        if (c.TrainedToday) Refuse(player, "trained", context);
        else if (c.InjuredDays > 0) Refuse(player, "injured", context);
        else if (attribute is < 0 or > 4) Refuse(player, "unknown", context);
        else
        {
            var score = double.IsFinite(result) ? Math.Clamp(result, 0.5, 1.5) : 0.8;
            Grow(c, (Attribute)attribute, 5 * score);
            c.TrainedToday = c.Trained = true;
            c.Fatigue = Math.Min(100, c.Fatigue + 15);
            context.Publish(new FootballCareerChanged(player));
        }
    }

    // the transfers have their own methods: their lambdas would make Handle allocate for every command of the game
    private void Sign(FootballCareer c, SignFootballer s, SimContext context)
    {
        if (c.Owned is null) { Refuse(s.Player, "not_owner", context); return; }
        if (Market(s.Player).Find(p => p.Id == s.Id) is not { } signing) Refuse(s.Player, "unknown", context);
        else if (signing.Price > c.ClubCash) Refuse(s.Player, "no_money", context);
        else
        {
            c.ClubCash -= signing.Price;
            c.Signed.Add(signing);
            c.Contracts[signing.Id] = 2;
            context.Publish(new FootballCareerChanged(s.Player));
        }
    }

    private void Sell(FootballCareer c, SellFootballer s, SimContext context)
    {
        if (c.Owned is null) { Refuse(s.Player, "not_owner", context); return; }
        var squad = Squad(s.Player, c.Owned);
        if (squad.Find(p => p.Id == s.Id) is not { } sold) Refuse(s.Player, "unknown", context);
        else if (squad.Count <= 13) Refuse(s.Player, "squad", context);
        else
        {
            // 80 percent, less a tenth of tax: buying and selling always costs
            c.ClubCash += sold.Price * 72 / 100;
            c.Signed.RemoveAll(p => p.Id == sold.Id);
            c.Contracts.Remove(sold.Id);
            c.Sold.Add(sold.Id);
            context.Publish(new FootballCareerChanged(s.Player));
        }
    }

    private FootballCareer? Need(PlayerId player, SimContext context)
    {
        if (Career(player) is { } c) return c;
        Refuse(player, "no_career", context);
        return null;
    }

    /// <summary>The story gate.</summary>
    public Func<PlayerId, TextKey?>? Locked { get; set; }

    private void Begin(BeginFootballCareer begin, SimContext context)
    {
        if (Locked?.Invoke(begin.Player) is { } later) { context.Publish(new FootballRefused(begin.Player, later)); return; }
        if (Career(begin.Player) is not null) { Refuse(begin.Player, "exists", context); return; }
        if (begin.Character is not ("tessa" or "tammo") || data.Find(begin.Club) is not { Division: "talent" or "terp" } club) { Refuse(begin.Player, "unknown", context); return; }
        var tessa = begin.Character == "tessa";
        var c = new FootballCareer { Character = begin.Character, Club = club.Id, Division = club.Division, Seed = context.Random.Next(), Potential = tessa ? 90 : 72 };
        ReadOnlySpan<double> start = tessa ? [46, 49, 46, 38, 28] : [34, 30, 38, 36, 36];
        start.CopyTo(c.Attributes);
        _careers[begin.Player.Value] = c;
        NewTable(c);
        c.RankSeen = 1;
        NextBeat(begin.Player, c, context);
        context.Publish(new FootballCareerChanged(begin.Player));
        var venue = VenueFor(begin.Player);
        var (x, y) = venue is null ? (StadiumX, StadiumY) : (venue.Park.X, venue.Park.Y);
        context.Publish(new FootballCareerStarted(begin.Player, club.Id, NextOpponent(begin.Player) ?? "", venue?.Park.Place ?? "", x, y));
    }

    /// <summary>
    /// A career of the old game (voetbalcarriere.js): who plays, the skills and what was won. The season starts again
    /// with a new table; a club this game does not know becomes the first club of the lowest division.
    /// </summary>
    public void Import(PlayerId player, JsonObject old, ulong seed)
    {
        if (Career(player) is not null || old["started"] is not JsonValue on || !on.TryGetValue(out bool started) || !started) return;
        static int Count(JsonNode? node, int max = 100000) =>
            node is JsonValue v && v.TryGetValue(out double x) && double.IsFinite(x) ? (int)Math.Clamp(x, 0, max) : 0;
        static string Word(JsonNode? node) => node is JsonValue v && v.TryGetValue(out string? s) ? s : "";
        var tessa = Word(old["char"]) == "anita";
        var club = data.Find(Word(old["club"])) ?? data.Division("talent")[0];
        var me = old["me"] as JsonObject;
        var career = new FootballCareer
        {
            Character = tessa ? "tessa" : "tammo", Club = club.Id, Division = club.Division, Seed = seed,
            Potential = me?["pot"] is null ? (tessa ? 90 : 72) : Count(me["pot"], 99),
        };
        ReadOnlySpan<double> start = tessa ? [46, 49, 46, 38, 28] : [34, 30, 38, 36, 36];
        start.CopyTo(career.Attributes);
        string[] skills = ["pace", "shot", "pass", "stamina", "defend"];
        for (var i = 0; i < skills.Length; i++)
            if (Count((me?["attrs"] as JsonObject)?[skills[i]], 100) is > 0 and var skill) career.Attributes[i] = skill;
        var stats = old["stats"] as JsonObject;
        career.Season = Math.Max(1, Count(old["seasonNr"], 999));
        (career.Matches, career.Goals) = (Count(stats?["matches"]), Count(stats?["goals"]));
        (career.Assists, career.Titles) = (Count(stats?["assists"]), Count(stats?["titles"]));
        career.Fatigue = Count(old["fatigue"], 100);
        _careers[player.Value] = career;
        NewTable(career);
    }

    public void Tick(SimContext context)
    {
        // one training per day of play: a night's sleep rests the legs but gives no extra training
        if (context.Tick % Gde.Economy.EconomyMath.DayTicks != 0) return;
        foreach (var career in _careers.Values) career.TrainedToday = false;
    }

    public void On(IEvent happened, SimContext context)
    {
        switch (happened)
        {
            case FootballMatchFinished { Career: true } m when Career(m.Player) is { } c && m.HomeClub == c.Club && m.AwayClub == NextOpponent(m.Player):
                Book(m.Player, m.For, m.Against, m, context);
                break;
            case DrillFinished d when Career(d.Player) is { } c:
                Train(c, d.Player, (int)d.Attribute, d.Score, context);
                break;
            case NightPassed:
                foreach (var (id, career) in _careers)
                {
                    NextBeat(new PlayerId(id), career, context);
                    career.Fatigue = Math.Max(0, career.Fatigue - 35);
                    career.InjuredDays = Math.Max(0, career.InjuredDays - 1);
                }
                break;
        }
    }

    // --- saving ---

    private static JsonArray Array(IEnumerable<int> values) => new(values.Select(v => (JsonNode)v).ToArray());

    public JsonNode Save()
    {
        var all = new JsonArray();
        foreach (var (player, c) in _careers)
        {
            var table = new JsonArray();
            foreach (var r in c.Table) table.Add(new JsonObject { ["club"] = r.Club, ["row"] = Array([r.Played, r.Won, r.Drawn, r.Lost, r.For, r.Against]) });
            var signed = new JsonArray();
            foreach (var p in c.Signed)
                signed.Add(new JsonObject { ["id"] = p.Id, ["name"] = p.Name, ["role"] = (int)p.Role, ["skills"] = Array([p.Pace, p.Shot, p.Pass, p.Stamina, p.Defend]) });
            var entry = new JsonObject
            {
                ["player"] = player, ["character"] = c.Character, ["club"] = c.Club, ["division"] = c.Division, ["seed"] = c.Seed,
                ["counts"] = Array([c.Season, c.Round, c.Matches, c.Goals, c.Assists, c.Titles, c.Fatigue, c.InjuredDays, c.Potential]),
                ["trained"] = c.TrainedToday, ["attributes"] = new JsonArray(c.Attributes.Select(v => (JsonNode)v).ToArray()),
                ["table"] = table, ["offers"] = new JsonArray(c.Offers.Select(o => (JsonNode)o!).ToArray()),
                ["owned"] = c.Owned, ["cash"] = c.ClubCash, ["signed"] = signed,
                ["sold"] = new JsonArray(c.Sold.Order(StringComparer.Ordinal).Select(o => (JsonNode)o!).ToArray()),
            };
            SaveExtras(c, entry);
            SaveRank(c, entry);
            SaveShares(c, entry);
            if (c.Offside) entry["offside"] = true;
            entry["byHand"] = c.PlayedByHand;
            all.Add((JsonNode)entry);
        }
        return new JsonObject { ["careers"] = all };
    }

    public void Load(JsonNode node)
    {
        Reset();
        foreach (var n in node["careers"].Items())
        {
            var c = new FootballCareer
            {
                Character = n["character"].Text(), Club = n["club"].Text(),
                Division = n["division"].Text(), Seed = n["seed"].ULong(),
            };
            static int[] Ints(JsonNode? a, int length) => [.. Enumerable.Range(0, length).Select(i => a.At(i).Int())];
            var counts = Ints(n["counts"], 9);
            (c.Season, c.Round, c.Matches, c.Goals, c.Assists, c.Titles, c.Fatigue, c.InjuredDays, c.Potential) =
                (counts[0], counts[1], counts[2], counts[3], counts[4], counts[5], counts[6], counts[7], counts[8]);
            c.TrainedToday = n["trained"].Flag();
            // an older save: the rounds so far count as played, nothing already earned is taken away
            c.PlayedByHand = n["byHand"] is null ? c.Round : n["byHand"].Int();
            for (var i = 0; i < 5; i++) c.Attributes[i] = n["attributes"].At(i).Num(c.Attributes[i]);
            foreach (var r in n["table"].Items())
            {
                var row = Ints(r["row"], 6);
                c.Table.Add(new TableRow { Club = r["club"].Text(), Played = row[0], Won = row[1], Drawn = row[2], Lost = row[3], For = row[4], Against = row[5] });
            }
            foreach (var o in n["offers"].Items()) c.Offers.Add(o.Text());
            c.Owned = n["owned"]?.GetValue<string>();
            c.ClubCash = n["cash"].Long();
            foreach (var p in n["signed"].Items())
            {
                var s = Ints(p["skills"], 5);
                c.Signed.Add(new SquadPlayer(p["id"].Text(), p["name"].Text(), (Role)p["role"].Int(), s[0], s[1], s[2], s[3], s[4]));
            }
            foreach (var s in n["sold"].Items()) c.Sold.Add(s.Text());
            LoadExtras(c, n);
            LoadRank(c, n);
            LoadShares(c, n);
            c.Offside = n["offside"]?.GetValue<bool>() == true;
            _careers[n["player"].Int()] = c;
        }
    }

    public void Reset() => _careers.Clear();
}

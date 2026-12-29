using Gde.Core;
using Gde.Football;
using Gde.Game.Business;

namespace Gde.Game.Progress;

/// <summary>The football career: start, next fixture and training, the table, and the squad of an own club.</summary>
public sealed class CareerPages(FootballCareerSystem football, Func<TextKey, string> texts) : Pages(texts)
{
    public override string Icon => "soccer-ball";
    public override string Title => T("football.ui.title");

    public override IReadOnlyList<string> Tabs => [T("football.ui.tab.career"), T("football.ui.tab.table"), T("football.ui.tab.squad"), T("football.ui.tab.club"), T("football.ui.shares")];

    private string Club(string id) => T("football.club." + id);

    public override Sheet Build(int tab)
    {
        var sheet = new Sheet();
        if (football.Career(Me) is not { } career)
        {
            sheet.Line(T("football.ui.intro"));
            foreach (var club in football.Data.Division("talent"))
                sheet.Line(Club(club.Id), [.. new[] { ("tessa", "Tessa"), ("tammo", "Tammo") }.Select(c =>
                    new Choice(string.Format(T("football.ui.begin"), Club(club.Id), c.Item2), new BeginFootballCareer(Me, c.Item1, club.Id)))]);
            return sheet;
        }
        switch (tab)
        {
            case 0: Overview(sheet, career); break;
            case 1: Table(sheet, career); break;
            case 2: Squad(sheet, career); break;
            case 4: Shares(sheet, career); break;
            default: ClubCard(sheet, career); break;
        }
        return sheet;
    }

    // the card of your club (clubui.js): what you wear at this level, where you play and whose it is
    private void ClubCard(Sheet sheet, FootballCareer career)
    {
        if (football.Data.Find(career.Owned ?? career.Club) is not { } club) return;
        sheet.Heading(Club(club.Id));
        sheet.Line(F("football.ui.kit", T("football.kit.level." + club.Division), Colour(club.Shirt), Colour(club.Shorts), Colour(club.Keeper)));
        if (club.Park is { } park) sheet.Line(F("football.ui.stadium", park.Place));
        sheet.Line(T(career.Owned is null ? "football.ui.club.playing" : "football.ui.club.owned"));
    }

    // the nearest everyday word for a colour of the club
    private string Colour(int rgb)
    {
        var best = Palette.MinBy(c => Square((c.Rgb >> 16) - (rgb >> 16)) + Square(((c.Rgb >> 8) & 255) - ((rgb >> 8) & 255)) + Square((c.Rgb & 255) - (rgb & 255)));
        return T("football.colour." + best.Name);
        static int Square(int v) => v * v;
    }

    private static readonly (string Name, int Rgb)[] Palette =
    [
        ("white", 0xf0f0f0), ("black", 0x202020), ("red", 0xc13a2e), ("orange", 0xe0701e), ("yellow", 0xe0c030),
        ("green", 0x2e8e4b), ("blue", 0x2f5fb5), ("sky", 0x60b0e0), ("purple", 0x6a4a8a), ("grey", 0x808080),
    ];

    private void Overview(Sheet sheet, FootballCareer career)
    {
        var hero = football.Hero(career);
        sheet.Heading(F("football.ui.status", Club(career.Club), T("football.division." + career.Division), career.Season, career.Round + 1));
        sheet.Line(F("football.ui.hero", hero.Name, hero.Rating, career.Fatigue));
        if (career.InjuredDays > 0) sheet.Line(F("football.ui.injured", career.InjuredDays));
        if (football.NextOpponent(Me) is { } opponent)
        {
            sheet.Line(F("football.ui.next", Club(opponent)), new Choice(T("football.ui.simulate"), new SimulateFixture(Me)),
                new Choice(T("football.ui.simulate_season"), new SimulateSeason(Me)));
            sheet.Line(T("football.ui.play"));
        }
        Sponsors(sheet, career);
        if (career.Cups > 0) sheet.Line(F("football.ui.cups", career.Cups));
        if (football.DueTie(career) is { } tie) sheet.Line(T(tie.Europe ? "football.ui.tie_europe" : "football.ui.tie_cup"));
        if (career.SportsSeason != career.Season)
            sheet.Line(T("football.ui.sportsday"), new Choice(T("football.ui.sportsday.go"), new PlaySportsDay(Me, []), career.InjuredDays == 0));
        sheet.Line(F("football.ui.rank", T("football.rank.name." + FootballCareerSystem.Rank(career))));
        if (career.Incoming is { } bid)
            sheet.Line(F("football.ui.trade_offered", bid.Name, bid.Price),
                new Choice(T("football.ui.accept"), new AnswerClubTrade(Me, true, bid.From, bid.Id, bid.Price), bid.Price <= career.ClubCash),
                new Choice(T("football.ui.trade_decline"), new AnswerClubTrade(Me, false, bid.From, bid.Id, bid.Price)));
        sheet.Heading(T("football.ui.train"));
        for (var i = 0; i < 5; i++)
            sheet.Line(F("football.ui.value", T("football.ui.attribute." + i), career.Attributes[i]),
                new Choice(T("football.ui.attribute." + i), new TrainFootball(Me, i), !career.TrainedToday && career.InjuredDays == 0));
        // a bid from a higher class is a talk with two fair answers (game/js/voetbalbod.js)
        if (career.Offers.Count > 0 && career.Division is "talent" or "terp")
        {
            for (var i = 0; i < 3; i++) sheet.Line(T($"football.bod.{career.Division}.{i}"));
            if (career.Captain) sheet.Line(T("football.bod.captain"));
        }
        foreach (var offer in career.Offers)
            sheet.Line(F("football.ui.offer", Club(offer)), new Choice(T("football.bod.go"), new AcceptClubOffer(Me, offer)),
                new Choice(T(career.Captain ? "football.bod.stay_captain" : "football.bod.stay"), new DeclineClubOffer(Me, offer)));
        sheet.Line("", new Choice(T("football.ui.quit"), new QuitFootballCareer(Me)));
    }

    private void Sponsors(Sheet sheet, FootballCareer career)
    {
        sheet.Heading(T("football.ui.sponsors"));
        for (var i = 0; i < career.Sponsors.Count; i++)
        {
            var s = career.Sponsors[i];
            var name = $"{T($"football.sponsor.{s.Sort}.a{s.First}")} {T($"football.sponsor.{s.Sort}.b{s.Second}")}";
            var line = F("football.ui.sponsor", name, s.Amount, T("football.ui.goal." + s.Goal.ToString().ToLowerInvariant()));
            if (s.Paid) sheet.Line(F("football.ui.sponsor_paid", line));
            else if (s.Accepted) sheet.Line(F("football.ui.sponsor_signed", line));
            else sheet.Line(line, new Choice(T("football.ui.sign"), new AcceptSponsor(Me, i)));
        }
    }

    private void Shares(Sheet sheet, FootballCareer career)
    {
        sheet.Line("", new Choice(T(career.Offside ? "football.ui.offside_off" : "football.ui.offside_on"), new SetFootballOffside(Me, !career.Offside)));
        if (!football.SharesOpen(career)) return;
        sheet.Heading(T("football.ui.shares"));
        foreach (var (club, share) in career.Shares)
        {
            List<Choice> choices = [new(T("football.ui.sell_share"), new SellClubShare(Me, club))];
            if (share.Percent >= FootballCareerSystem.StandMinPercent)
                for (var i = 0; i < FootballCareerSystem.Stands.Length; i++)
                    if ((share.Built & 1 << i) == 0)
                        choices.Add(new Choice(F($"football.ui.stand{i}", FootballCareerSystem.Stands[i].Price), new BuildClubStand(Me, club, i)));
            sheet.Line(F("football.ui.share_line", Club(club), share.Percent), [.. choices]);
        }
        foreach (var row in FootballCareerSystem.Ranking(career))
        {
            var have = career.Shares.GetValueOrDefault(row.Club)?.Percent ?? 0;
            var steps = FootballCareerSystem.ShareSteps.Where(s => have + s <= 100).Select(s =>
                new Choice(F("football.ui.buy_share", s, football.SharePrice(career, row.Club, s)), new BuyClubShare(Me, row.Club, s))).ToArray();
            if (steps.Length > 0) sheet.Line(Club(row.Club), steps);
        }
    }

    private void Table(Sheet sheet, FootballCareer career)
    {
        var rank = 0;
        foreach (var row in FootballCareerSystem.Ranking(career))
            sheet.Line(F("football.ui.row", ++rank, Club(row.Club), row.Played, row.Points, row.Difference));
    }

    private void Squad(Sheet sheet, FootballCareer career)
    {
        if (career.Owned is not { } owned)
        {
            sheet.Line("", new Choice(F("football.ui.buy", football.Data.Find(career.Club)!.Budget), new BuyFootballClub(Me)));
            foreach (var p in football.Squad(Me, career.Club)) sheet.Line(Player(p));
            return;
        }
        sheet.Heading(F("football.ui.cash", career.ClubCash));
        var others = football.Owners(Me).ToList();
        foreach (var p in football.Squad(Me, owned))
        {
            List<Choice> choices = [new(T("football.ui.sell"), new SellFootballer(Me, p.Id))];
            var line = Player(p);
            if (career.Contracts.TryGetValue(p.Id, out var seasons))
            {
                line = F("football.ui.contract_left", line, seasons);
                choices.Add(new Choice(F("football.ui.renew", FootballCareerSystem.SalaryOf(p)), new RenewFootballer(Me, p.Id),
                    seasons < FootballCareerSystem.ContractMax && FootballCareerSystem.SalaryOf(p) <= career.ClubCash));
            }
            foreach (var (other, club) in others)
                choices.Add(new Choice(F("football.ui.offer_to", Club(club), p.Price), new OfferClubTrade(Me, other, p.Id, p.Price)));
            sheet.Line(line, [.. choices]);
        }
        sheet.Line("", new Choice(T("football.ui.tip"), new ScoutFootballer(Me, "", Free: true), career.TipSeason != career.Season));
        foreach (var p in football.Market(Me))
        {
            var known = career.Scouted.Contains(p.Id);
            sheet.Line(known ? F("football.ui.scouted", Player(p), football.Ceiling(Me, p)) : Player(p),
                new Choice(T("football.ui.sign"), new SignFootballer(Me, p.Id), p.Price <= career.ClubCash));
            if (!known) sheet.Line("", new Choice(string.Format(T("football.ui.scout"), FootballCareerSystem.ScoutCost), new ScoutFootballer(Me, p.Id)));
        }
    }

    private string Player(SquadPlayer p) => F("football.ui.player", p.Name, T("football.role." + p.Role.ToString().ToLowerInvariant()), p.Rating, p.Price);
}

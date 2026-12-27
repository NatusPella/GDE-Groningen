using Gde.Core;
using Gde.Football;
using Gde.Game.Business;

namespace Gde.Game.Progress;

/// <summary>The football career: start, next fixture and training, the table, and the squad of an own club.</summary>
public sealed class CareerPages(FootballCareerSystem football, Func<TextKey, string> texts) : Pages(texts)
{
    public override string Icon => "soccer-ball";
    public override string Title => T("football.ui.title");

    public override IReadOnlyList<string> Tabs => [T("football.ui.tab.career"), T("football.ui.tab.table"), T("football.ui.tab.squad")];

    private string Club(string id) => T("football.club." + id);

    public override Sheet Build(int tab)
    {
        var sheet = new Sheet();
        if (football.Career(Me) is not { } career)
        {
            sheet.Line(T("football.ui.intro"));
            foreach (var club in football.Data.Division("terp"))
                sheet.Line(Club(club.Id), [.. new[] { ("tessa", "Tessa"), ("tammo", "Tammo") }.Select(c =>
                    new Choice(string.Format(T("football.ui.begin"), Club(club.Id), c.Item2), new BeginFootballCareer(Me, c.Item1, club.Id)))]);
            return sheet;
        }
        switch (tab)
        {
            case 0: Overview(sheet, career); break;
            case 1: Table(sheet, career); break;
            default: Squad(sheet, career); break;
        }
        return sheet;
    }

    private void Overview(Sheet sheet, FootballCareer career)
    {
        var hero = football.Hero(career);
        sheet.Heading(F("football.ui.status", Club(career.Club), T("football.division." + career.Division), career.Season, career.Round + 1));
        sheet.Line(F("football.ui.hero", hero.Name, hero.Rating, career.Fatigue));
        if (career.InjuredDays > 0) sheet.Line(F("football.ui.injured", career.InjuredDays));
        if (football.NextOpponent(Me) is { } opponent)
        {
            sheet.Line(F("football.ui.next", Club(opponent)), new Choice(T("football.ui.simulate"), new SimulateFixture(Me)));
            sheet.Line(T("football.ui.play"));
        }
        sheet.Heading(T("football.ui.train"));
        for (var i = 0; i < 5; i++)
            sheet.Line(F("football.ui.value", T("football.ui.attribute." + i), career.Attributes[i]),
                new Choice(T("football.ui.attribute." + i), new TrainFootball(Me, i), !career.TrainedToday && career.InjuredDays == 0));
        foreach (var offer in career.Offers)
            sheet.Line(F("football.ui.offer", Club(offer)), new Choice(T("football.ui.accept"), new AcceptClubOffer(Me, offer)));
        sheet.Line("", new Choice(T("football.ui.quit"), new QuitFootballCareer(Me)));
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
        foreach (var p in football.Squad(Me, owned)) sheet.Line(Player(p), new Choice(T("football.ui.sell"), new SellFootballer(Me, p.Id)));
        foreach (var p in football.Market(Me))
            sheet.Line(Player(p), new Choice(T("football.ui.sign"), new SignFootballer(Me, p.Id), p.Price <= career.ClubCash));
    }

    private string Player(SquadPlayer p) => F("football.ui.player", p.Name, T("football.role." + p.Role.ToString().ToLowerInvariant()), p.Rating, p.Price);
}

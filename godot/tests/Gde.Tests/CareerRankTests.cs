using Gde.Core;
using Gde.Football;

namespace Gde.Tests;

public static class CareerRankTests
{
    private static readonly PlayerId One = ActivityBed.One, Two = ActivityBed.Two;

    private static (ActivityBed Bed, FootballCareerSystem Football) New(params PlayerId[] players)
    {
        var bed = new ActivityBed(players.Length);
        var football = new FootballCareerSystem(FootballTests.Data(), bed.Money);
        bed.Sim.Add(football);
        foreach (var p in players) bed.Send(new BeginFootballCareer(p, "tessa", "lc9000001"));
        return (bed, football);
    }

    [Test]
    public static void ACareerStartsInTheTalentClassWithTheInvitation()
    {
        var (bed, football) = New(One);
        Check.Equal("talent", football.Career(One)!.Division);
        Check.Equal(1, bed.Events.OfType<FootballBeat>().Single().Beat);
        bed.Send(new TrainFootball(One, 0));
        bed.Send(new SimulateFixture(One));
        bed.Sim.Publish(new Gde.Core.NightPassed(2));
        bed.Step(2);
        Check.That(bed.Events.OfType<FootballRankUp>().Any(r => r.Rank == 2 && r.Lines.Length == 3), "debut moment");
    }

    [Test]
    public static void TheSportsDayPaysOncePerSeason()
    {
        var (bed, football) = New(One);
        var before = bed.Money.Balance(One);
        bed.Send(new PlaySportsDay(One, [1, 1, 1, 1]));
        bed.Send(new PlaySportsDay(One, [1, 1, 1, 1]));
        var day = bed.Events.OfType<FootballSportsDay>().Single();
        Check.Equal(before + day.Amount, bed.Money.Balance(One));
        Check.Equal(4, FootballCareerSystem.SportsEvents(football.Career(One)!.Season).Distinct().Count());
    }

    [Test]
    public static void PlayersTradeBetweenTheirClubsAndContractsSurviveALoad()
    {
        var (bed, football) = New(One, Two);
        bed.Money.Give(One, 1_000_000);
        bed.Money.Give(Two, 1_000_000);
        bed.Send(new BuyFootballClub(One));
        bed.Send(new BuyFootballClub(Two));
        var seller = football.Career(One)!;
        var buyer = football.Career(Two)!;
        var player = football.Squad(One, seller.Owned!)[0];
        var (sellerCash, buyerCash) = (seller.ClubCash, buyer.ClubCash);
        bed.Send(new OfferClubTrade(One, Two, player.Id, 100));
        // the offer changes just before the yes: that yes buys nothing
        bed.Send(new OfferClubTrade(One, Two, player.Id, 500));
        bed.Send(new AnswerClubTrade(Two, true, One.Value, player.Id, 100));
        Check.Equal(buyerCash, buyer.ClubCash);
        bed.Send(new OfferClubTrade(One, Two, player.Id, 100));
        bed.Send(new AnswerClubTrade(Two, true, One.Value, player.Id, 100));
        Check.Equal(sellerCash + 90, seller.ClubCash);
        Check.Equal(buyerCash - 100, buyer.ClubCash);
        Check.That(!football.Squad(One, seller.Owned!).Any(p => p.Id == player.Id), "gone");
        var copy = new FootballCareerSystem(FootballTests.Data(), bed.Money);
        copy.Load(System.Text.Json.Nodes.JsonNode.Parse(football.Save().ToJsonString())!);
        Check.Equal(2, copy.Career(Two)!.Contracts.Values.Single());
    }

    [Test]
    public static void AnOpenOfferSurvivesALoadAndTheCareerPagesShowIt()
    {
        var (bed, football) = New(One, Two);
        bed.Money.Give(One, 1_000_000);
        bed.Money.Give(Two, 1_000_000);
        bed.Send(new BuyFootballClub(One));
        bed.Send(new BuyFootballClub(Two));
        var player = football.Squad(One, football.Career(One)!.Owned!)[0];
        bed.Send(new OfferClubTrade(One, Two, player.Id, 100));
        var copy = new FootballCareerSystem(FootballTests.Data(), bed.Money);
        copy.Load(System.Text.Json.Nodes.JsonNode.Parse(football.Save().ToJsonString())!);
        Check.Equal(player.Name, copy.Career(Two)!.Incoming!.Name);
        var pages = new Gde.Linked.Progress.CareerPages(copy, k => k.Id) { Me = Two };
        Check.That(Commands(pages.Build(0)).Any(c => c is AnswerClubTrade { Accept: true }), "no answer button");
        Check.That(Commands(pages.Build(2)).Any(c => c is OfferClubTrade t && t.To == One), "no offer button");
    }

    private static IEnumerable<ICommand?> Commands(Gde.Linked.Business.Sheet sheet) => sheet.Rows.SelectMany(r => r.Choices).Select(c => c.Command);

    [Test]
    public static void OtherClubsBuyInTheBreak()
    {
        var (bed, football) = New(One);
        var c = football.Career(One)!;
        for (var i = 0; i < 80 && c.Season < 2; i++) bed.Send(new SimulateFixture(One));
        Check.That(c.Imports.Count > 0, "transfers");
        foreach (var (club, _) in c.Imports) Check.That(football.Squad(One, club).Count <= 19, "squads do not grow");
    }
}

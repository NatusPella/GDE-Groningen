using Gde.Football;
using Gde.Linked.Activities;

namespace Gde.Tests;

public static class MatchSheetTests
{
    private static Match New(int size = 11) => new(size == 5 ? Pitch.Small : Pitch.Big, FootballTests.Data().Formation(size),
        Side("T"), Side("U"), 3);

    private static MatchSide Side(string letter) => new([], [.. Enumerable.Range(0, 11).Select(i => letter + i)], 60);

    [Test]
    public static void AnInjuredPlayerIsReplacedAtTheNextDeadBallWhileTheBenchLasts()
    {
        var match = New();
        match.Injure(5);
        Check.That(match.Players[5].Injured, "not injured");
        match.Foul(14, 3);
        Check.That(!match.Players[5].Injured, "still on the pitch");
        Check.That(match.Players[5].Name != "T5", "same name");
        Check.Equal("T5", match.News.First(n => n.Call == MatchCall.Substitution && n.Player == 5).Off);
        Check.That(!match.Substitute(0), "a keeper has no substitute");
        for (var i = 1; i < 11; i++) match.Substitute(i);
        Check.Equal(match.BenchSize, match.Substitutions[0]);
    }

    [Test]
    public static void TiredPlayersRestAtHalfTime()
    {
        var match = New(5);
        for (var i = 0; i < 30 * 400 && match.Phase != MatchPhase.HalfTime; i++) match.Tick(Gde.Core.Simulation.TickSeconds);
        match.News.Clear();
        var again = New(5);
        for (var i = 0; i < 30 * 400 && again.Phase != MatchPhase.HalfTime; i++)
        {
            again.News.Clear();
            foreach (var p in again.Players) p.Stamina = Math.Min(p.Stamina, 0.5);
            again.Tick(Gde.Core.Simulation.TickSeconds);
        }
        Check.That(again.Substitutions[0] >= 1 && again.Substitutions[1] >= 1, "no rest for the tired");
    }

    [Test]
    public static void TheManOfTheMatchIsTheOneWhoDidMost()
    {
        var match = New();
        match.Players[13].Goals = 2;
        match.Players[4].Assists = 1;
        Check.Equal(13, match.ManOfTheMatch());
    }

    [Test]
    public static void PanelsBecomeRows()
    {
        var match = New(5);
        match.Players[9].Goals = 1;
        match.Score[1] = 1;
        var rows = new List<CardRow>();
        string Text(string key) => key;
        string Format(string key, object[] args) => key + " " + string.Join('/', args);
        Check.That(!MatchBoard.Rows(MatchSheet.Lineup(match, "a", "b")["board:".Length..], Text, Format, rows), "lineup is not the end");
        Check.That(rows.Any(r => r.Text.Contains("T0")) && rows.Any(r => r.Text.Contains("U4")), "names missing");
        Check.That(!MatchBoard.Rows(MatchSheet.HalfTime(match, "a", "b")["board:".Length..], Text, Format, rows), "half is not the end");
        Check.Equal(3, rows.Count);
        Check.That(MatchBoard.Rows(MatchSheet.FullTime(match, "a", "b")["board:".Length..], Text, Format, rows), "full is the end");
        Check.That(rows.Any(r => r.Text == "activitiesui.board.best U4/football.club.b"), string.Join(';', rows.Select(r => r.Text)));
        Check.That(rows.Any(r => r.Text.Contains("deed.0.one 1")), "goal not named");
    }
}

using Gde.Football;
using Gde.Linked.Activities;

namespace Gde.Tests;

public static class MatchIncidentTests
{
    private static Match New(bool offside = false) => new(Pitch.Big, FootballTests.Data().Formation(11),
        new MatchSide([], [], 60), new MatchSide([], [], 60), 5) { OffsideRule = offside };

    [Test]
    public static void IncidentOffsideNeedsTwoOpponentsAtOrBeyond()
    {
        var match = New(true);
        foreach (var p in match.Players) p.Y = p.Team == 0 ? -10 : 5;
        match.Players[9].Y = 20;
        match.Players[11].Y = 45;
        Check.That(match.Offside(9, 0), "beyond the second last opponent");
        match.Players[12].Y = 25;
        Check.That(!match.Offside(9, 0), "two opponents beyond keep him onside");
        match.Players[9].Y = -3;
        Check.That(!match.Offside(9, -20), "never on the own half");
    }

    [Test]
    public static void IncidentBannerAndScorersBecomeRows()
    {
        string Text(string key) => key;
        string Format(string key, object[] args) => key + " " + string.Join(",", args);
        var banner = MatchBoard.Banner("goal|stadjers|Anko|12", Text, Format);
        Check.That(banner is { } row && row.Text.Contains("incident.goal") && row.Text.Contains("Anko"), "a goal banner");
        Check.That(MatchBoard.Banner("say|x", Text, Format) is null, "nothing for another cue");

        var match = New();
        Check.Equal("nr. 1", MatchSheet.NameOf(match, 0));
        var rows = new List<CardRow>();
        var cue = MatchSheet.HalfTime(match, "stadjers", "wadlopers", [new Incident("goal", 0, "Anko", 12), new Incident("yellow", 1, "Bo", 20)]);
        MatchBoard.Rows(cue["board:".Length..], Text, Format, rows);
        Check.That(rows.Any(r => r.Text.Contains("scorers") && r.Text.Contains("Anko 12'")), "the scorer with the minute");
        Check.That(!rows.Any(r => r.Text.Contains("Bo")), "a card is no goal");
    }
}

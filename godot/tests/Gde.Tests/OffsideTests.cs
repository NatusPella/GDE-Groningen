using Gde.Football;

namespace Gde.Tests;

public static class OffsideTests
{
    [Test]
    public static void OnlyBeyondTheLastButOneOpponentInTheOtherHalf()
    {
        var data = FootballTests.Data();
        var match = new Match(Pitch.Small, data.Formation(Pitch.Small.Size), new MatchSide([], [], 50), new MatchSide([], [], 50), 1);
        var size = match.Players.Length / 2;
        var (from, to) = (1, 2);
        for (var i = size; i < match.Players.Length; i++) match.Players[i].Y = 5;
        match.Players[size].Y = 20;
        match.Players[from].Y = 2;
        match.Players[to].Y = 12;
        Check.That(match.Offside(to, match.Players[from].Y), "beyond");
        match.Players[to].Y = 4;
        Check.That(!match.Offside(to, match.Players[from].Y), "level");
        match.Players[from].Y = 15;
        match.Players[to].Y = 12;
        Check.That(!match.Offside(to, match.Players[from].Y), "behind the ball");
    }
}

using Gde.Football;

namespace Gde.Tests;

public static class BroadcastTests
{
    [Test]
    public static void EveryViewerSeesTheSameMatch()
    {
        var data = FootballTests.Data();
        var early = new Broadcast(data, 12345);
        var late = new Broadcast(data, 12345);
        for (var t = 0.5; t <= 60; t += 0.5) early.Advance(t);
        late.Advance(60);
        Check.Equal(early.Match.Ball.X, late.Match.Ball.X);
        Check.Equal(early.Match.Score[0], late.Match.Score[0]);
        Check.That(early.Home != early.Away, "two clubs");
    }
}

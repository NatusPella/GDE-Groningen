using Gde.Core;
using Gde.Net;

namespace Gde.Tests;

public static class WaitingTests
{
    private static readonly PlayerId One = new(1), Two = new(2);

    private sealed class Clockwork : ISystem
    {
        public int Ticks;
        public string Key => "test.clockwork";
        public void Tick(SimContext context) => Ticks++;
    }

    private static (Simulation Sim, WaitSystem Wait, Clockwork Work) Gone()
    {
        var sim = new Simulation();
        var wait = new WaitSystem();
        var work = new Clockwork();
        sim.Add(work);
        sim.Add(new VoteSystem());
        sim.Add(wait);
        sim.Join(One, "een");
        sim.Join(Two, "twee");
        sim.Step();
        sim.Leave(Two);
        sim.Step();
        sim.Enqueue(new ProposeGroupVoteCommand(One, WaitSystem.Topic(Two)));
        // the vote of the only one left passes at once; its result arrives the step after
        sim.Step();
        sim.Step();
        return (sim, wait, work);
    }

    [Test]
    public static void TheWorldWaitsWhenThePlayersLeftSaySoAndGoesOnWhenTheOtherIsBack()
    {
        var (sim, wait, work) = Gone();
        Check.That(wait.Held, "held");
        var ticks = work.Ticks;
        sim.Enqueue(new MoveCommand(One, new WorldPos(50, 50), 0));
        sim.Step();
        Check.Equal(ticks, work.Ticks, "the world stands still");
        Check.Equal(0, (int)sim.Find(One)!.Position.X, "nobody moves");
        sim.Join(Two, "twee");
        sim.Step();
        Check.That(!wait.Held, "back");
        sim.Step();
        Check.That(work.Ticks > ticks, "goes on");
    }

    [Test]
    public static void AnybodyMayStopTheWaitAndItEndsByItself()
    {
        var (sim, wait, _) = Gone();
        sim.Enqueue(new ResumeWorldCommand(One));
        sim.Step();
        Check.That(!wait.Held, "any player ends it");

        (sim, wait, _) = Gone();
        for (var i = 0; i < (int)(WaitSystem.MaxSeconds / Simulation.TickSeconds) + 2; i++) sim.Step();
        Check.That(!wait.Held, "five minutes");
    }
}

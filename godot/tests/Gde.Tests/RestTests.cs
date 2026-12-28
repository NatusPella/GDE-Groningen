using Gde.Core;
using Gde.Linked.Craft;

namespace Gde.Tests;

public static class RestTests
{
    [Test]
    public static void ThePigeonReadsDirectionAndDistanceInWords()
    {
        Check.Equal("ahead", PigeonGuide.Direction(0, 0, 0, 10, 0));
        Check.Equal("behind", PigeonGuide.Direction(0, 0, 0, -10, 0));
        Check.Equal("right", PigeonGuide.Direction(0, 0, 0, 0, 10));
        Check.Equal("45 m", PigeonGuide.Distance(43));
        Check.Equal("1,2 km", PigeonGuide.Distance(1234));
    }

    [Test]
    public static void APigeonLandsWalksPecksAndReportsATarget()
    {
        var pigeons = new PigeonSystem();
        var target = new PigeonTarget("k", PigeonSystem.Feeder.X, PigeonSystem.Feeder.Y, 40);
        pigeons.Targets = _ => ("pigeon:test", [target]);
        var sim = new Gde.Core.Simulation();
        sim.Add(pigeons);
        var me = new PlayerId(1);
        sim.Join(me, "a").Position = new WorldPos(PigeonSystem.Feeder.X, PigeonSystem.Feeder.Y);
        sim.Enqueue(new PigeonMode(me, true));
        sim.Step();
        sim.Enqueue(new PigeonControl(me, 0, -1, false));
        var signals = 0;
        for (var i = 0; i < 60 && !pigeons.Of(me)!.Grounded; i++) { sim.Step(); signals += sim.LastEvents.OfType<Gde.Story.StorySignal>().Count(); }
        var bird = pigeons.Of(me)!;
        Check.That(bird.Grounded, "diving down does not land");
        sim.Enqueue(new PigeonControl(me, 0, 0, false));
        (bird.X, bird.Y) = PigeonSystem.Feeder;
        for (var i = 0; i < 30; i++) { sim.Step(); signals += sim.LastEvents.OfType<Gde.Story.StorySignal>().Count(); }
        Check.Equal(1, signals, "the target reports once");
        sim.Enqueue(new PigeonControl(me, 0, 0, true));
        sim.Step();
        Check.Equal(1, bird.Fries);
    }
}

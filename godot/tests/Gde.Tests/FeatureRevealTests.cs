using Gde.Core;
using Gde.Progress;

namespace Gde.Tests;

public static class FeatureRevealTests
{
    [Test]
    public static void ANewlyOpenedPartOfTheMenuIsToldOnce()
    {
        var sim = new Simulation();
        var reached = 0;
        var gate = new StoryGate(new UnlockData([new GateWorld("farm", "x")], [], [], []), _ => 5) { Reached = _ => reached };
        sim.Add(gate);
        sim.Join(new PlayerId(1), "een");
        var told = new List<Told>();
        void Run()
        {
            for (var i = 0; i < 61; i++)
            {
                sim.Step();
                told.AddRange(sim.LastEvents.OfType<Told>());
            }
        }
        Run();
        Check.Equal(0, told.Count);
        reached = 5;
        Run();
        Run();
        Check.Equal(1, told.Count);
        Check.That(told[0].Line.Contains("Land en bedrijf"), "names the part");
    }
}

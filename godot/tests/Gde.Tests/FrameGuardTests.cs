using Gde.Core;

namespace Gde.Tests;

public static class FrameGuardTests
{
    private sealed class Broken : ISystem
    {
        public string Key => "story";
        public void Tick(SimContext context) => throw new InvalidOperationException("stuk");
    }

    private sealed class Counting : ISystem
    {
        public int Ticks;
        public string Key => "counting";
        public void Tick(SimContext context) => Ticks++;
    }

    [Test]
    public static void OneFailingSystemLeavesTheRestRunning()
    {
        var sim = new Simulation();
        var (first, stopped) = (0, new List<string>());
        sim.Guard = new FrameGuard { First = (_, _) => first++, Stopped = stopped.Add };
        var counting = new Counting();
        sim.Add(new Broken());
        sim.Add(counting);
        for (var i = 0; i < FrameGuard.EscalateAfter + 5; i++) sim.Step();
        Check.Equal(FrameGuard.EscalateAfter + 5, counting.Ticks);
        Check.Equal(1, first);
        Check.Equal(1, stopped.Count);
        Check.That(FrameGuard.StoppedText("story").Contains("het verhaal"), "the card names the part");
    }

    [Test]
    public static void KnownErrorsAreToldInDutch()
    {
        Check.That(FaultTexts.Of(new IOException("No space left on device"))!.Contains("schijf"), "a full disk");
        Check.That(FaultTexts.Of(new FileNotFoundException("weg"))!.Contains("Installeer"), "a missing file");
        Check.Equal(null, FaultTexts.Of(new InvalidOperationException("iets geks")));
    }
}

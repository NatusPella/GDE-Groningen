using Gde.Linked.Settings;
using Gde.Settings;

namespace Gde.Tests;

public static class WeakGpuTests
{
    [Test]
    public static void KnowsTheOldLaptopChips()
    {
        foreach (var weak in new[] { "NVIDIA GeForce GT 650M", "GeForce GTX 765M", "NVIDIA GeForce 940MX", "NVIDIA GeForce GT 730", "NVIDIA GeForce MX150" })
            Check.That(WeakGpu.Is(weak), weak);
        foreach (var fine in new[] { "NVIDIA GeForce RTX 3060", "NVIDIA GeForce GTX 1060", "NVIDIA GeForce GTX 980", "AMD Radeon RX 580", "NVIDIA GeForce RTX 4060 Laptop GPU" })
            Check.That(!WeakGpu.Is(fine), fine);
    }

    [Test]
    public static void SaysSlowOnlyAfterAWhile()
    {
        var watch = new SlowWatch();
        for (var i = 0; i < 100; i++) Check.That(!watch.Update(0.11), "too soon");
        var said = false;
        for (var i = 0; i < 300; i++) said |= watch.Update(0.11);
        Check.That(said, "slow for half a minute");
        var fast = new SlowWatch();
        for (var i = 0; i < 5000; i++) Check.That(!fast.Update(1.0 / 60), "fast enough");
    }

    [Test]
    public static void TheResolutionGoesFurtherDownWhenFarTooSlow()
    {
        var auto = new AutoResolution();
        for (var i = 0; i < 400; i++) auto.Update(0.11, 1.0 / 60, true);
        Check.Equal(AutoResolution.Lowest, Math.Round(auto.Scale, 2));
    }
}

using Gde.Linked.Nature;

namespace Gde.Tests;

internal static class NearWalkersTests
{
    [Test]
    public static void TheNearestOtherWalkersBendTheGrass()
    {
        Span<(double X, double Y, double Far)> list = stackalloc (double, double, double)[3];
        var n = 0;
        foreach (var x in new double[] { 20, 5, 100, 12, 2 }) n = NearWalkers.Add(list, n, x, 0, 0, 0);
        Check.Equal(3, n);
        Check.That(list[0].X == 2 && list[1].X == 5 && list[2].X == 12, "nearest first, far ones left out");
    }
}

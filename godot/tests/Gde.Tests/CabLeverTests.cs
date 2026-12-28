using Gde.Ui;

namespace Gde.Tests;

public static class CabLeverTests
{
    [Test]
    public static void APressIsOneNotchAndHoldingSlidesOn()
    {
        var lever = new CabLever();
        Check.Equal(1, lever.Step(0.1, true, false));
        Check.Equal(1, lever.Step(0.3, true, false));
        Check.Equal(2, lever.Step(0.2, true, false));
        Check.Equal(2, lever.Step(0.1, false, false));
        for (var i = 0; i < 40; i++) lever.Step(0.3, false, true);
        Check.Equal(CabLever.Lowest, lever.Notch);
    }
}

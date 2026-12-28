using Gde.Cutscenes;

namespace Gde.Tests;

/// <summary>Complaints from the playtests that came back in the port and may not come back again.</summary>
public static class PlaytestRegressionTests
{
    // #1341, #1551: one press, or a key still down from before, never skips a film
    [Test]
    public static void SkippingAFilmTakesAFreshHeldPress()
    {
        var hold = new SkipHold();
        for (var i = 0; i < 120; i++) Check.That(!hold.Step(true, 1.0 / 60), "a key already down skipped the film");
        Check.That(!hold.Step(false, 0.1), "letting go skipped");
        Check.That(!hold.Step(true, 0.1), "a short press skipped");
        Check.That(!hold.Step(false, 0.1), "a short press skipped");
        Check.That(!hold.Step(true, 0.4), "a short press adds up");
        Check.That(hold.Progress is > 0.5 and < 0.6, $"progress {hold.Progress}");
        Check.That(hold.Step(true, 0.4), "a held press does not skip");
        for (var i = 0; i < 120; i++) Check.That(!hold.Step(true, 1.0 / 60), "one hold skipped two films");
    }
}

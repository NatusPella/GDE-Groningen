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

    // #1551: the same hold for a ride; the key that boarded the train does not skip the journey
    [Test]
    public static void SkippingARideTakesTheSameHold()
    {
        var hold = new SkipHold();
        hold.Press();
        Check.That(!hold.StepRide(false, true, 0.5), "skipped without a ride");
        for (var i = 0; i < 120; i++) Check.That(!hold.StepRide(true, true, 1.0 / 60), "a key held from before skipped the ride");
        Check.That(!hold.StepRide(true, false, 0.1), "letting go skipped");
        hold.Press();
        Check.That(!hold.StepRide(true, true, 0.1), "one press skipped the ride");
        Check.That(hold.StepRide(true, true, 0.5) || hold.StepRide(true, true, 0.2), "a held press does not skip the ride");
    }

    // #1612: settings that cannot be written are not lost in silence
    [Test]
    public static void SettingsThatCannotBeKeptAreTold()
    {
        var blocked = Directory.CreateTempSubdirectory("gde-settings-").FullName;
        try
        {
            var store = new Gde.Settings.SettingsStore(blocked);
            var told = 0;
            store.Failed += () => told++;
            Check.That(!store.Set(s => s with { SeenNews = "a" }), "writing over a folder worked");
            store.Set(s => s with { SeenNews = "b" });
            Check.Equal(1, told, "messages");
            Check.Equal("b", store.Current.SeenNews, "the change still holds");
        }
        finally
        {
            Directory.Delete(blocked, true);
        }
    }

    // #436: badly hurt is seen at the edges of the screen
    [Test]
    public static void CardsDoNotRunUnderTheGoalBar()
    {
        // at 720p with larger text the message card and the goal bar met in the middle
        Check.That(Gde.Ui.HudModel.CardsUnderGoal(1450, 560, 660, 24, 12), "a wide card next to the goal bar");
        Check.That(!Gde.Ui.HudModel.CardsUnderGoal(1920, 560, 440, 24, 12), "there is room at 1080p");
        Check.That(!Gde.Ui.HudModel.CardsUnderGoal(1450, 560, 0, 24, 12), "no card");
    }

    [Test]
    public static void BadlyHurtColoursTheEdges()
    {
        Check.Equal(0.0, Gde.Ui.HudModel.HurtLevel(null));
        Check.Equal(0.0, Gde.Ui.HudModel.HurtLevel(25));
        Check.That(Gde.Ui.HudModel.HurtLevel(10) is > 0.5 and < 0.7, "halfway");
        Check.Equal(1.0, Gde.Ui.HudModel.HurtLevel(0));
    }
}

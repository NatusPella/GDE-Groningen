using Gde.Ui;

namespace Gde.Tests;

/// <summary>The HUD of route B: big moments, place names, subtitles and the loading message.</summary>
public static class UiBTests
{
    private static readonly BigMoment Passed = BigMoment.Of(MomentKind.Passed, reward: 90);

    [Test]
    public static void BigMomentsWaitAndNeverStandTwoAtOnce()
    {
        var queue = new BigMomentQueue();
        queue.Add(Passed);
        queue.Add(BigMoment.Of(MomentKind.ShiftDone));
        queue.Tick(100, held: true);
        Check.Equal(MomentKind.Passed, queue.Current!.Kind);
        Check.Equal(1, queue.Waiting);
        queue.Tick(Passed.Seconds + 0.1);
        Check.Equal(MomentKind.ShiftDone, queue.Current!.Kind);
        Check.Equal(0, queue.Waiting);
    }

    [Test]
    public static void APlaceOfBeforeAJourneyLapses()
    {
        var queue = new BigMomentQueue();
        queue.Add(Passed);
        queue.Add(BigMoment.Of(MomentKind.NewArea, "Paddepoel"));
        queue.Jumped();
        Check.Equal(0, queue.Waiting);
        queue.Clear();
        queue.Add(BigMoment.Of(MomentKind.NewArea, "Paddepoel"));
        queue.Jumped();
        Check.That(queue.Current is null, "the old place stays on screen");
    }

    [Test]
    public static void WantedAndNamelessMilestonesHaveNoCard()
    {
        var queue = new BigMomentQueue();
        queue.Add(BigMoment.Of(MomentKind.WantedUp, stars: 3));
        queue.Add(BigMoment.Of(MomentKind.WantedDown));
        queue.Add(BigMoment.Of(MomentKind.Milestone));
        Check.That(queue.Current is null, "a second card for what the HUD already says");
        queue.Add(BigMoment.Of(MomentKind.Milestone, "Groninger koopman"));
        Check.Equal("Groninger koopman", queue.Current!.Title);
    }

    [Test]
    public static void PlaceNamesAreVillagesOrNothing()
    {
        Check.Equal("Ezinge", PlaceNames.Village("Verspreide huizen Ezinge"));
        Check.Equal("Bierum", PlaceNames.Village("Buitengebied Noord-Bierum"));
        Check.Equal("Westerlee", PlaceNames.Village("Verspreide huizen ten zuiden van Westerlee"));
        Check.Equal("Veendam", PlaceNames.Village("Verspreide huizen (Veendam)"));
        Check.Equal("Haren", PlaceNames.Village("Buitengebied Haren-Noordwest"));
        Check.Equal("Ten Boer", PlaceNames.Village("Buitengebied Ten Boer-Zuid"));
        Check.Equal("Muntendam", PlaceNames.Village("Muntendam Buitengebied"));
        Check.Equal("'t Zandt", PlaceNames.Village("Buitengebied Noord-'t Zandt"));
        Check.Equal("", PlaceNames.Village("Buitengebied"));
        Check.Equal("Ulgersmaborg-Noord", PlaceNames.Village("Ulgersmaborg-Noord"));
        var queue = new BigMomentQueue();
        queue.Add(BigMoment.Of(MomentKind.NewArea, "Buitengebied"));
        Check.That(queue.Current is null, "nothing to greet");
    }

    [Test]
    public static void SubtitleSplitsTheNameOff()
    {
        Check.Equal(("Rikus", "Moi, mien jong."), DialectHelp.Split("Rikus: Moi, mien jong."));
        Check.Equal(("", "Gewoon een zin."), DialectHelp.Split("Gewoon een zin."));
        Check.Equal("", DialectHelp.Split("Dit is een heel lange zin die ergens een: heeft.").Name);
    }

    [Test]
    public static void TheLoadingMessageGoesWhenTheWorldIsThere()
    {
        var queue = new NoticeQueue();
        queue.Replace(new Notice(new Gde.Core.TextKey("ui.loading")), 20);
        queue.Drop("ui.loading");
        Check.That(queue.Current is null, "still loading");
        queue.Add(new Notice(new Gde.Core.TextKey("a")), 5);
        queue.Add(new Notice(new Gde.Core.TextKey("ui.loading")), 5);
        queue.Drop("ui.loading");
        Check.Equal("a", queue.Current!.Value.Text.Id);
        Check.Equal(0, queue.Waiting);
    }
}

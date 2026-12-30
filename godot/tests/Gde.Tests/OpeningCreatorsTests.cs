using Gde.Ui;
using Gde.Wardrobe;

namespace Gde.Tests;

public static class OpeningCreatorsTests
{
    [Test]
    public static void EachCharacterIsMadeWhereTheOpeningShowsThem()
    {
        var creators = new OpeningCreators();
        Check.That(creators.Due("opening-1", 40, false) is null, "nothing without a new story");
        creators.Start();
        Check.That(creators.Due(null, 0, false) is null, "not before the films");
        Check.That(creators.Due("opening-1", 20, false) is null, "Tammo is not in the picture yet");
        Check.That(creators.Due("opening-1", 33, false) == Hero.Tammo, "Tammo walks into his street");
        Check.That(creators.Due("opening-1", 34, false) is null, "once");
        Check.That(creators.Due("opening-2", 1, false) is null, "the kitchen has only just opened");
        Check.That(creators.Due("opening-2", 4, false) == Hero.Anita, "Tessa");
        Check.That(!creators.Pending, "both made");
    }

    [Test]
    public static void SkippedFilmsStillGiveBothCreatorsOneAfterTheOther()
    {
        var creators = new OpeningCreators();
        creators.Start();
        Check.That(creators.Due(null, 0, true) == Hero.Tammo, "Tammo first");
        Check.That(creators.Due(null, 0, true) == Hero.Anita, "then Tessa");
        Check.That(creators.Due(null, 0, true) is null, "done");
        creators.Start();
        creators.Forget();
        Check.That(creators.Due(null, 0, true) is null, "a loaded game has no creators waiting");
    }
}

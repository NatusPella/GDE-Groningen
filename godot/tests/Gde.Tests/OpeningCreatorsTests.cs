using Gde.Cutscenes;
using Gde.Ui;
using Gde.Wardrobe;

namespace Gde.Tests;

public static class OpeningCreatorsTests
{
    private static IReadOnlyList<CreatorMoment> Moments() =>
        OpeningCreators.MomentsOf(CutsceneLibrary.Load(Path.Combine(RulesSource.Godot, "data-src", "cutscenes")).All);

    [Test]
    public static void TammoIsMadeInThePlaneAndTessaAtTheFlat()
    {
        var moments = Moments();
        Check.That(moments.Count == 2, $"{moments.Count} moments in the films");
        Check.That(moments[0] is { Hero: Hero.Tammo, Film: "opening-1" }, "Tammo in the plane");
        Check.That(moments[1] is { Hero: Hero.Anita, Film: "opening-4" }, "Tessa at the flat");
    }

    [Test]
    public static void EachCharacterIsMadeWhereTheOpeningShowsThem()
    {
        var creators = new OpeningCreators(Moments);
        var (tammo, tessa) = (Moments()[0], Moments()[1]);
        Check.That(creators.Due("opening-1", 40, false) is null, "nothing without a new story");
        creators.Start();
        Check.That(creators.Due(null, 0, false) is null, "not before the films");
        Check.That(creators.Due("opening-1", tammo.At - 1, false) is null, "not before he sees himself");
        Check.That(creators.Waiting("opening-1") == tammo.At, "a skip stops there");
        Check.That(creators.Due("opening-1", tammo.At, false) == Hero.Tammo, "the reflection");
        Check.That(creators.Waiting("opening-1") is null, "once");
        Check.That(creators.Due("opening-3", 30, false) is null, "the taxi is not where Tessa is");
        Check.That(creators.Due("opening-4", tessa.At, false) == Hero.Anita, "Tessa at the door");
        Check.That(!creators.Pending, "both made");
    }

    [Test]
    public static void SkippedFilmsStillGiveBothCreatorsOneAfterTheOther()
    {
        var creators = new OpeningCreators(Moments);
        creators.Start();
        Check.That(creators.Due(null, 0, true) == Hero.Tammo, "Tammo first");
        Check.That(creators.Due(null, 0, true) == Hero.Anita, "then Tessa");
        Check.That(creators.Due(null, 0, true) is null, "done");
        creators.Start();
        creators.Forget();
        Check.That(creators.Due(null, 0, true) is null, "nothing after forgetting");
    }

    [Test]
    public static void ALoadedOpeningAsksOnlyForWhoIsNotMadeYet()
    {
        var creators = new OpeningCreators(Moments);
        creators.Start(hero => hero == Hero.Tammo);
        Check.That(creators.Waiting("opening-1") is null, "Tammo has a look already");
        Check.That(creators.Due("opening-4", 999, false) == Hero.Anita, "Tessa has not");
    }
}

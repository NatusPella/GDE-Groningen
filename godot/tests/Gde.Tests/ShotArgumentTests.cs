using Gde.Ui;
using Gde.Linked.VehicleModels;

namespace Gde.Tests;

public static class ShotArgumentTests
{
    [Test]
    public static void OpenWorksWithAndWithoutATimeAndInOrder()
    {
        var opens = ShotArguments.Opens("map@8,menu:2/audio@2.5,wheel");
        Check.Equal("wheel@0 menu:2/audio@2.5 map@8", string.Join(' ', opens.Select(o => FormattableString.Invariant($"{o.Screen}@{o.At}"))));
        Check.Equal(0, ShotArguments.Opens(null).Count);
    }

    [Test]
    public static void OpenAndAtPlayTheGameInAScreenshotRun()
    {
        Check.That(!ShotArguments.Played(false, true, false, false, false, false, false), "a plain screenshot run follows the route");
        Check.That(!ShotArguments.Played(true, false, false, false, false, false, false), "a benchmark follows the route");
        Check.That(ShotArguments.Played(false, true, false, true, false, false, false), "--open with --shots");
        Check.That(ShotArguments.Played(false, true, false, false, true, false, false), "--at with --shots");
        Check.That(ShotArguments.Played(false, false, false, false, false, false, false), "the game itself");
    }

    [Test]
    public static void AGrownFleetKeepsItsInstancesAndAHeadlessOneIsLeftAlone()
    {
        Check.That(InstanceBuffer.Doubled([]) is null, "no buffer may be set when there is none");
        Check.Equal("1,2,3,0,0,0", string.Join(',', InstanceBuffer.Doubled([1, 2, 3])!));
    }

    [Test]
    public static void TheStreetNameUnderTheMinimapStaysOnScreen()
    {
        // the map stands against the left edge of the screen
        Check.Equal(25f, ScreenLayout.UnderMapLeft(250, 200));
        Check.Equal(0f, ScreenLayout.UnderMapLeft(250, 420));
    }
}

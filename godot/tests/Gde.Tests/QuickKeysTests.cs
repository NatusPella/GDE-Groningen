using Gde.Ui;

namespace Gde.Tests;

public static class QuickKeysTests
{
    [Test]
    public static void QuickLoadWantsTheKeyTwice()
    {
        var load = new QuickLoad();
        Check.That(!load.Press(10), "one press only warns");
        Check.That(load.Press(12), "the second loads");
        Check.That(!load.Press(13), "and then it starts over");
        Check.That(!load.Press(30), "too late");
    }

    [Test]
    public static void EveryCharacterKeepsItsColour()
    {
        Check.Equal("d86b00", SpeakerColors.Of("Tessa:"));
        Check.Equal(null, SpeakerColors.Of("Iemand in het publiek"));
    }

    [Test]
    public static void TheWindSaysWhereSomebodyIs()
    {
        Check.Equal("n", Gde.Linked.Multiplayer.PlayerMark.Compass(0, 10));
        Check.Equal("o", Gde.Linked.Multiplayer.PlayerMark.Compass(10, 0));
        Check.Equal("zw", Gde.Linked.Multiplayer.PlayerMark.Compass(-10, -10));
        Check.Equal("nw", Gde.Linked.Multiplayer.PlayerMark.Compass(-10, 10));
    }
}

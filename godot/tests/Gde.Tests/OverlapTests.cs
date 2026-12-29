using Gde.Ui;

namespace Gde.Tests;

public static class OverlapTests
{
    [Test]
    public static void TheHintKeepsClearOfTheCards()
    {
        var card = new ScreenPanel(100, 100, 300, 200);
        Check.That(!Overlap.Free(new ScreenPanel(350, 250, 100, 50), [card]), "a hint over the corner of a card");
        Check.That(Overlap.Free(new ScreenPanel(400, 100, 100, 50), [card]), "a hint beside a card");
        Check.That(Overlap.Free(new ScreenPanel(0, 0, 50, 50), []), "nothing on the screen");
    }
}

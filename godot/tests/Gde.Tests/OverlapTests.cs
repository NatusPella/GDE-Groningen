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

public static class PopupColumnTests
{
    // 16:9, ultrawide, a small window, and the logical screen at the largest interface and text size
    private static readonly (float W, float H, float Text)[] Screens = [(1920, 1080, 1), (2560, 1080, 1), (1440, 1080, 1), (1280, 720, 1), (1280, 720, 1.5f)];

    [Test]
    public static void APopupStaysClearOfThePlayerAndEveryPanel()
    {
        foreach (var (w, h, text) in Screens)
        {
            List<ScreenPanel> hud =
            [
                new(w - 27 - 260, 27, 260, 180 * text), // wanted, money, clock
                new(w / 2 - 260, 27, 520, 90 * text), // goal
                new(48, h - 342, 294, 294), // minimap
                new(360, h - 140, 220, 100), // health
                new(w / 2 - 330, h - 130 - 60 * text, 660, 60 * text), // hint bar
                new(w * 0.2f, h - 250 - 80 * text, w * 0.6f, 80 * text), // subtitles
                new(w - 27 - 230, h - 290, 230, 260), // speed
            ];
            var width = Math.Min(380, w * 0.27f);
            var card = Overlap.Column(w, h, width, 150 * text, 27, 12, hud);
            Check.That(card is not null, $"room for a card on {w}x{h} at {text}");
            Check.That(Overlap.Free(card!.Value, hud), $"over a panel on {w}x{h}");
            Check.That(!card.Value.Over(Overlap.Player(w, h)), $"over the player on {w}x{h}");
        }
    }

    [Test]
    public static void AFullColumnMakesTheCardWait() =>
        Check.That(Overlap.Column(1280, 720, 340, 150, 27, 12, [new(0, 0, 1280, 720)]) is null, "no room, no card");
}

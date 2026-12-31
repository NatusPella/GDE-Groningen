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

    [Test]
    public static void ABalloonStepsBesideOrAboveACard()
    {
        // the start card of the carillon top right, on 1280x720 and with large letters
        foreach (var (w, card) in new[] { (1920f, new ScreenPanel(1452, 42, 420, 320)), (1920f, new ScreenPanel(1300, 42, 572, 520)) })
        {
            var balloon = new ScreenPanel(card.X - 100, 200, 260, 90);
            var (x, y) = Overlap.Aside(balloon, w, 1080, 12, [card]);
            var moved = balloon with { X = balloon.X + x, Y = balloon.Y + y };
            Check.That(Overlap.Free(moved, [card]) && moved.X >= 0, "clear of the card");
            Check.That(y == 0 && x < 0, "beside it, the shortest way");
        }
        var board = new ScreenPanel(600, 400, 700, 450);
        Check.That(Overlap.Aside(new(800, 360, 200, 80), 1920, 1080, 12, [board]) == (0, -52), "above a board is nearer than beside it");
        // the goal bar stands where the balloon would go beside the card: it passes under the bar
        var (start, goal) = (new ScreenPanel(1012, 40, 228, 320), new ScreenPanel(350, 40, 580, 92));
        var said = new ScreenPanel(840, 90, 280, 100);
        var (dx, dy) = Overlap.Aside(said, 1280, 720, 12, [start, goal]);
        Check.That((said.X + dx, said.Y + dy) == (720f, 144f), "beside the card and under the bar");
        Check.That(Overlap.Aside(new(800, 360, 200, 80), 1920, 420, 12, [new(0, 0, 1920, 400)]) == (0, 0), "never off the bottom");
        Check.That(Overlap.Aside(new(100, 100, 200, 80), 1920, 1080, 12, [board]) == (0, 0), "a clear balloon stays");
        Check.That(Overlap.Aside(new(100, 100, 2000, 80), 1920, 1080, 12, [new(0, 0, 1920, 1080)]) == (0, 0), "no room, no move");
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

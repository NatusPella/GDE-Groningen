namespace Gde.Ui;

/// <summary>A panel on the screen, in pixels.</summary>
public readonly record struct ScreenPanel(float X, float Y, float Width, float Height)
{
    public bool Over(ScreenPanel other) =>
        X < other.X + other.Width && other.X < X + Width && Y < other.Y + other.Height && other.Y < Y + Height;
}

public static class Overlap
{
    public static bool Free(ScreenPanel wanted, IReadOnlyList<ScreenPanel> taken)
    {
        for (var i = 0; i < taken.Count; i++)
            if (wanted.Over(taken[i])) return false;
        return true;
    }

    /// <summary>
    /// How far a speech balloon moves so no card stands over it: the shortest way to a spot on screen that is clear,
    /// with its edges along those of the cards. Zero when it is clear already, or when there is no such spot.
    /// </summary>
    public static (float X, float Y) Aside(ScreenPanel balloon, float width, float height, float gap, IReadOnlyList<ScreenPanel> taken)
    {
        (float X, float Y) best = default;
        if (Free(balloon, taken)) return best;
        var shortest = float.MaxValue;
        for (var i = -1; i < taken.Count; i++)
        {
            Column(i < 0 ? balloon.X : taken[i].X - gap - balloon.Width);
            if (i >= 0) Column(taken[i].X + taken[i].Width + gap);
        }
        return best;

        // beside one card the spot may still have to pass under or over another
        void Column(float x)
        {
            if (x < 0 || x + balloon.Width > width || Math.Abs(x - balloon.X) >= shortest) return;
            for (var i = -1; i < taken.Count; i++)
            {
                Try(x, i < 0 ? balloon.Y : taken[i].Y - gap - balloon.Height);
                if (i >= 0) Try(x, taken[i].Y + taken[i].Height + gap);
            }
        }

        void Try(float x, float y)
        {
            var way = Math.Abs(x - balloon.X) + Math.Abs(y - balloon.Y);
            if (way < shortest && y >= 0 && y + balloon.Height <= height && Free(balloon with { X = x, Y = y }, taken)) (shortest, best) = (way, (x - balloon.X, y - balloon.Y));
        }
    }

    /// <summary>Where you and what you ride stand in the picture of the camera behind you: no popup comes there.</summary>
    public static ScreenPanel Player(float width, float height) => new(width * 0.3f, height * 0.25f, width * 0.4f, height * 0.75f);

    /// <summary>
    /// The top of the banner of a mission outcome: in the upper part of the screen, under whatever already hangs from
    /// the top edge in its width (the goal bar), so that it covers neither that nor the subtitles below.
    /// </summary>
    public static float BannerTop(float width, float height, float bannerWidth, float gap, IReadOnlyList<ScreenPanel> taken)
    {
        var (left, right, top) = ((width - bannerWidth) / 2, (width + bannerWidth) / 2, height * 0.16f);
        foreach (var panel in taken)
            if (panel.Y < height * 0.12f && panel.X < right && panel.X + panel.Width > left)
                top = Math.Max(top, panel.Y + panel.Height + gap);
        return top;
    }

    /// <summary>
    /// A spot for a card in a column at the right edge, else at the left one: the highest that is clear of every
    /// panel and of the player. Null when neither column has room, and then the card waits.
    /// </summary>
    public static ScreenPanel? Column(float width, float height, float cardWidth, float cardHeight, float margin, float gap, IReadOnlyList<ScreenPanel> taken)
    {
        var player = Player(width, height);
        foreach (var x in (ReadOnlySpan<float>)[width - margin - cardWidth, margin])
        {
            // a free spot begins at the top or just under something that is there
            var best = float.MaxValue;
            for (var i = -1; i < taken.Count; i++)
            {
                var y = i < 0 ? margin : taken[i].Y + taken[i].Height + gap;
                var card = new ScreenPanel(x, y, cardWidth, cardHeight);
                if (y < best && y >= margin && y + cardHeight <= height - margin && !card.Over(player) && Free(card, taken)) best = y;
            }
            if (best < float.MaxValue) return new ScreenPanel(x, best, cardWidth, cardHeight);
        }
        return null;
    }
}

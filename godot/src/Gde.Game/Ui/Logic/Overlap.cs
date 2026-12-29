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
}

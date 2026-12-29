using Godot;

namespace Gde.Game.Activities;

/// <summary>Drawing in fractions of the board (0..1 both ways).</summary>
public readonly struct Painter(Control board)
{
    public Vector2 Size => board.Size;

    private Vector2 At(double x, double y) => new((float)x * board.Size.X, (float)y * board.Size.Y);

    /// <summary>The board is a sheet of the print: hard shadow, its colour, an ink edge.</summary>
    public void Back(Color colour)
    {
        var sheet = new Rect2(Vector2.Zero, board.Size);
        board.DrawRect(new Rect2(new Vector2(6, 6), board.Size), Ui.UiTheme.Ink);
        board.DrawRect(sheet, colour);
        board.DrawRect(sheet, Ui.UiTheme.Ink, false, Ui.UiTheme.Edge);
    }

    public void Rect(double x, double y, double w, double h, Color colour) => board.DrawRect(new Rect2(At(x, y), At(w, h)), colour);

    public void Dot(double x, double y, float radius, Color colour)
    {
        // nothing light without an ink edge
        board.DrawCircle(At(x, y), radius + 2, Ui.UiTheme.Ink);
        board.DrawCircle(At(x, y), radius, colour);
    }

    public void Line(double x1, double y1, double x2, double y2, Color colour, float width = 3)
    {
        if (colour == Ui.UiTheme.Yellow) board.DrawLine(At(x1, y1), At(x2, y2), Ui.UiTheme.Ink, width + 3);
        board.DrawLine(At(x1, y1), At(x2, y2), colour, width);
    }

    public void Text(double x, double y, string text, int size = Ui.UiTheme.HelpSize)
    {
        var font = board.GetThemeDefaultFont();
        board.DrawStringOutline(font, At(x, y), text, HorizontalAlignment.Left, -1, size, 6, Ui.UiTheme.Paper);
        board.DrawString(font, At(x, y), text, HorizontalAlignment.Left, -1, size, Ui.UiTheme.Ink);
    }

    /// <summary>The ink edge of a sheet, as every panel of the game has.</summary>
    public void Edge(double x, double y, double w, double h) => board.DrawRect(new Rect2(At(x, y), At(w, h)), Ui.UiTheme.Ink, false, Ui.UiTheme.Edge);

    public void Bar(double x, double y, double w, double value, Color colour)
    {
        Rect(x, y, w, 0.04, Ui.UiTheme.Paper2);
        if (colour == Colors.White) colour = Ui.UiTheme.Ink;
        Rect(x, y, w * Math.Clamp(value, 0, 1), 0.04, colour);
        board.DrawRect(new Rect2(At(x, y), At(w, 0.04)), Ui.UiTheme.Ink, false, Ui.UiTheme.Edge);
    }
}

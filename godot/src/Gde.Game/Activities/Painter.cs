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
        // the game stands on a card of the print family: paper, hard shadow and its name on the green band
        var title = (board as ActivityBoard)?.Title ?? "";
        var paper = sheet.Grow(15);
        if (title.Length > 0) paper = paper.GrowSide(Side.Top, 63);
        board.DrawStyleBox(Ui.UiTheme.Sheet(Ui.UiTheme.Paper, 6), paper);
        if (title.Length > 0)
        {
            var band = new Rect2(paper.Position + new Vector2(12, 12), new Vector2(paper.Size.X - 24, 48));
            board.DrawRect(band, Ui.UiTheme.Green);
            board.DrawString(Ui.UiTheme.Condensed, band.Position + new Vector2(15, 36), title, HorizontalAlignment.Left, band.Size.X - 30,
                Ui.UiTheme.ButtonSize, Ui.UiTheme.Paper);
        }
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

    /// <summary>A key cap on the board, centred on the point.</summary>
    public void Cap(double x, double y, string key)
    {
        var box = new Rect2(At(x, y) - new Vector2(18, 18), new Vector2(36, 36));
        board.DrawRect(box, Ui.UiTheme.CapFill);
        board.DrawRect(box, Ui.UiTheme.Ink, false, 3);
        board.DrawString(Ui.UiTheme.Condensed, box.Position + new Vector2(0, 27), key, HorizontalAlignment.Center, 36, Ui.UiTheme.CapSize, Ui.UiTheme.Ink);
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

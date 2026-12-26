using Godot;

namespace Gde.Game.Activities;

/// <summary>Drawing in fractions of the board (0..1 both ways).</summary>
public readonly struct Painter(Control board)
{
    public Vector2 Size => board.Size;

    private Vector2 At(double x, double y) => new((float)x * board.Size.X, (float)y * board.Size.Y);

    public void Back(Color colour) => board.DrawRect(new Rect2(Vector2.Zero, board.Size), colour);

    public void Rect(double x, double y, double w, double h, Color colour) => board.DrawRect(new Rect2(At(x, y), At(w, h)), colour);

    public void Dot(double x, double y, float radius, Color colour) => board.DrawCircle(At(x, y), radius, colour);

    public void Line(double x1, double y1, double x2, double y2, Color colour, float width = 3) => board.DrawLine(At(x1, y1), At(x2, y2), colour, width);

    public void Text(double x, double y, string text, int size = 20) =>
        board.DrawString(board.GetThemeDefaultFont(), At(x, y), text, HorizontalAlignment.Left, -1, size, Colors.White);

    public void Bar(double x, double y, double w, double value, Color colour)
    {
        Rect(x, y, w, 0.04, new Color(0, 0, 0, 0.6f));
        Rect(x, y, w * Math.Clamp(value, 0, 1), 0.04, colour);
    }
}

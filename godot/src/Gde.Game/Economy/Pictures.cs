using Gde.Economy;
using Gde.Game.Ui;
using Godot;

namespace Gde.Game.Livelihood;

/// <summary>A plan of a home: its walls and the furniture on it, seen from above.</summary>
public sealed partial class PlanView(float width, float depth, IReadOnlyList<float[]> walls, IReadOnlyList<(FloorBox Box, string Label)> pieces) : Control
{
    private const float Metre = 30, Margin = 8;

    public override Vector2 _GetMinimumSize() => new(width * Metre + Margin * 2, depth * Metre + Margin * 2);

    private static Vector2 At(double x, double z) => new(Margin + (float)x * Metre, Margin + (float)z * Metre);

    public override void _Draw()
    {
        DrawRect(new Rect2(At(0, 0), new Vector2(width, depth) * Metre), new Color(0.93f, 0.89f, 0.8f));
        var font = UiTheme.Condensed;
        foreach (var (box, label) in pieces)
        {
            var rect = new Rect2(At(box.X0, box.Z0), At(box.X1, box.Z1) - At(box.X0, box.Z0));
            DrawRect(rect, new Color(0.85f, 0.62f, 0.2f));
            DrawRect(rect, new Color(0.15f, 0.15f, 0.15f), false, 2);
            DrawString(font, At(box.X0, box.Z) + new Vector2(2, 5), label, HorizontalAlignment.Left, -1, 15, Colors.Black);
        }
        foreach (var w in walls) DrawLine(At(w[0], w[1]), At(w[2], w[3]), new Color(0.12f, 0.12f, 0.14f), 4);
    }
}

/// <summary>A small map: places as pins, the player as a ring. North is up.</summary>
public sealed partial class PinMap(IReadOnlyList<(double X, double Y, Color Colour, string? Label)> pins, (double X, double Y) me) : Control
{
    public override Vector2 _GetMinimumSize() => new(600, 260);

    public override void _Draw()
    {
        var all = pins.Select(p => (p.X, p.Y)).Append(me).ToList();
        double minX = all.Min(p => p.X), maxX = all.Max(p => p.X), minY = all.Min(p => p.Y), maxY = all.Max(p => p.Y);
        var size = Size;
        const float margin = 24;
        var scale = Math.Min((size.X - margin * 2) / Math.Max(1, maxX - minX), (size.Y - margin * 2) / Math.Max(1, maxY - minY));
        Vector2 At(double x, double y) => new(
            (float)(size.X / 2 + (x - (minX + maxX) / 2) * scale),
            // world y grows to the south, as on screen
            (float)(size.Y / 2 + (y - (minY + maxY) / 2) * scale));

        DrawRect(new Rect2(Vector2.Zero, size), new Color(0.82f, 0.88f, 0.75f));
        foreach (var (x, y, colour, label) in pins)
        {
            var at = At(x, y);
            DrawCircle(at, 6, colour);
            DrawArc(at, 6, 0, MathF.Tau, 16, Colors.Black, 1.5f);
            if (label is not null) DrawString(UiTheme.Condensed, at + new Vector2(8, 5), label, HorizontalAlignment.Left, -1, 15, Colors.Black);
        }
        DrawArc(At(me.X, me.Y), 9, 0, MathF.Tau, 24, new Color(0.1f, 0.2f, 0.8f), 3);
    }
}

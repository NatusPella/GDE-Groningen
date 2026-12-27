using Gde.Game.Ui;
using Godot;

namespace Gde.Game.Driving;

/// <summary>
/// The wheel of actions (game/js/actionradial.js): hold the key, point with the mouse or the stick and let go. It is local; what is
/// chosen goes the same way as the key would.
/// </summary>
public partial class ActionWheel : Control
{
    private const float Radius = 190, Dead = 45, Reach = 120;

    private IReadOnlyList<(string Label, Action Do)> _items = [];
    private Vector2 _aim;

    public bool Open => Visible;
    /// <summary>The chosen wedge, or -1 while the pointer is in the middle.</summary>
    public int Selected { get; private set; } = -1;

    public override void _Ready()
    {
        Visible = false;
        MouseFilter = MouseFilterEnum.Ignore;
        SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
    }

    public void Show(IReadOnlyList<(string Label, Action Do)> items)
    {
        if (items.Count == 0) return;
        (_items, _aim, Selected, Visible) = (items, Vector2.Zero, -1, true);
        QueueRedraw();
    }

    public void Point(Vector2 motion) => Aim((_aim + motion).LimitLength(Reach));

    /// <summary>A stick: the direction counts, not how far it moved.</summary>
    public void Stick(Vector2 stick)
    {
        if (stick.Length() > 0.5f) Aim(stick.Normalized() * Reach);
    }

    private void Aim(Vector2 aim)
    {
        _aim = aim;
        var chosen = aim.Length() < Dead ? -1 : Segment(aim, _items.Count);
        if (chosen == Selected) return;
        Selected = chosen;
        QueueRedraw();
    }

    // the first wedge is on top, then clockwise
    private static int Segment(Vector2 aim, int count) =>
        (int)Math.Floor(Mathf.PosMod(Mathf.Atan2(aim.X, -aim.Y) + Mathf.Pi / count, Mathf.Tau) / (Mathf.Tau / count)) % count;

    /// <summary>Lets go: what was pointed at happens.</summary>
    public void Release()
    {
        if (!Visible) return;
        Visible = false;
        if (Selected >= 0) _items[Selected].Do();
    }

    public void Cancel() => Visible = false;

    public override void _Draw()
    {
        var middle = Size / 2;
        var font = UiTheme.Condensed;
        const int size = 22;
        DrawCircle(middle, Radius + 50, new Color(UiTheme.Ink, 0.45f));
        for (var i = 0; i < _items.Count; i++)
        {
            var angle = -Mathf.Pi / 2 + Mathf.Tau * i / _items.Count;
            var at = middle + new Vector2(Mathf.Cos(angle), Mathf.Sin(angle)) * Radius;
            var chosen = i == Selected;
            var text = _items[i].Label;
            var wide = font.GetStringSize(text, HorizontalAlignment.Left, -1, size);
            var box = new Rect2(at - wide / 2 - new Vector2(12, 8), wide + new Vector2(24, 16));
            DrawStyleBox(UiTheme.Sheet(chosen ? UiTheme.Yellow : UiTheme.Paper, chosen ? 5 : 3), box);
            DrawString(font, at + new Vector2(-wide.X / 2, wide.Y / 4), text, HorizontalAlignment.Left, -1, size, UiTheme.Ink);
        }
        DrawCircle(middle, 6, UiTheme.Paper);
    }
}

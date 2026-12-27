using Godot;

namespace Gde.Game.Ui;

/// <summary>How far something is, as a ring with an optional sign inside; never a percentage (ADR 0096).</summary>
public sealed partial class Ring : Control
{
    private float _share;
    private readonly float _thick;

    public Ring() : this(0) { }

    public Ring(double share, int size = 40, string? icon = null)
    {
        _share = (float)Math.Clamp(share, 0, 1);
        _thick = Math.Max(4, size / 8f);
        CustomMinimumSize = new Vector2(size, size);
        SizeFlagsVertical = SizeFlags.ShrinkCenter;
        MouseFilter = MouseFilterEnum.Ignore;
        if (icon is null) return;
        var sign = Icons.Picture(icon, size / 2);
        AddChild(sign);
        // the sign has no size of its own yet, so a preset would hang it by its corner
        (sign.AnchorLeft, sign.AnchorTop, sign.AnchorRight, sign.AnchorBottom) = (0.5f, 0.5f, 0.5f, 0.5f);
        var half = size / 4f;
        (sign.OffsetLeft, sign.OffsetTop, sign.OffsetRight, sign.OffsetBottom) = (-half, -half, half, half);
    }

    public override void _Draw()
    {
        var centre = Size / 2;
        var radius = Math.Min(Size.X, Size.Y) / 2 - _thick / 2;
        DrawArc(centre, radius, 0, MathF.Tau, 48, new Color(UiTheme.Ink, 0.18f), _thick, true);
        if (_share > 0) DrawArc(centre, radius, -MathF.PI / 2, -MathF.PI / 2 + MathF.Tau * _share, 48, UiTheme.Good, _thick, true);
    }
}

/// <summary>A small row of blocks, filled for what there is (health, levels); the empty ones carry the raster.</summary>
public sealed partial class Blocks : Control
{
    private const int Wide = 22, High = 26, Gap = 5;
    private readonly int _filled, _total;
    private readonly bool _low;

    public Blocks() : this(0, 0) { }

    /// <param name="low">With one block left it turns red (health).</param>
    public Blocks(int filled, int total, bool low = false)
    {
        (_filled, _total, _low) = (filled, total, low);
        CustomMinimumSize = new Vector2(total * (Wide + Gap) - Gap, High);
        SizeFlagsVertical = SizeFlags.ShrinkCenter;
        MouseFilter = MouseFilterEnum.Ignore;
        for (var i = filled; i < total; i++)
        {
            var empty = new Panel { MouseFilter = MouseFilterEnum.Ignore, Position = new Vector2(i * (Wide + Gap), 0), Size = new Vector2(Wide, High) };
            empty.AddThemeStyleboxOverride("panel", Block(UiTheme.Paper));
            UiKit.Raster(empty, 3);
            AddChild(empty);
        }
    }

    private static StyleBoxFlat Block(Color fill)
    {
        var box = new StyleBoxFlat { BgColor = fill, BorderColor = UiTheme.Ink };
        box.SetBorderWidthAll(3);
        box.SetCornerRadiusAll(5);
        return box;
    }

    public override void _Draw()
    {
        var fill = Block(_low && _filled <= 1 ? UiTheme.Bad : UiTheme.Good);
        for (var i = 0; i < Math.Min(_filled, _total); i++) DrawStyleBox(fill, new Rect2(i * (Wide + Gap), (Size.Y - High) / 2, Wide, High));
    }
}

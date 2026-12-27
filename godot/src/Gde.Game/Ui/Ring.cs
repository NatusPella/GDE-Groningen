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
        sign.SetAnchorsAndOffsetsPreset(LayoutPreset.Center, LayoutPresetMode.KeepSize);
    }

    public override void _Draw()
    {
        var centre = Size / 2;
        var radius = Math.Min(Size.X, Size.Y) / 2 - _thick / 2;
        DrawArc(centre, radius, 0, MathF.Tau, 48, new Color(UiTheme.Ink, 0.18f), _thick, true);
        if (_share > 0) DrawArc(centre, radius, -MathF.PI / 2, -MathF.PI / 2 + MathF.Tau * _share, 48, UiTheme.Good, _thick, true);
    }
}

/// <summary>A small row of blocks, filled for what there is (health, levels).</summary>
public sealed partial class Blocks : Control
{
    private const int Side = 16, Gap = 5;
    private readonly int _filled, _total;

    public Blocks() : this(0, 0) { }

    public Blocks(int filled, int total)
    {
        (_filled, _total) = (filled, total);
        CustomMinimumSize = new Vector2(total * (Side + Gap) - Gap, Side);
        SizeFlagsVertical = SizeFlags.ShrinkCenter;
        MouseFilter = MouseFilterEnum.Ignore;
    }

    public override void _Draw()
    {
        for (var i = 0; i < _total; i++)
        {
            var box = new Rect2(i * (Side + Gap), (Size.Y - Side) / 2, Side, Side);
            if (i < _filled) DrawRect(box, UiTheme.Good);
            DrawRect(box, UiTheme.Ink, false, 2);
        }
    }
}

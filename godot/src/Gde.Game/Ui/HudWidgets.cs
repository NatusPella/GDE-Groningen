using Gde.Police;
using Gde.Ui;
using Godot;

namespace Gde.Game.Ui;

/// <summary>Measures and small parts of the paper plates that only the HUD uses (hud_panel.css, version 2).</summary>
public static class HudStyle
{
    public const int Margin = 24, Gap = 8;
    /// <summary>An empty star or block: ink that is hardly there, next to its shape.</summary>
    public static readonly Color Faint = new(UiTheme.Ink, 0.28f);

    public static PanelContainer Plate(Control content, float horizontal = 12, float vertical = 4)
    {
        var card = UiTheme.Card(content);
        var box = UiTheme.Sheet(UiTheme.Paper, 4);
        (box.ContentMarginLeft, box.ContentMarginRight, box.ContentMarginTop, box.ContentMarginBottom) = (horizontal, horizontal, vertical, vertical);
        card.AddThemeStyleboxOverride("panel", box);
        card.Visible = false;
        return card;
    }

    /// <summary>A key cap with one word behind it.</summary>
    public static Control Hint(KeyHint hint)
    {
        var row = UiTheme.Row(6);
        row.MouseFilter = Control.MouseFilterEnum.Ignore;
        if (hint.Keys.Length > 0) row.AddChild(Cap(hint.Keys));
        var word = UiTheme.Label(hint.Word, UiTheme.HelpSize);
        word.SizeFlagsVertical = Control.SizeFlags.ShrinkCenter;
        row.AddChild(word);
        return row;
    }

    // lower than the cap of the menu: it sits on a plate that is itself small
    private static Control Cap(string keys)
    {
        var cap = new PanelContainer { MouseFilter = Control.MouseFilterEnum.Ignore, SizeFlagsVertical = Control.SizeFlags.ShrinkCenter };
        var box = UiTheme.Sheet(UiTheme.Paper, 2);
        (box.ContentMarginLeft, box.ContentMarginRight, box.ContentMarginTop, box.ContentMarginBottom) = (7, 7, 1, 1);
        cap.AddThemeStyleboxOverride("panel", box);
        var label = UiTheme.Label(keys, UiTheme.HelpSize, true);
        label.HorizontalAlignment = HorizontalAlignment.Center;
        label.CustomMinimumSize = new Vector2(12, 0);
        cap.AddChild(label);
        return cap;
    }

    /// <summary>Replaces the hints of a row.</summary>
    public static void Fill(Container row, IReadOnlyList<KeyHint> hints)
    {
        foreach (var child in row.GetChildren())
        {
            row.RemoveChild(child);
            child.QueueFree();
        }
        foreach (var hint in hints) row.AddChild(Hint(hint));
    }
}

/// <summary>Wanted: an eye that says whether they see you or search, and five stars (shape plus count).</summary>
public partial class WantedView : Control
{
    private const float Eye = 38, Star = 24;

    private int _stars;
    private bool _searching;

    public WantedView()
    {
        MouseFilter = MouseFilterEnum.Ignore;
        CustomMinimumSize = new Vector2(Eye + 8 + PoliceRules.MaxStars * (Star + 2), Eye);
    }

    public void Show(int stars, bool searching)
    {
        if (stars == _stars && searching == _searching) return;
        (_stars, _searching) = (stars, searching);
        QueueRedraw();
    }

    public override void _Draw()
    {
        var centre = new Vector2(Eye / 2, Eye / 2);
        // searching is a dashed edge and a closed eye, so it never hangs on the colour alone
        DrawCircle(centre, Eye / 2 - 1, _searching ? UiTheme.Paper : UiTheme.Bad);
        if (_searching)
            for (var i = 0; i < 10; i++) DrawArc(centre, Eye / 2 - 1, i * Mathf.Tau / 10, (i + 0.6f) * Mathf.Tau / 10, 6, UiTheme.Ink, 2, true);
        else DrawArc(centre, Eye / 2 - 1, 0, Mathf.Tau, 32, UiTheme.Ink, 2, true);
        HudIcons.Draw(this, _searching ? HudIcon.EyeOff : HudIcon.Eye, centre, 24, UiTheme.Ink);
        for (var i = 0; i < PoliceRules.MaxStars; i++)
        {
            var at = new Vector2(Eye + 8 + i * (Star + 2) + Star / 2, Eye / 2);
            if (i < _stars) HudIcons.Draw(this, HudIcon.StarFull, at, Star, UiTheme.Yellow);
            HudIcons.Draw(this, HudIcon.Star, at, Star, i < _stars ? UiTheme.Ink : HudStyle.Faint);
        }
    }
}

/// <summary>Health as a heart and five blocks: an empty block is an outline, one left is in the danger colour.</summary>
public partial class BlocksView : Control
{
    private const float Icon = 18, Block = 16, Total = 5;

    private int _filled = -1;

    public BlocksView()
    {
        MouseFilter = MouseFilterEnum.Ignore;
        CustomMinimumSize = new Vector2(Icon + 8 + Total * (Block + 3), 20);
    }

    public void Show(double fraction)
    {
        var filled = HudText.Blocks(fraction);
        if (filled == _filled) return;
        _filled = filled;
        QueueRedraw();
    }

    public override void _Draw()
    {
        HudIcons.Draw(this, HudIcon.Heart, new Vector2(Icon / 2, 10), Icon, _filled <= 1 ? UiTheme.Bad : UiTheme.Ink);
        for (var i = 0; i < Total; i++)
        {
            var box = new Rect2(Icon + 8 + i * (Block + 3), 2, Block, 16);
            if (i < _filled) DrawRect(box, _filled <= 1 ? UiTheme.Bad : UiTheme.Ink);
            else DrawRect(box.Grow(-1), HudStyle.Faint, false, 2);
        }
    }
}

/// <summary>Speed on a round dial: the big number and the unit under it.</summary>
public partial class SpeedView : Control
{
    private const float Side = 178;

    private readonly string _unit;
    private string _speed = "";

    public SpeedView(string unit)
    {
        _unit = unit;
        MouseFilter = MouseFilterEnum.Ignore;
        CustomMinimumSize = new Vector2(Side, Side);
        SizeFlagsHorizontal = SizeFlags.ShrinkEnd;
        Visible = false;
    }

    public void Show(int? kmh)
    {
        Visible = kmh is not null;
        var text = kmh?.ToString() ?? "";
        if (text == _speed) return;
        _speed = text;
        QueueRedraw();
    }

    public override void _Draw()
    {
        var centre = new Vector2(Side, Side) / 2;
        DrawCircle(centre + new Vector2(4, 4), Side / 2 - 2, UiTheme.Ink);
        DrawCircle(centre, Side / 2 - 2, UiTheme.Paper);
        DrawArc(centre, Side / 2 - 2, 0, Mathf.Tau, 64, UiTheme.Ink, 2, true);
        Text(UiTheme.Condensed, _speed, 62, centre.Y + 14);
        Text(UiTheme.Body, _unit, UiTheme.HelpSize, centre.Y + 40);
    }

    private void Text(Font font, string text, int size, float baseline) =>
        DrawString(font, new Vector2(0, baseline), text, HorizontalAlignment.Center, Side, size, UiTheme.Ink);
}

/// <summary>A sign on its own: "saved" says no more (ADR 0096), and a message starts with one.</summary>
public partial class SignView : Control
{
    private readonly HudIcon _icon;

    public SignView(HudIcon icon)
    {
        _icon = icon;
        MouseFilter = MouseFilterEnum.Ignore;
        CustomMinimumSize = new Vector2(24, 24);
    }

    public override void _Draw() => HudIcons.Draw(this, _icon, Size / 2, 24, UiTheme.Ink);
}

using Gde.Police;
using Gde.Ui;
using Godot;

namespace Gde.Game.Ui;

/// <summary>Measures and small parts of the paper plates that only the HUD uses (hud_panel.css, version 2).</summary>
public static class HudStyle
{
    public const int Margin = 24, Gap = 8;
    /// <summary>The plates top right: the gap between them and their inner margins (.rb).</summary>
    public const int StatusGap = 18, StatusX = 20, StatusY = 10, StatusText = 40, StatusIcon = 43;
    /// <summary>An empty star or block: ink that is hardly there, next to its shape.</summary>
    public static readonly Color Faint = new(UiTheme.Ink, 0.28f);

    public static PanelContainer Plate(Control content, float horizontal = 12, float vertical = 4)
    {
        var card = UiTheme.Card(content);
        var box = UiTheme.Sheet(UiTheme.Paper, 4);
        (box.ContentMarginLeft, box.ContentMarginRight, box.ContentMarginTop, box.ContentMarginBottom) = (horizontal, horizontal, vertical, vertical);
        UiTheme.Panel(card, box);
        card.Visible = false;
        return card;
    }

    /// <summary>A key cap with one word behind it.</summary>
    public static Control Hint(KeyHint hint, int size)
    {
        var row = UiTheme.Row(15);
        row.MouseFilter = Control.MouseFilterEnum.Ignore;
        if (hint.Keys.Length > 0) row.AddChild(UiTheme.KeyCap(hint.Keys));
        var word = UiTheme.Label(hint.Word, size, true);
        word.SizeFlagsVertical = Control.SizeFlags.ShrinkCenter;
        row.AddChild(word);
        return row;
    }

    /// <summary>Replaces the hints of a row.</summary>
    public static void Fill(Container row, IReadOnlyList<KeyHint> hints, int size = UiTheme.TextSize)
    {
        foreach (var child in row.GetChildren())
        {
            row.RemoveChild(child);
            child.QueueFree();
        }
        foreach (var hint in hints) row.AddChild(Hint(hint, size));
    }
}

/// <summary>Wanted: an eye that says whether they see you or search, and five stars (shape plus count).</summary>
public partial class WantedView : Control
{
    /// <summary>What a screen reader calls the stars, and the word for searching.</summary>
    public string Said { get; init; } = "";
    public string Searching { get; init; } = "";

    private const float Eye = 63, Star = 39;
    private static readonly Color Empty = new("b9ad8e");

    private int _stars;
    private bool _searching;

    public WantedView()
    {
        MouseFilter = MouseFilterEnum.Ignore;
        CustomMinimumSize = new Vector2(Eye + 12 + PoliceRules.MaxStars * (Star + 3), Eye);
    }

    public void Show(int stars, bool searching)
    {
        if (stars == _stars && searching == _searching) return;
        (_stars, _searching) = (stars, searching);
        AccessibilityName = $"{Said}: {stars}/{PoliceRules.MaxStars}{(searching ? ", " + Searching : "")}";
        QueueRedraw();
    }

    public override void _Draw()
    {
        var centre = new Vector2(Eye / 2, Eye / 2);
        // searching is a dashed edge and a closed eye, so it never hangs on the colour alone
        DrawCircle(centre, Eye / 2 - 2, _searching ? UiTheme.Paper : UiTheme.Alert);
        if (_searching)
            for (var i = 0; i < 10; i++) DrawArc(centre, Eye / 2 - 2, i * Mathf.Tau / 10, (i + 0.6f) * Mathf.Tau / 10, 6, UiTheme.Ink, 4, true);
        else DrawArc(centre, Eye / 2 - 2, 0, Mathf.Tau, 48, UiTheme.Ink, 4, true);
        HudIcons.Draw(this, _searching ? HudIcon.EyeOff : HudIcon.Eye, centre, 40, UiTheme.Ink);
        for (var i = 0; i < PoliceRules.MaxStars; i++)
        {
            var at = new Vector2(Eye + 12 + i * (Star + 3) + Star / 2, Eye / 2);
            if (i < _stars) HudIcons.Draw(this, HudIcon.StarFull, at, Star, UiTheme.Alert);
            HudIcons.Draw(this, HudIcon.Star, at, Star, i < _stars ? UiTheme.Ink : Empty);
        }
    }
}

/// <summary>A sign and five blocks, for health and armour: an empty block is a dotted outline.</summary>
public partial class BlocksView(HudIcon sign, Color full) : Control
{
    public string Said { get; init; } = "";

    private const float Icon = 33, Block = 22, High = 26, Gap = 5, Total = 5;

    private int _filled = -1;

    public override void _Ready()
    {
        MouseFilter = MouseFilterEnum.Ignore;
        CustomMinimumSize = new Vector2(Icon + 12 + Total * (Block + Gap) - Gap, Icon);
    }

    public void Show(double fraction)
    {
        var filled = HudText.Blocks(fraction);
        if (filled == _filled) return;
        _filled = filled;
        AccessibilityName = $"{Said}: {filled}/{(int)Total}";
        QueueRedraw();
    }

    public override void _Draw()
    {
        // one block left is the danger colour, and the count says the same without it
        var color = _filled <= 1 && sign == HudIcon.Heart ? UiTheme.Bad : full;
        HudIcons.Draw(this, sign, new Vector2(Icon / 2, Icon / 2), Icon, UiTheme.Ink);
        for (var i = 0; i < Total; i++)
        {
            var box = new Rect2(Icon + 12 + i * (Block + Gap), (Icon - High) / 2, Block, High);
            var plate = new PrintBox { BgColor = i < _filled ? color : UiTheme.Paper2, BorderColor = UiTheme.Ink };
            plate.SetBorderWidthAll(3);
            plate.SetCornerRadiusAll(5);
            DrawStyleBox(plate, box);
        }
    }
}

/// <summary>Speed on a round dial: the rev arc, the big number, the unit and the gear.</summary>
public partial class SpeedView : Control
{
    private const float Side = HudSpace.Dial, Arc = 108, Band = 20;
    // a dial of 260 degrees, open at the bottom (hud_panel.js, RPM_ARC)
    private static readonly float From = Mathf.DegToRad(140), Sweep = Mathf.DegToRad(260);
    private static readonly Color Track = new("e6dabd");

    private readonly string _unit;
    private string _speed = "";
    private int _gear = -1, _revs;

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
        AccessibilityName = $"{text} {_unit}";
        QueueRedraw();
    }

    private int _limit;
    private bool _over;

    /// <summary>The maximum speed of the road as a little round sign; 0 is no sign. Red numbers above the fine margin.</summary>
    public void Limit(int kmh, bool over)
    {
        if (kmh == _limit && over == _over) return;
        (_limit, _over) = (kmh, over);
        QueueRedraw();
    }

    public void Engine((int Gear, double Revs) engine)
    {
        var revs = (int)(engine.Revs * 50);
        if (engine.Gear == _gear && revs == _revs) return;
        (_gear, _revs) = (engine.Gear, revs);
        QueueRedraw();
    }

    /// <summary>Smaller where a short window has no room under the status corner.</summary>
    public float Across
    {
        set
        {
            if (value == CustomMinimumSize.X) return;
            CustomMinimumSize = new Vector2(value, value);
            QueueRedraw();
        }
    }

    public override void _Draw()
    {
        DrawSetTransform(Vector2.Zero, 0, Vector2.One * (CustomMinimumSize.X / Side));
        var centre = new Vector2(Side, Side) / 2;
        DrawCircle(centre + new Vector2(6, 6), Side / 2 - 3, UiTheme.Ink);
        DrawCircle(centre, Side / 2 - 3, UiTheme.Paper);
        DrawArc(centre, Side / 2 - 3, 0, Mathf.Tau, 96, UiTheme.Ink, 4, true);
        DrawArc(centre, Arc, From, From + Sweep, 96, Track, Band, true);
        if (_revs > 0) DrawArc(centre, Arc, From, From + Sweep * _revs / 50, 96, _revs >= 43 ? UiTheme.Bad : UiTheme.Green, Band, true);
        Text(UiTheme.Condensed, _speed, 93, centre.Y + 21);
        Text(UiTheme.Body, _unit, UiTheme.HelpSize, centre.Y + 54);
        if (_gear >= 0) Text(UiTheme.Condensed, _gear == 0 ? "R" : _gear.ToString(), 33, Side - 24);
        if (_limit <= 0) return;
        var sign = new Vector2(34, 34);
        DrawCircle(sign, 32, UiTheme.Danger);
        DrawCircle(sign, 25, Colors.White);
        DrawString(UiTheme.Condensed, new Vector2(2, sign.Y + 11), _limit.ToString(), HorizontalAlignment.Center, 64, 30, _over ? UiTheme.Danger : UiTheme.Ink);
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

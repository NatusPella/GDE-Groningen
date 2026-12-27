using Gde.Ui;
using Godot;

namespace Gde.Game.Ui;

/// <summary>What the goal bar says: the sign, a few words, dots per step. Direction and distance come apart.</summary>
public readonly record struct GoalView(HudIcon Icon, string Title, string Sub = "", int Done = 0, int Total = 0);

/// <summary>
/// The one goal bar on top (hud_panel.js, version 2): a yellow sign (red for the police), two to four words,
/// dots per step, and the direction with the distance.
/// </summary>
public partial class GoalBar : PanelContainer
{
    private const float SignWidth = 64, Height = 60, TurnWidth = 132, Widest = 460, Narrowest = 260;
    // what the corners and the rest of the bar take, so a long goal does not run into a card beside it
    private const float Corners = 2 * 390 + 210;

    private readonly Control _sign, _dots, _arrow;
    private readonly Label _title, _sub, _distance;
    private readonly HBoxContainer _way;
    private GoalView _view;
    private int _degrees, _metres = -1, _turnWay, _turnMetres;
    private bool _driving;
    private float _widest;

    public GoalBar()
    {
        MouseFilter = MouseFilterEnum.Ignore;
        SizeFlagsHorizontal = SizeFlags.ShrinkCenter;
        var paper = UiTheme.Sheet(UiTheme.Paper, 4);
        paper.SetContentMarginAll(2);
        AddThemeStyleboxOverride("panel", paper);
        var row = UiTheme.Row(0);
        AddChild(row);

        _sign = new Control { CustomMinimumSize = new Vector2(SignWidth, Height), MouseFilter = MouseFilterEnum.Ignore };
        _sign.Draw += DrawSign;
        row.AddChild(_sign);

        var words = UiTheme.Column(0);
        words.Alignment = BoxContainer.AlignmentMode.Center;
        words.MouseFilter = MouseFilterEnum.Ignore;
        _title = UiTheme.Label("", UiTheme.ButtonSize, true);
        _sub = UiTheme.Label("", UiTheme.HelpSize);
        words.AddChild(_title);
        words.AddChild(_sub);
        _dots = new Control { MouseFilter = MouseFilterEnum.Ignore };
        _dots.Draw += DrawDots;
        words.AddChild(_dots);
        row.AddChild(Padded(words, 14));

        _way = UiTheme.Row(4);
        _way.SizeFlagsVertical = SizeFlags.ShrinkCenter;
        _arrow = new Control { CustomMinimumSize = new Vector2(24, 24), MouseFilter = MouseFilterEnum.Ignore };
        _arrow.Draw += () =>
        {
            // walking the arrow points the way; driving the turns do that and the flag says what the metres are
            if (_driving) HudIcons.Draw(_arrow, HudIcon.Flag, new Vector2(12, 12), 24, UiTheme.Green);
            else HudIcons.Draw(_arrow, HudIcon.Pin, new Vector2(12, 12), 20, UiTheme.Green, Mathf.DegToRad(_degrees - 45));
        };
        _way.AddChild(_arrow);
        _distance = UiTheme.Label("", UiTheme.TextSize, true);
        _way.AddChild(_distance);
        row.AddChild(Padded(_way, 8));
        Visible = false;
    }

    private static MarginContainer Padded(Control content, int left)
    {
        var box = new MarginContainer { MouseFilter = MouseFilterEnum.Ignore };
        box.AddThemeConstantOverride("margin_left", left);
        box.AddThemeConstantOverride("margin_right", 6);
        box.AddChild(content);
        return box;
    }

    public void Show(in GoalView? goal)
    {
        Visible = goal is not null;
        if (goal is not { } view) return;
        var turning = _turnWay != 0 ? TurnWidth - SignWidth : 0;
        var widest = Math.Clamp(GetViewportRect().Size.X - Corners - turning, Narrowest, Widest);
        if (view == _view && widest == _widest) return;
        (_view, _widest) = (view, widest);
        // a long goal wraps instead of widening the bar over the corners
        var font = UiTheme.Condensed;
        var wide = font.GetStringSize(view.Title, HorizontalAlignment.Left, -1, UiTheme.ButtonSize).X > widest;
        _title.AutowrapMode = wide ? TextServer.AutowrapMode.WordSmart : TextServer.AutowrapMode.Off;
        _title.CustomMinimumSize = new Vector2(wide ? widest : 0, 0);
        _title.Text = view.Title;
        _sub.Text = view.Sub;
        _sub.Visible = view.Sub.Length > 0;
        _dots.Visible = view.Total > 0;
        _dots.CustomMinimumSize = new Vector2(view.Total * 14 + 4, 14);
        _dots.QueueRedraw();
        _sign.QueueRedraw();
    }

    /// <summary>While driving the sign becomes the next corner: a green box with arrow and metres.</summary>
    public void Turn(bool driving, (double Metres, int Way)? turn)
    {
        var way = _view.Icon == HudIcon.Police ? 0 : turn?.Way ?? 0;
        var metres = way == 0 ? 0 : (int)Math.Round(turn!.Value.Metres / 10) * 10;
        if (driving == _driving && way == _turnWay && metres == _turnMetres) return;
        (_driving, _turnWay, _turnMetres) = (driving, way, metres);
        _sign.CustomMinimumSize = new Vector2(way == 0 ? SignWidth : TurnWidth, Height);
        _sign.QueueRedraw();
        _arrow.QueueRedraw();
    }

    /// <summary>The arrow and the distance to the goal; nothing when there is no place to go or you are there.</summary>
    public void Point(Bearing? bearing)
    {
        _way.Visible = bearing is { Metres: > HudText.NoWay };
        if (bearing is not { } b || !_way.Visible) return;
        var degrees = HudText.ArrowDegrees(b.Arrow);
        if (degrees != _degrees)
        {
            _degrees = degrees;
            _arrow.QueueRedraw();
        }
        var metres = (int)Math.Round(b.Metres / 10) * 10;
        if (metres == _metres) return;
        _metres = metres;
        _distance.Text = UiFormat.Distance(b.Metres);
    }

    private void DrawSign()
    {
        var police = _view.Icon == HudIcon.Police;
        var fill = new StyleBoxFlat { BgColor = _turnWay != 0 ? UiTheme.Green : police ? UiTheme.Alert : UiTheme.Yellow };
        (fill.CornerRadiusTopLeft, fill.CornerRadiusBottomLeft) = (4, 4);
        _sign.DrawStyleBox(fill, new Rect2(Vector2.Zero, _sign.Size));
        _sign.DrawRect(new Rect2(_sign.Size.X - 2, 0, 2, _sign.Size.Y), UiTheme.Ink);
        if (_turnWay == 0)
        {
            HudIcons.Draw(_sign, police ? HudIcon.Run : _view.Icon, _sign.Size / 2, 38, UiTheme.Ink);
            return;
        }
        HudIcons.Draw(_sign, _turnWay < 0 ? HudIcon.TurnLeft : HudIcon.TurnRight, new Vector2(30, _sign.Size.Y / 2), 40, UiTheme.Paper);
        _sign.DrawString(UiTheme.Condensed, new Vector2(56, _sign.Size.Y / 2 + 9), UiFormat.Distance(_turnMetres),
            HorizontalAlignment.Left, -1, 26, UiTheme.Paper);
    }

    private void DrawDots()
    {
        for (var i = 0; i < _view.Total; i++)
        {
            var at = new Vector2(7 + i * 14, _dots.Size.Y / 2);
            if (i < _view.Done) _dots.DrawCircle(at, 5, UiTheme.Green);
            else if (i == _view.Done) _dots.DrawCircle(at, 5, UiTheme.Yellow);
            _dots.DrawArc(at, 5, 0, Mathf.Tau, 16, i <= _view.Done ? UiTheme.Ink : HudStyle.Faint, 2, true);
        }
    }
}

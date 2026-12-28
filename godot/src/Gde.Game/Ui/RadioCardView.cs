using Gde.Game.Audio;
using Godot;

namespace Gde.Game.Ui;

/// <summary>Name, genre, dial and record of the station this player just picked. Local: it shows nothing of others.</summary>
public partial class RadioCardView : PanelContainer
{
    private Label _eyebrow = null!, _name = null!, _genre = null!, _now = null!, _hint = null!;
    private Dial _dial = null!;
    private double _left;

    public override void _Ready()
    {
        MouseFilter = MouseFilterEnum.Ignore;
        var box = UiTheme.Sheet(UiTheme.Paper, 4);
        box.SetCornerRadiusAll(10);
        box.SetContentMarginAll(14);
        AddThemeStyleboxOverride("panel", box);
        var column = UiTheme.Column(2);
        AddChild(column);
        column.AddChild(_eyebrow = UiTheme.Label("", UiTheme.HelpSize, color: UiTheme.SoftInk));
        column.AddChild(_name = UiTheme.Label("", UiTheme.ButtonSize, true));
        column.AddChild(_genre = UiTheme.Label("", UiTheme.HelpSize));
        column.AddChild(_dial = new Dial { CustomMinimumSize = new Vector2(360, 22) });
        column.AddChild(_now = UiTheme.Label("", UiTheme.HelpSize, true));
        column.AddChild(_hint = UiTheme.Label("", UiTheme.HelpSize, color: UiTheme.SoftInk));
        (AnchorLeft, AnchorTop, AnchorRight, AnchorBottom) = (0.5f, 0, 0.5f, 0);
        GrowHorizontal = GrowDirection.Both;
        OffsetTop = 90;
        Visible = false;
    }

    public void Show(RadioCardModel model, string eyebrow, string name, string genre, string hint)
    {
        (_eyebrow.Text, _name.Text, _genre.Text, _hint.Text) = (eyebrow, name, genre, hint);
        _hint.Visible = hint.Length > 0;
        _dial.Set(model);
        _now.Text = "";
        _now.Visible = false;
        _left = RadioCards.ShowSeconds;
        Visible = true;
    }

    /// <summary>The record that started on the station; false when no card is up.</summary>
    public bool NowPlaying(string line)
    {
        if (!Visible) return false;
        _now.Text = RadioCards.Clip(line);
        _now.Visible = true;
        _left = RadioCards.Extend(_left);
        return true;
    }

    public override void _Process(double delta)
    {
        if (Visible && (_left -= delta) <= 0) Visible = false;
    }

    private partial class Dial : Control
    {
        private RadioCardModel? _model;
        private float _needle = -1;

        public void Set(RadioCardModel model)
        {
            _model = model;
            if (_needle < 0 || model.Dial is null) _needle = (float)(model.Dial ?? -1);
            QueueRedraw();
        }

        // the needle slides to the new station
        public override void _Process(double delta)
        {
            if (!IsVisibleInTree() || _model?.Dial is not { } to || Math.Abs(_needle - to) < 0.001) return;
            _needle = Mathf.Lerp(_needle, (float)to, (float)Math.Min(1, delta * 12));
            QueueRedraw();
        }

        public override void _Draw()
        {
            if (_model is null) return;
            var y = Size.Y / 2;
            DrawLine(new Vector2(0, y), new Vector2(Size.X, y), UiTheme.Ink, 2);
            foreach (var mark in _model.Marks)
                DrawLine(new Vector2((float)mark * Size.X, y - 5), new Vector2((float)mark * Size.X, y + 5), UiTheme.SoftInk, 2);
            if (_model.Dial is not null) DrawRect(new Rect2(_needle * Size.X - 3, 0, 6, Size.Y), UiTheme.Pink);
        }
    }
}

using Godot;

using Gde.Ui;

namespace Gde.Game.Ui;

/// <summary>A ring with a north mark, an arrow to the goal and the distance.</summary>
public partial class CompassView(Texts texts) : VBoxContainer
{
    private static readonly string[] Winds = ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"];
    private const float Side = 96;

    private Control _ring = null!;
    private Label _distance = null!;
    private Bearing _bearing;
    private (int Metres, int Wind) _shown = (-1, -1);

    public override void _Ready()
    {
        MouseFilter = MouseFilterEnum.Ignore;
        _ring = new Control { CustomMinimumSize = new Vector2(Side, Side), MouseFilter = MouseFilterEnum.Ignore, SizeFlagsHorizontal = SizeFlags.ShrinkCenter };
        _ring.Draw += DrawRing;
        AddChild(_ring);
        _distance = UiTheme.Label("", UiTheme.HelpSize, true, UiTheme.Paper);
        _distance.HorizontalAlignment = HorizontalAlignment.Center;
        _distance.AddThemeConstantOverride("outline_size", 6);
        _distance.AddThemeColorOverride("font_outline_color", Colors.Black);
        AddChild(_distance);
        Visible = false;
    }

    public void Point(Bearing? bearing)
    {
        Visible = bearing is not null;
        if (bearing is not { } b) return;
        _bearing = b;
        _ring.QueueRedraw();
        var shown = ((int)b.Metres, b.Wind);
        if (shown == _shown) return;
        _shown = shown;
        var far = b.Metres < 1000 ? $"{shown.Item1} m" : string.Format(System.Globalization.CultureInfo.GetCultureInfo("nl-NL"), "{0:0.0} km", b.Metres / 1000);
        _distance.Text = b.Metres < Bearing.Near ? texts[new("ui.compass.here")] : $"{far} · {texts[new("ui.compass." + Winds[b.Wind])]}";
    }

    private void DrawRing()
    {
        var centre = new Vector2(Side, Side) / 2;
        _ring.DrawCircle(centre, Side / 2 - 2, UiTheme.Paper);
        _ring.DrawArc(centre, Side / 2 - 2, 0, Mathf.Tau, 48, UiTheme.Ink, 3, true);
        var north = Vector2.Up.Rotated((float)_bearing.North);
        _ring.DrawString(GetThemeDefaultFont(), centre + north * (Side / 2 - 13) + new Vector2(-5, 5), texts[new("map.north")], fontSize: 16, modulate: UiTheme.Ink);
        if (_bearing.Metres < Bearing.Near)
        {
            _ring.DrawCircle(centre, 9, UiTheme.Green);
            return;
        }
        var ahead = Vector2.Up.Rotated((float)_bearing.Arrow);
        var side = ahead.Orthogonal();
        Vector2[] arrow = [centre + ahead * 30, centre - ahead * 16 + side * 15, centre - ahead * 6, centre - ahead * 16 - side * 15];
        _ring.DrawColoredPolygon(arrow, UiTheme.Yellow);
        _ring.DrawPolyline([.. arrow, arrow[0]], UiTheme.Ink, 3, true);
    }
}

using Gde.Core;
using Gde.Game.Ui;
using Gde.Vehicles;
using Gde.Ui;
using Godot;

namespace Gde.Game.Craft;

/// <summary>Instrument panel, artificial horizon, lesson board, lesson menu and messages for boats, aircraft and balloon.</summary>
public partial class CraftHud : CanvasLayer
{
    private readonly Texts _texts;
    private Label _panel = null!, _warning = null!, _board = null!, _message = null!, _prompt = null!, _help = null!, _menu = null!;
    private Horizon _horizon = null!;
    private double _messageTime;

    public CraftHud() : this(Texts.Load()) { }

    public CraftHud(Texts texts) => _texts = texts;

    private sealed partial class Horizon : Control
    {
        public float Pitch, Roll;

        public override void _Draw()
        {
            var r = Size.X / 2;
            var centre = Size / 2;
            DrawCircle(centre, r, new Color(0.25f, 0.55f, 0.85f));
            var normal = new Vector2(Mathf.Sin(Roll), Mathf.Cos(Roll));
            // the ground: the part of the dial below the horizon line
            var offset = Math.Clamp(Pitch * r * 1.6f, -r * 0.95f, r * 0.95f);
            var middle = Mathf.Atan2(normal.Y, normal.X);
            var half = Mathf.Acos(offset / r);
            var points = new Vector2[25];
            for (var i = 0; i < points.Length; i++)
            {
                var a = middle - half + 2 * half * i / (points.Length - 1);
                points[i] = centre + new Vector2(Mathf.Cos(a), Mathf.Sin(a)) * r;
            }
            DrawColoredPolygon(points, new Color(0.45f, 0.32f, 0.18f));
            DrawLine(points[0], points[^1], Colors.White, 2);
            DrawLine(centre - new Vector2(r * 0.5f, 0), centre - new Vector2(r * 0.15f, 0), Colors.Yellow, 4);
            DrawLine(centre + new Vector2(r * 0.15f, 0), centre + new Vector2(r * 0.5f, 0), Colors.Yellow, 4);
            DrawCircle(centre, 3, Colors.Yellow);
            DrawArc(centre, r, 0, Mathf.Tau, 48, Colors.Black, 3);
        }
    }

    public override void _Ready()
    {
        var root = new Control { MouseFilter = Control.MouseFilterEnum.Ignore };
        root.SetAnchorsPreset(Control.LayoutPreset.FullRect);
        AddChild(root);
        Ui.SafeArea.Keep(root, Ui.Inset.Hud);
        _panel = Text(root, 24, 0.74f, 0.55f, 0.98f, 0.82f, HorizontalAlignment.Right);
        _warning = Text(root, 32, 0.2f, 0.14f, 0.8f, 0.22f, HorizontalAlignment.Center);
        _warning.AddThemeColorOverride("font_color", new Color(1f, 0.45f, 0.3f));
        _board = Text(root, 22, 0.02f, 0.34f, 0.34f, 0.64f, HorizontalAlignment.Left);
        _message = Text(root, 28, 0.15f, 0.22f, 0.85f, 0.32f, HorizontalAlignment.Center);
        _prompt = Text(root, 30, 0.2f, 0.8f, 0.8f, 0.86f, HorizontalAlignment.Center);
        _help = Text(root, 18, 0.02f, 0.93f, 0.7f, 0.99f, HorizontalAlignment.Left);
        _menu = Text(root, 22, 0.28f, 0.1f, 0.72f, 0.92f, HorizontalAlignment.Left);
        // the lines of boat and aircraft share the places of the HUD, so they stack instead of overlapping
        if (Ui.UiZones.Adopt(_warning, Ui.UiZone.Top, Ui.UiTheme.ButtonSize)) _warning.AddThemeColorOverride("font_color", new Color(0.7f, 0.15f, 0.05f));
        Ui.UiZones.Adopt(_message, Ui.UiZone.Top, Ui.UiTheme.ButtonSize);
        Ui.UiZones.Adopt(_prompt, Ui.UiZone.Bottom);
        _horizon = new Horizon { Visible = false, MouseFilter = Control.MouseFilterEnum.Ignore };
        (_horizon.AnchorLeft, _horizon.AnchorTop, _horizon.AnchorRight, _horizon.AnchorBottom) = (0.5f, 1, 0.5f, 1);
        (_horizon.OffsetLeft, _horizon.OffsetTop, _horizon.OffsetRight, _horizon.OffsetBottom) = (-80, -270, 80, -110);
        root.AddChild(_horizon);
    }

    private static Label Text(Control root, int size, float left, float top, float right, float bottom, HorizontalAlignment align)
    {
        var label = new Label { HorizontalAlignment = align, AutowrapMode = TextServer.AutowrapMode.WordSmart };
        label.AddThemeFontSizeOverride("font_size", size);
        label.ThemeTypeVariation = "WorldLabel";
        root.AddChild(label);
        (label.AnchorLeft, label.AnchorTop, label.AnchorRight, label.AnchorBottom) = (left, top, right, bottom);
        return label;
    }

    public string Format(string key, params object[] values) => string.Format(_texts[new TextKey(key)], values);

    public string this[TextKey key] => _texts[key];

    public void Say(TextKey key, long value = 0)
    {
        _message.Text = string.Format(_texts[key], value);
        _messageTime = 4;
    }

    public void Instruments(in Instruments? reading)
    {
        _horizon.Visible = reading is { Family: VehicleFamily.Plane or VehicleFamily.Helicopter };
        if (reading is not { } i)
        {
            _panel.Text = _warning.Text = _help.Text = "";
            return;
        }
        var lines = new List<string> { Format("craft.hud.speed", i.Speed), Format("craft.hud.heading", i.Heading) };
        if (i.Family != VehicleFamily.Boat)
        {
            lines.Add(Format("craft.hud.altitude", i.Altitude));
            lines.Add(Format("craft.hud.climb", i.Climb.ToString("+0.0;-0.0;0.0")));
        }
        if (i.Family == VehicleFamily.Plane)
        {
            lines.Add(Format("craft.hud.throttle", HudText.BlockText(i.Throttle / 100.0)));
            lines.Add(Format("craft.hud.flaps", i.Flaps));
            lines.Add(this[i.GearDown ? new TextKey("craft.hud.gear_down") : new TextKey("craft.hud.gear_up")]);
        }
        if (i.Family == VehicleFamily.Helicopter) lines.Add(Format("craft.hud.rotor", HudText.BlockText(i.Rotor / 100.0)));
        _panel.Text = string.Join("\n", lines);
        _warning.Text = i.Warning is { } w ? this[w] : "";
        _help.Text = this[i.Family switch
        {
            VehicleFamily.Plane => new TextKey("craft.help.plane"),
            VehicleFamily.Helicopter => new TextKey("craft.help.helicopter"),
            _ => new TextKey("craft.help.boat"),
        }];
        (_horizon.Pitch, _horizon.Roll) = ((float)i.Pitch, (float)i.Roll);
        _horizon.QueueRedraw();
    }

    public void Balloon(Balloon b)
    {
        _horizon.Visible = false;
        _panel.Text = string.Join("\n", Format("craft.hud.altitude", Math.Round(b.Altitude)), Format("craft.hud.climb", b.Vz.ToString("+0.0;-0.0;0.0")),
            Format("craft.hud.speed", Math.Round(Math.Sqrt(b.Vx * b.Vx + b.Vy * b.Vy) * 3.6)), Format("craft.hud.fuel", HudText.BlockText(b.Fuel)));
        _warning.Text = b.Fuel < 0.15 ? this[new TextKey("craft.warn.fuel")] : "";
        _help.Text = this[new TextKey("craft.balloon.keys")];
    }

    public void Board(Lesson? lesson, double x, double y)
    {
        if (lesson is null) { _board.Text = ""; return; }
        var lines = new List<string> { this[lesson.Def.Title], this[lesson.Def.Intro] };
        if (lesson.Total > 0) lines.Add(Format("craft.board.progress", lesson.Good, lesson.Total));
        lines.Add(Format("craft.board.time", Math.Max(0, Math.Round(lesson.Def.Time - lesson.Time))));
        if (lesson.Target() is var (tx, ty, _))
            lines.Add(Format("craft.board.distance", Math.Round(Math.Sqrt((tx - x) * (tx - x) + (ty - y) * (ty - y)))) + " · "
                + Format("craft.hud.heading", Compass.Degrees(Math.Atan2(ty - y, tx - x))));
        _board.Text = string.Join("\n", lines);
    }

    public void Duty(FlightDutyLeg leg, double x, double y)
    {
        var lines = new List<string>
        {
            this[new TextKey("craft.duty.title")],
            Format("craft.duty.route", this[leg.From], this[leg.To]),
            leg.Index < leg.Count - 1 ? Format("craft.duty.gate", leg.Index + 1, leg.Count - 1, leg.Height) : this[new TextKey("craft.duty.land")],
            Format("craft.board.distance", Math.Round(Math.Sqrt((leg.X - x) * (leg.X - x) + (leg.Y - y) * (leg.Y - y)))) + " · "
                + Format("craft.hud.heading", Compass.Degrees(Math.Atan2(leg.Y - y, leg.X - x))),
            this[new TextKey("craft.duty.help")],
        };
        _board.Text = string.Join("\n", lines);
    }

    public void Prompt(TextKey? key) => _prompt.Text = key is { } k ? this[k] : "";

    public void Menu(CraftData? data, Func<string, int>? medal, int cursor)
    {
        if (data is null) { _menu.Text = ""; return; }
        var lines = new List<string> { this[new TextKey("craft.school.title")], this[new TextKey("craft.school.welcome")], "" };
        // a window of the list around the cursor
        var first = Math.Clamp(cursor - 6, 0, Math.Max(0, data.Lessons.Length - 13));
        for (var i = first; i < Math.Min(data.Lessons.Length, first + 13); i++)
        {
            var l = data.Lessons[i];
            var aircraft = this[l.Aircraft == Aircraft.Plane ? new TextKey("craft.school.plane") : new TextKey("craft.school.helicopter")];
            var got = medal!(l.Id);
            lines.Add($"{(i == cursor ? "> " : "   ")}{aircraft}: {this[l.Title]}{(got > 0 ? " · " + this[new TextKey($"craft.medal.{got}")] : "")}");
        }
        lines.Add("");
        lines.Add(this[new TextKey("craft.school.menu_help")]);
        _menu.Text = string.Join("\n", lines);
    }

    public override void _Process(double delta)
    {
        if (_messageTime <= 0) return;
        _messageTime -= delta;
        if (_messageTime <= 0) _message.Text = "";
    }
}

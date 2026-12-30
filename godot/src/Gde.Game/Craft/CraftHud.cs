using Gde.Aviation;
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
    private Label _card = null!, _guide = null!, _damage = null!, _lights = null!;
    private Silhouette _shape = null!;
    private double _cardTime;
    private Horizon _horizon = null!;
    private double _messageTime;
    private string _hint = "";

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
        UiTheme.Tint(_warning, "font_color", Ui.UiTheme.Bad);
        _board = Text(root, 22, 0.02f, 0.34f, 0.34f, 0.64f, HorizontalAlignment.Left);
        _message = Text(root, 28, 0.15f, 0.22f, 0.85f, 0.32f, HorizontalAlignment.Center);
        _prompt = Text(root, 30, 0.2f, 0.8f, 0.8f, 0.86f, HorizontalAlignment.Center);
        _help = Text(root, 18, 0.02f, 0.93f, 0.7f, 0.99f, HorizontalAlignment.Left);
        _menu = Text(root, 22, 0.28f, 0.1f, 0.72f, 0.92f, HorizontalAlignment.Left);
        _card = Text(root, 22, 0.3f, 0.36f, 0.7f, 0.62f, HorizontalAlignment.Center);
        _guide = Text(root, 22, 0.2f, 0.12f, 0.8f, 0.2f, HorizontalAlignment.Center);
        _damage = Text(root, 18, 0.74f, 0.47f, 0.98f, 0.54f, HorizontalAlignment.Right);
        _lights = Text(root, 18, 0.74f, 0.31f, 0.98f, 0.35f, HorizontalAlignment.Right);
        _shape = new Silhouette { Visible = false, MouseFilter = Control.MouseFilterEnum.Ignore };
        (_shape.AnchorLeft, _shape.AnchorTop, _shape.AnchorRight, _shape.AnchorBottom) = (0.98f, 0.36f, 0.98f, 0.36f);
        (_shape.OffsetLeft, _shape.OffsetTop, _shape.OffsetRight, _shape.OffsetBottom) = (-160, 0, 0, 96);
        root.AddChild(_shape);
        // the lines of boat and aircraft share the places of the HUD, so they stack instead of overlapping
        if (Ui.UiZones.Adopt(_warning, Ui.UiZone.Top, Ui.UiTheme.ButtonSize)) UiTheme.Tint(_warning, "font_color", Ui.UiTheme.Bad);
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
        UiTheme.SetSize(label, size);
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

    public void Instruments(in Instruments? reading, bool flying = true)
    {
        _horizon.Visible = reading is { Family: VehicleFamily.Plane or VehicleFamily.Helicopter };
        if (reading is not { } i)
        {
            _panel.Text = _warning.Text = _help.Text = _hint = "";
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
        _hint = i.Hint is { } advice ? this[advice] : "";
        _help.Text = this[i.Keys ?? i.Family switch
        {
            VehicleFamily.Plane => new TextKey("craft.help.plane"),
            VehicleFamily.Helicopter => new TextKey("craft.help.helicopter"),
            _ => new TextKey("craft.help.boat"),
        }];
        // whoever rides along has no controls
        if (i.Keys is not null && !flying) _help.Text = this[new TextKey("craft.help.airliner_seat")];
        if (!flying) _hint = "";
        (_horizon.Pitch, _horizon.Roll) = ((float)i.Pitch, (float)i.Roll);
        _horizon.QueueRedraw();
    }

    public void Balloon(Balloon b)
    {
        _horizon.Visible = false;
        _panel.Text = string.Join("\n", Format("craft.hud.altitude", Math.Round(b.Altitude)), Format("craft.hud.climb", b.Vz.ToString("+0.0;-0.0;0.0")),
            Format("craft.hud.speed", Math.Round(Math.Sqrt(b.Vx * b.Vx + b.Vy * b.Vy) * 3.6)), Format("craft.hud.fuel", HudText.BlockText(b.Fuel)));
        if (b.Passenger is not null) _panel.Text += "\n" + this[new TextKey("craft.hud.passenger")];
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

    public void HeliRun(Gde.Aviation.HeliRunState run, double x, double y, Gde.Vehicles.Vehicle? flown)
    {
        var lines = new List<string> { this[new TextKey($"heli.run.{run.Variant}.title")] };
        lines.Add(run.Leg switch
        {
            Gde.Aviation.HeliLegKind.Rings => Format("heli.hud.rings", Math.Min(run.Count, run.Index + 1), run.Count, run.Hit),
            Gde.Aviation.HeliLegKind.Hold => Format("heli.hud.hold", HudText.BlockText(run.Progress)),
            Gde.Aviation.HeliLegKind.Catch => Format("heli.hud.catch", HudText.BlockText(run.Progress)),
            _ => this[new TextKey("heli.hud.pad")],
        });
        lines.Add(Format("craft.board.distance", Math.Round(Math.Sqrt((run.X - x) * (run.X - x) + (run.Y - y) * (run.Y - y)))) + " · "
            + Format("heli.hud.height", Math.Round(run.Z)));
        if (run.TimeLeft > 0) lines.Add(Format("heli.hud.time", Math.Ceiling(run.TimeLeft)));
        lines.Add(Format("heli.hud.score", run.Score));
        if (run.Leg == Gde.Aviation.HeliLegKind.Pad && flown is { OnGround: false })
        {
            var advice = Gde.Ui.LandingGuide.Advice(Math.Sqrt((run.X - x) * (run.X - x) + (run.Y - y) * (run.Y - y)), flown.Z - run.Z,
                Math.Sqrt(flown.DriftX * flown.DriftX + flown.DriftY * flown.DriftY), -flown.VerticalSpeed);
            lines.Add(this[new TextKey($"heli.land.{advice}")]);
        }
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

    /// <summary>The damage silhouette (only while something is wrong) and the lamp row.</summary>
    public void AircraftState(Vehicle? v, AviationSystem aviation, double night)
    {
        var zones = v is null ? null : aviation.ZonesOf(v.Id);
        _shape.Visible = zones is { Any: true };
        if (_shape.Visible)
        {
            _shape.Zones = zones;
            _shape.QueueRedraw();
        }
        _damage.Text = zones is { Any: true } ? Format("aviation.damage.hint", this[new TextKey("aviation.damage." + zones.Worst.ToString().ToLowerInvariant())]) : "";
        if (v is null) { _lights.Text = ""; return; }
        var on = AircraftLights.State(aviation.LightsOf(v, night));
        _lights.Text = (on.Nav ? "● " : "○ ") + this[new TextKey("aviation.light.nav")] + "   "
            + (on.Landing ? "● " : "○ ") + this[new TextKey("aviation.light.landing")];
    }

    public void Guide(Vehicle? v, WorldPos? goal, FlightDutyLeg? leg)
    {
        // without a waypoint the line says what to do next
        if (v is null || goal is not { } to) { _guide.Text = _hint; return; }
        double? altitude = leg is { Height: > 0 } ? leg.Height : null;
        var g = AirGuide.To(v.X, v.Y, v.Z, v.Heading, v.Speed, to.X, to.Y, altitude);
        var side = this[new TextKey("aviation.guide." + g.Side.ToString().ToLowerInvariant())];
        var distance = g.Distance < 1000 ? Format("aviation.guide.metres", Math.Max(10, Math.Round(g.Distance / 10) * 10))
            : Format("aviation.guide.kilometres", Comma(g.Distance / 1000));
        var line = Format("aviation.guide.sub", g.Bearing.ToString("000"), distance, g.Minutes);
        if (altitude is { } a)
            line += " · " + (Math.Abs(g.Climb) <= AirGuide.AltitudeBand ? this[new TextKey("aviation.guide.level")]
                : Format(g.Climb > 0 ? "aviation.guide.climb" : "aviation.guide.descend", a));
        _guide.Text = side + "\n" + line;
    }

    private static string Comma(double v) => v.ToString("0.0", System.Globalization.CultureInfo.InvariantCulture).Replace('.', ',');

    public void Landing(LandingGraded g)
    {
        var r = g.Grade;
        var field = this[new TextKey("craft.duty.field." + g.Field)];
        double off = Math.Round(Math.Abs(r.Distance)), side = Math.Round(Math.Abs(r.Line));
        var body = new List<string>
        {
            Format("aviation.land.figures", Comma(r.Sink), r.Kmh),
            off < 10 ? this[new TextKey("aviation.land.aim")] : Format(r.Distance < 0 ? "aviation.land.short" : "aviation.land.long", off),
            side < 2 ? this[new TextKey("aviation.land.centre")] : Format("aviation.land.beside", side),
        };
        if (g.NewBest) body.Add(g.Previous <= 0 ? this[new TextKey("aviation.land.first")] : Format("aviation.land.record", field, Comma(g.Previous)));
        var met = new List<string>();
        for (var i = 0; i < LandingGrading.ChallengeIds.Length; i++)
        {
            if ((g.Met & 1 << i) == 0) continue;
            var name = this[new TextKey("aviation.challenge." + LandingGrading.ChallengeIds[i])];
            met.Add((g.New & 1 << i) != 0 ? Format("aviation.land.new", name) : name);
        }
        if (met.Count > 0) body.Add(Format("aviation.land.challenges", string.Join(", ", met)));
        _card.Text = string.Join("\n", Format("aviation.land.kicker", field),
            Format("aviation.land.title", Comma(r.Mark), this[new TextKey("aviation.land." + r.Word)]), string.Join(" ", body));
        _cardTime = 6;
    }

    public void Exam(ExamJudged x)
    {
        var faults = new List<string>();
        for (var bit = 1; bit <= (int)ExamFault.NoMedal; bit *= 2)
            if ((x.Faults & bit) != 0) faults.Add(this[new TextKey("aviation.exam.fault." + bit)]);
        _card.Text = x.Faults == 0 ? this[new TextKey("aviation.exam.passed")] : Format("aviation.exam.failed", string.Join("; ", faults));
        _cardTime = 8;
    }

    // the aircraft from above, nose to the right, with a dot per zone
    private sealed partial class Silhouette : Control
    {
        public AirZones? Zones;

        private static Vector2 Spot(AirZone z, bool heli) => (heli, z) switch
        {
            (true, AirZone.Rotor) => new(50, 10), (true, AirZone.TailRotor) => new(12, 28), (true, AirZone.Motor) => new(62, 30),
            (true, _) => new(44, 38), (_, AirZone.Motor) => new(88, 30), (_, AirZone.WingLeft) => new(46, 10),
            (_, AirZone.WingRight) => new(46, 50), (_, AirZone.Tail) => new(10, 30), (_, AirZone.Gear) => new(62, 44), _ => new(52, 30),
        };

        public override void _Draw()
        {
            if (Zones is not { } zones) return;
            var scale = Size.X / 100;
            DrawRect(new Rect2(Vector2.Zero, Size), new Color(0.05f, 0.06f, 0.08f, 0.65f));
            var body = new Color(0.95f, 0.93f, 0.85f, 0.25f);
            DrawLine(new Vector2(8, 30) * scale, new Vector2(94, 30) * scale, body, 6 * scale);
            if (!zones.Helicopter) DrawLine(new Vector2(52, 6) * scale, new Vector2(52, 54) * scale, body, 6 * scale);
            foreach (var z in zones.Zones)
            {
                var state = AirZones.StateOf(zones[z]);
                var colour = state switch
                {
                    ZoneState.Whole => new Color(0.45f, 0.85f, 0.4f), ZoneState.Yellow => new Color(1f, 0.8f, 0.15f), _ => new Color(0.9f, 0.2f, 0.15f),
                };
                var at = Spot(z, zones.Helicopter) * scale;
                var r = (state == ZoneState.Whole ? 4 : 6) * scale;
                DrawCircle(at, r, colour);
                // a lost zone is crossed out, so it reads without colour too
                if (state != ZoneState.Gone) continue;
                DrawLine(at - new Vector2(r, r), at + new Vector2(r, r), Colors.White, 2);
                DrawLine(at - new Vector2(r, -r), at + new Vector2(r, -r), Colors.White, 2);
            }
        }
    }

    public override void _Process(double delta)
    {
        if (_cardTime > 0 && (_cardTime -= delta) <= 0) _card.Text = "";
        if (_messageTime <= 0) return;
        _messageTime -= delta;
        if (_messageTime <= 0) _message.Text = "";
    }
}

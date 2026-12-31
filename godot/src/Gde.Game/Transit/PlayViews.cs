using Gde.Core;
using Gde.Game.Controls;
using Gde.Game.Craft;
using Gde.Game.Ui;
using Gde.SideJobs;
using Texts = Gde.Game.Ui.Texts;
using Gde.Transit;
using Godot;

namespace Gde.Game.Transit;

/// <summary>
/// The screen side of driving a train, gliding, the pigeon and the tower: the prompt, the keys, the instruments, and
/// for the glider and the pigeon their own model and camera.
/// </summary>
public sealed partial class PlayViews(GameSession session, Texts texts, Func<PlayerId> me, Action<ICommand> send) : Node3D
{
    private PanelContainer _prompt = null!;
    private Label _info = null!;
    private Camera3D _camera = null!;
    private Camera3D? _before;
    private Node3D _glider = null!, _bird = null!;
    private PigeonScene _pigeons = null!;
    private int _lever;
    private readonly Gde.Ui.CabLever _cabLever = new();
    private bool _prompting, _onFoot, _blocked, _driving;
    private string _line = "";
    private double _lineLeft;
    private WorldPos _at;

    /// <summary>Something here moves the player, so walking keys must not.</summary>
    public bool Flying => session.Craft.Gliders.Of(me()) is not null || session.Craft.Pigeons.Of(me()) is not null;

    /// <summary>In the cab of a train, or on a service of one's own.</summary>
    public bool Cab => _driving;

    private bool Controlling => Flying || session.Craft.Atc.Of(me()) is not null;

    private string T(string key, params object[] args) => string.Format(texts[new TextKey(key)], args);

    public override void _Ready()
    {
        var layer = new CanvasLayer { Layer = 3 };
        AddChild(layer);
        var root = new Control { MouseFilter = Control.MouseFilterEnum.Ignore };
        root.SetAnchorsPreset(Control.LayoutPreset.FullRect);
        layer.AddChild(root);
        root.AddChild(_prompt = Prompt());
        root.AddChild(_info = Banner(Control.LayoutPreset.CenterTop, 70));
        AddChild(_pigeons = new PigeonScene(session, texts));
        AddChild(_camera = new Camera3D { Near = 0.2f, Far = 32000, Fov = 70 });
        AddChild(_glider = Glider());
        AddChild(_bird = Model(new Color(0.55f, 0.57f, 0.62f), (new Vector3(0.16f, 0.16f, 0.36f), Vector3.Zero), (new Vector3(0.62f, 0.03f, 0.14f), new Vector3(0, 0.05f, 0)),
            (new Vector3(0.1f, 0.1f, 0.1f), new Vector3(0, 0.1f, -0.22f))));
    }

    private static Node3D Glider()
    {
        var node = new Node3D { Visible = false };
        // the model looks the other way than the flight of Fly
        var model = new MeshInstance3D { Mesh = VehicleModels.Models.Extra("zweefvliegtuig"), Rotation = new Vector3(0, Mathf.Pi, 0) };
        VehicleModels.Models.Apply(model, VehicleModels.Models.DefaultGlider);
        node.AddChild(model);
        return node;
    }

    private static Node3D Model(Color color, params (Vector3 Size, Vector3 At)[] boxes)
    {
        var node = new Node3D { Visible = false };
        var material = new StandardMaterial3D { AlbedoColor = color };
        foreach (var (size, at) in boxes) node.AddChild(new MeshInstance3D { Mesh = new BoxMesh { Size = size }, Position = at, MaterialOverride = material });
        return node;
    }

    private static Label Banner(Control.LayoutPreset preset, float top)
    {
        var label = new Label { HorizontalAlignment = HorizontalAlignment.Center, Visible = false, MouseFilter = Control.MouseFilterEnum.Ignore };
        label.ThemeTypeVariation = "WorldLabel";
        label.SetAnchorsAndOffsetsPreset(preset);
        label.GrowHorizontal = Control.GrowDirection.Both;
        label.OffsetTop = label.OffsetBottom = top;
        return label;
    }

    // "E - ..." is a key cap with its word on a paper plate
    private PanelContainer Prompt()
    {
        var row = UiTheme.Row(12);
        var plate = HudStyle.Plate(row, 18, 9);
        plate.Theme = UiTheme.Theme;
        plate.Visible = false;
        plate.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.CenterBottom);
        (plate.GrowHorizontal, plate.GrowVertical) = (Control.GrowDirection.Both, Control.GrowDirection.Begin);
        plate.OffsetTop = plate.OffsetBottom = -190;
        return plate;
    }

    private static void Say(PanelContainer plate, string? text)
    {
        plate.Visible = text is not null;
        var row = plate.GetChild<HBoxContainer>(0);
        if (text is null || row.HasMeta("said") && row.GetMeta("said").AsString() == text) return;
        row.SetMeta("said", text);
        foreach (var child in row.GetChildren())
        {
            row.RemoveChild(child);
            child.QueueFree();
        }
        var parts = text.Split(" - ", 2);
        if (parts.Length > 1) row.AddChild(UiTheme.KeyCap(parts[0]));
        row.AddChild(UiTheme.Label(parts[^1], UiTheme.TileSize, true));
    }

    private static void Say(Label label, string? text)
    {
        label.Visible = text is not null;
        if (text is not null) label.Text = text;
    }

    public override void _UnhandledInput(InputEvent happened)
    {
        if (happened is InputEventKey { Echo: true } || _blocked || !_onFoot && !Controlling && !_driving) return;
        var (id, input) = (me(), GameInput.Shared);
        bool Is(string action) => input.Pressed(happened, action);
        var interact = Is("foot_interact");
        if (session.Craft.Atc.Of(id) is not null)
        {
            if (Is("choose_1")) send(new AtcAnswer(id, true));
            else if (Is("choose_2")) send(new AtcAnswer(id, false));
            else if (Is("duty_stop") || Is("minigame_quit")) send(new AtcStart(id, false));
            else if (!interact) return;
        }
        else if (session.Craft.Pigeons.Of(id) is not null)
        {
            if (Is("duty_stop") || Is("minigame_quit")) send(new PigeonMode(id, false));
            else if (!interact) return;
        }
        else if (session.Craft.Gliders.Of(id) is not null)
        {
            if (!interact) return;
            send(new LeaveGlider(id));
        }
        else if (session.Machinist is not null && _driving)
        {
            if (Is("service_start")) send(new StartServiceCommand(id));
            else if (Is("service_doors")) send(new ServiceDoorsCommand(id));
            else if (Is("service_ticket")) send(new ServiceTicketCommand(id));
            else if (Is("choose_1")) send(new ServiceChoiceCommand(id, 0));
            else if (Is("choose_2")) send(new ServiceChoiceCommand(id, 1));
            else if (Is("service_stop")) send(new StopServiceCommand(id));
            else return;
        }
        else if (Is("service_ticket") && session.Trains?.Rider(id) is not null) send(new ServiceTicketCommand(id));
        else if (!_prompting) return;
        else if (Is("foot_use") && session.Trains?.CabNear(_at) is { } train) send(new DriveTrainCommand(id, train));
        else if (interact && session.Craft.Gliders.Near(_at.X, _at.Y)) send(new BoardGlider(id));
        else if (interact && PigeonSystem.AtSpot(_at.X, _at.Y)) send(new PigeonMode(id, true));
        else if (interact && session.Craft.Atc.AtDesk(_at.X, _at.Y)) send(new AtcStart(id, true));
        else return;
        GetViewport().SetInputAsHandled();
    }

    // the glider or the pigeon of this player between its last two ticks
    private readonly Driving.TickPose _flown = new();
    private double _blend;
    private Vector3 _wantedBefore;

    /// <summary>After every tick.</summary>
    public void Tick()
    {
        var id = me();
        if (session.Craft.Gliders.Of(id) is { } glider)
            _flown.Tick(1, new(glider.X, glider.Y, session.World.GroundHeight(glider.X, glider.Y) + glider.Altitude + 1.2, glider.Heading));
        else if (session.Craft.Pigeons.Of(id) is { } bird)
            _flown.Tick(2, new(bird.X, bird.Y, session.World.GroundHeight(bird.X, bird.Y) + bird.Altitude, bird.Heading));
        else _flown.Reset();
    }

    /// <summary>The words of the spot the player stands at, for the prompt in the world.</summary>
    public string? Offer { get; private set; }

    public void Update(WorldPos at, bool onFoot, bool blocked, double originX, double originY, double delta, double blend = 1)
    {
        (_at, _onFoot, _blocked) = (at, onFoot && !blocked, blocked);
        _blend = blend;
        var id = me();
        var input = GameInput.Shared;
        double Axis(string plus, string minus) => input.Strength(plus) - input.Strength(minus);
        var glider = session.Craft.Gliders.Of(id);
        var bird = session.Craft.Pigeons.Of(id);
        var atc = session.Craft.Atc.Of(id);
        var speed = session.Trains?.Driving(id);
        var service = session.Machinist?.Describe(id);
        _driving = speed is not null || service is not null;
        _lineLeft -= delta;

        // during a game of its own nothing else asks for a key
        _prompting = _onFoot && !Controlling && speed is null && session.Activities.RunOf(id) is null;
        var offer = !_prompting ? null
            : session.Trains?.CabNear(at) is not null ? T("transit.train.take_prompt")
            : session.Craft.Gliders.Near(at.X, at.Y) ? T("transit.glider.prompt")
            : PigeonSystem.AtSpot(at.X, at.Y) ? T("transit.pigeon.prompt")
            : session.Craft.Atc.AtDesk(at.X, at.Y) ? T("transit.atc.prompt")
            : null;
        Offer = offer;
        Say(_prompt, Gde.Game.Interaction.PromptStyle.InWorld ? null : offer);

        if (speed is { } metres)
        {
            var lever = _cabLever.Step(delta, input.Strength("vehicle_gas") > 0.2, input.Strength("vehicle_brake") > 0.2);
            if (lever != _lever) send(new ThrottleCommand(id, _lever = lever));
            Say(_info, T("transit.train.speed", (int)Math.Round(metres * 3.6),
                lever > 0 ? $"{T("transit.train.power")} {lever}" : lever < 0 ? $"{T("transit.train.braking")} {-lever}" : T("transit.train.coast"))
                + "\n" + Board(service));
        }
        else
        {
            _lever = 0;
            _cabLever.Reset();
        }

        if (glider is not null)
        {
            send(new GliderControl(id, Axis("air_right", "air_left"), Axis("air_back", "air_forward")));
            var ground = session.World.GroundHeight(glider.X, glider.Y);
            Fly(1, _glider, new(glider.X, glider.Y, ground + glider.Altitude + 1.2, glider.Heading), (float)(-glider.Turn * 0.4), 18, 5, originX, originY, delta);
            Say(_info, T("transit.glider.hud", (int)glider.Altitude, (int)(glider.Speed * 3.6), (-glider.Sink).ToString("0.0", Gde.Core.DutchCulture.Culture)));
        }
        else if (bird is not null)
        {
            var drop = input.Strength("foot_use") > 0.5;
            send(new PigeonControl(id, Axis("air_right", "air_left"), input.Strength("air_up") - input.Strength("air_down"), drop));
            var ground = session.World.GroundHeight(bird.X, bird.Y);
            Fly(2, _bird, new(bird.X, bird.Y, ground + bird.Altitude, bird.Heading), (float)(-bird.Turn * 0.6), 2.2f, 0.7f, originX, originY, delta);
            Say(_info, T("transit.pigeon.hud", bird.Score, (int)bird.Altitude, bird.Fries) + "\n" + _pigeons.Lines(bird));
        }
        else if (atc is not null)
            Say(_info, string.Join("\n", T("transit.atc.title", atc.Done + 1, AtcSystem.Requests, atc.Good), T($"transit.atc.{atc.Ask}", atc.Callsign),
                atc.Busy > 0 ? T("transit.atc.busy", (int)Math.Ceiling(atc.Busy)) : T("transit.atc.free"), T("transit.atc.help")));
        // a conductor without a service of their own still gets the call to sell tickets
        else if (speed is null) Say(_info, service is not null ? Board(service) : _lineLeft > 0 ? _line : null);

        _pigeons.Update(id, at, originX, originY);
        _glider.Visible = glider is not null;
        _bird.Visible = bird is not null;
        if (!Flying && _before is not null)
        {
            _before.MakeCurrent();
            _before = null;
        }
    }

    /// <summary>A line of the running service, under the speed.</summary>
    public void Handle(IEvent happened)
    {
        if (happened is MachinistNotice n && n.Player == me()) (_line, _lineLeft) = (Fill(n.Text, n.Args), 6);
        else if (happened is ServiceFinished f && f.Player == me())
            (_line, _lineLeft) = (f.Pay > 0 ? T("sidejobsui.train.paid", f.Pay, f.Result.Riders, T($"sidejobs.flavor.medal.{f.Medal}")) : T($"sidejobs.flavor.medal.{f.Medal}"), 8);
    }

    private string Fill(TextKey key, string[] args)
    {
        var text = texts[key];
        // the conductor's question comes with its two answers
        if (args.Length == 2 && !text.Contains("{0}")) return $"{text}  1: {texts[new TextKey(args[0])]} · 2: {texts[new TextKey(args[1])]}";
        for (var i = 0; i < args.Length; i++) text = text.Replace($"{{{i}}}", args[i]);
        return text;
    }

    private string Board(ServiceView? v)
    {
        var line = _lineLeft > 0 ? "\n" + _line : "";
        if (v is null) return T("sidejobsui.train.offer") + line;
        if (v.Done) return T("sidejobsui.train.done", string.Join(" ", v.Scores), v.Pay) + line;
        var board = T("sidejobsui.train.board", v.Stop + 1, v.Stops, v.Station ?? "", v.ToStop, v.LimitKmh, v.BrakeMetres, v.DelaySeconds, v.Riders);
        if (v.Doors) board += "\n" + T("sidejobsui.train.doors");
        if (v.Ticketless > 0) board += "\n" + T("sidejobsui.train.ticketless", v.Ticketless);
        if (v.Kmh > v.LimitKmh + 3 && !v.Doors) board += "\n" + T("sidejobs.lit.te_hard_rem_af");
        else if (v.Ahead is { } ahead) board += "\n" + Fill(ahead, v.AheadArgs ?? []);
        return board + line + "\n" + T("sidejobsui.train.keys");
    }

    private void Fly(long key, Node3D model, Driving.Pose now, float roll, float back, float up, double originX, double originY, double delta)
    {
        var (x, y, height, heading) = _flown.Holds(key) ? _flown.At(_blend) : now;
        var position = new Vector3((float)(x - originX), (float)height, (float)(y - originY));
        var forward = new Vector3((float)Math.Cos(heading), 0, (float)Math.Sin(heading));
        model.Position = position;
        model.Rotation = new Vector3(0, (float)(-heading - Math.PI / 2), roll);
        var wanted = position - forward * back + Vector3.Up * up;
        if (_before is null)
        {
            _before = GetViewport().GetCamera3D();
            _camera.Position = wanted;
            _camera.MakeCurrent();
        }
        // the world origin shifts while flying: never lag more than the arm
        else if (_camera.Position.DistanceTo(wanted) > back) _camera.Position = wanted;
        else
        {
            static System.Numerics.Vector3 N(Vector3 v) => new(v.X, v.Y, v.Z);
            var to = Driving.FollowEase.Step(N(_camera.Position), N(_wantedBefore), N(wanted), delta);
            _camera.Position = new Vector3(to.X, to.Y, to.Z);
        }
        _wantedBefore = wanted;
        _camera.LookAt(position + forward * 4);
    }
}

using Gde.Aviation;
using Gde.Game.Controls;
using Gde.Core;
using Gde.Game.Map;
using Gde.Game.Ui;
using Gde.Vehicles;
using Godot;

namespace Gde.Game.Craft;

/// <summary>
/// The local player's side of boats, aircraft, balloon and flight school: keys to commands, camera, HUD and
/// world markers. Holds no game state.
/// </summary>
public partial class CraftController : Node3D
{
    private readonly CraftModule _craft;
    private readonly PlayerId _me;
    private readonly Action<ICommand> _send;
    private readonly CraftInput _input = new();
    private readonly ChaseCamera _camera = new();
    private readonly CraftHud _hud;
    private readonly CraftView _view = new();
    private readonly AviationView _air = new();
    private readonly AirfieldView _fields;
    private int _cursor;
    private bool _menu;
    private EntityId? _flown;
    // the flight duty as told by its events, so a guest has it too
    private FlightDutyLeg? _leg;

    /// <param name="send">Takes the commands: the simulation's queue, or the line to the host.</param>
    public CraftController(CraftModule craft, PlayerId me, Action<ICommand> send, Texts texts)
    {
        (_craft, _me, _send) = (craft, me, send);
        _hud = new CraftHud(texts);
        _fields = new AirfieldView(craft.Data, texts);
    }

    public CraftController() => throw new InvalidOperationException("CraftController needs a module");

    public override void _Ready()
    {
        AddChild(_view);
        AddChild(_air);
        AddChild(_fields);
        AddChild(_hud);
    }

    /// <summary>The boat, plane or helicopter the player sits in.</summary>
    public Vehicle? Craft => _craft.Vehicles.VehicleOf(_me) is { } v && CraftInput.IsCraft(v.Spec.Family) ? v : null;

    public Balloon? Balloon => _craft.Balloons.Of(_me);

    // the own balloon between its last two ticks, for the basket and the camera alike
    private readonly Driving.TickPose _risen = new();

    /// <summary>How far into the next tick this frame is.</summary>
    public double Blend { get; set; } = 1;

    /// <summary>After every tick.</summary>
    public void Tick()
    {
        if (Balloon is { } b) _risen.Tick(1, new(b.X, b.Y, b.GroundHeight + b.Altitude, 0));
        else _risen.Reset();
    }

    private Driving.Pose? Risen => Balloon is not null && _risen.Holds(1) ? _risen.At(Blend) : null;

    /// <summary>The controller owns camera and keys while this is true: the game must not walk or drive.</summary>
    /// <summary>The list of flying lessons is open.</summary>
    public bool Choosing => _menu;

    public bool Active => _menu || Craft is not null || Balloon is not null;

    /// <summary>The player's own waypoint and how dark it is (0..1): the air line, the rings and the lights follow them.</summary>
    public Func<WorldPos?>? Waypoint { get; set; }

    public Func<double>? Night { get; set; }

    public bool Assist { get => _input.Assist; set => _input.Assist = value; }

    private static bool Down(string action) => GameInput.Shared.Held(action);

    private const double StickPush = 0.5;

    /// <summary>Call once before every simulation tick.</summary>
    public void BeforeTick()
    {
        if (Balloon is { } b)
        {
            if (b.Pilot == _me) _send(new BalloonControl(_me, Down("air_up"), Down("air_fast")));
            return;
        }
        if (Craft is not { Driver: var driver } v || driver != _me) return;
        if (_flown != v.Id) { _input.Reset(); _flown = v.Id; }
        // the left stick flies and steers as in the JavaScript game, besides the triggers
        var (x, y) = GameInput.Shared.LeftStick();
        var keys = _menu ? default : new CraftKeys(Down("air_forward") || y < -StickPush, Down("air_back") || y > StickPush,
            Down("air_left") || x < -StickPush, Down("air_right") || x > StickPush,
            Down("air_up"), Down("air_down"), Down("air_fast"), Down("air_rudder_left"), Down("air_exit"), Down("craft_engine"),
            Down("craft_gear"), Down("craft_up"), Down("craft_down"), Down("craft_left"), Down("craft_right"), Down("air_horn"));
        _send(_input.Command(_me, v, keys, Simulation.TickSeconds));
    }

    /// <summary>Call for every event of a tick.</summary>
    public void Handle(IEvent happened)
    {
        HeliEvent(happened);
        switch (happened)
        {
            case LandingGraded g when g.Player == _me: _hud.Landing(g); break;
            case ExamJudged x when x.Player == _me: _hud.Exam(x); break;
            case LandingLightSwitched l when l.Player == _me: _hud.Say(new TextKey(l.On ? "aviation.light.on" : "aviation.light.off")); break;
            case CraftNotice n when n.Player == _me: _hud.Say(n.Text, n.Value); break;
            case AirlinerReturned r when r.Player == _me:
                _input.Reset();
                _hud.Say(new TextKey(r.Water ? "craft.airliner.water" : "craft.airliner.towed"));
                break;
            case LessonSaid s when s.Player == _me: _hud.Say(s.Text, s.Value); break;
            case FlightDutySaid s when s.Player == _me: _hud.Say(s.Text); break;
            case FlightDutyLeg leg when leg.Player == _me:
                _leg = leg;
                // the route on the map and the compass leads to the next gate
                _send(new SetWaypoint(_me, leg.X, leg.Y));
                break;
            case FlightDutyEnded e when e.Player == _me:
                _leg = null;
                if (e.Earned > 0) _hud.Say(new TextKey("craft.duty.earned"), e.Earned);
                else _hud.Say(new TextKey(!e.Flown ? "craft.duty.failed" : e.Medal > 0 ? $"craft.medal.{e.Medal}" : "craft.duty.nomedal"));
                break;
            case LessonEnded e when e.Player == _me:
                if (e.Earned > 0) _hud.Say(new TextKey("craft.result.earned"), e.Earned);
                else _hud.Say(e.Medal > 0 ? new TextKey($"craft.medal.{e.Medal}") : e.Reason);
                break;
        }
    }

    // parked on a field at the stick: E starts the Vluchtdienst
    private bool CanStartDuty => _leg is null && _craft.School.LessonOf(_me) is null
        && Craft is { Spec.Family: VehicleFamily.Plane, Spec.Heavy: false, OnGround: true } v && v.Driver == _me && Math.Abs(v.Speed) < 3
        && _craft.Duty.FieldAt(v.X, v.Y) is not null;

    /// <summary>A press; true when it was meant for this module. <paramref name="at"/> is where the player stands.</summary>
    public bool Press(InputEvent happened, WorldPos at)
    {
        var input = GameInput.Shared;
        bool Is(string action) => input.Pressed(happened, action);
        var interact = Is("foot_interact") || Is("vehicle_interact");
        if (_menu)
        {
            var lessons = _craft.Data.Lessons;
            if (Is("menu_up")) _cursor = (_cursor + lessons.Length - 1) % lessons.Length;
            else if (Is("menu_down")) _cursor = (_cursor + 1) % lessons.Length;
            else if (Is("menu_accept")) { _send(new StartLesson(_me, lessons[_cursor].Id)); _menu = false; }
            else if (Is("menu_cancel") || Is("minigame_quit") || interact) _menu = false;
            return true;
        }
        if (_craft.School.LessonOf(_me) is not null && Is("minigame_quit")) { _send(new QuitLesson(_me)); return true; }
        if (_leg is not null && Is("minigame_quit")) { _send(new StopFlightDuty(_me)); return true; }
        if (HeliPress(happened, at, interact)) return true;
        if (interact && CanStartDuty) { _send(new StartFlightDuty(_me)); return true; }
        if (Balloon is not null)
        {
            if (interact) _send(new LeaveBalloon(_me));
            return true;
        }
        // in a boat or aircraft E and Q are the rudder: getting out is F
        if (Craft is not null)
        {
            if (Craft.Spec.Family != VehicleFamily.Boat && Is("craft_lights")) { _send(new ToggleLandingLight(_me)); return true; }
            if (Is("vehicle_use")) { _send(new ExitVehicle(_me)); return true; }
            return interact || Is("vehicle_radio_prev");
        }
        if (!interact || _craft.Vehicles.VehicleOf(_me) is not null) return false;
        if (_craft.School.AtDesk(at)) { _menu = true; return true; }
        if (_craft.Balloons.Near(at.X, at.Y) is null) return false;
        _send(new BoardBalloon(_me));
        return true;
    }

    /// <summary>The words of the spot the player stands at, for the prompt in the world.</summary>
    public TextKey? Offer { get; private set; }

    /// <summary>Per frame: markers and HUD. <paramref name="at"/> is where the player is.</summary>
    public void Refresh(WorldPos at, double originX, double originY)
    {
        var lesson = _craft.School.LessonOf(_me);
        _view.Sync(_craft, lesson, originX, originY, Balloon, Risen);
        _hud.Menu(_menu ? _craft.Data : null, id => _craft.School.Medal(_me, id), _cursor);
        if (_leg is { } duty && lesson is null) _hud.Duty(duty, at.X, at.Y);
        else _hud.Board(lesson, at.X, at.Y);
        _view.Gate(_leg, originX, originY);
        var night = Night?.Invoke() ?? 0;
        var flown = Craft is { Spec.Family: VehicleFamily.Plane or VehicleFamily.Helicopter, Wrecked: false } aircraft ? aircraft : null;
        var goal = flown is { OnGround: false } ? Waypoint?.Invoke() : null;
        _air.Sync(_craft, flown, goal, _leg, night, originX, originY);
        _hud.AircraftState(flown, _craft.Aviation, night);
        if (Balloon is { } b) _hud.Balloon(b);
        else _hud.Instruments(Craft is { } v ? Instruments.Of(v, _craft.World.GroundHeight(v.X, v.Y), _input.Flaps, _input.Gear) : null, Craft?.Driver == _me);
        _hud.Guide(flown, goal, _leg);
        HeliRefresh(at, originX, originY);
        Offer = AtHeliPad(at) ? new TextKey("heli.prompt")
            : CanStartDuty ? new TextKey("craft.duty.prompt")
            : Active || _craft.Vehicles.VehicleOf(_me) is not null ? null
            : _craft.School.AtDesk(at) ? new TextKey("craft.school.prompt")
            : _craft.Balloons.Near(at.X, at.Y) is not null ? new TextKey("craft.balloon.prompt")
            : null;
        _hud.Prompt(Gde.Game.Interaction.PromptStyle.InWorld ? null : Offer);
    }

    /// <summary>The airfields near the view, with the wind of this place for the windsock.</summary>
    public void Fields(double windAngle, double windStrength, double originX, double originY) =>
        _fields.Sync((x, y) => _craft.World.Ready(x, y) ? _craft.World.GroundHeight(x, y) : null, GetViewport().GetCamera3D(),
            Night?.Invoke() ?? 0, windAngle, windStrength, originX, originY);

    /// <summary>Takes over the camera while in a craft or balloon; false leaves it to the game.</summary>
    public bool Camera(Camera3D camera, double delta, double originX, double originY, double look = 0, double tilt = 0, Driving.Pose? drawn = null)
    {
        CameraPose pose;
        if (Balloon is { } b) pose = _camera.Follow(b, delta, look, tilt, Risen);
        else if (Craft is { } v) pose = _camera.Follow(v, _craft.World.GroundHeight(v.X, v.Y), delta, look, tilt, drawn);
        else { _camera.Reset(); return false; }
        camera.Fov = (float)pose.Fov;
        camera.Position = new Vector3((float)(pose.X - originX), (float)pose.Height, (float)(pose.Y - originY));
        camera.LookAt(new Vector3((float)(pose.LookX - originX), (float)pose.LookHeight, (float)(pose.LookY - originY)));
        return true;
    }
}

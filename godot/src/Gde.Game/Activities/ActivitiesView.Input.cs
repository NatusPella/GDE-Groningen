using Gde.Activities;
using Gde.Core;
using Gde.Football;
using Godot;

namespace Gde.Game.Activities;

/// <summary>Aim and power of the running game, kept on the presentation side until a press is sent.</summary>
internal sealed class Aim
{
    public double Yaw, Lift, Across, Height = 0.5, Release, Power;
    public int Disc;
    public bool Charging;
    /// <summary>The strike moment: running after the power is set, until a second press or the end of the bar.</summary>
    public bool Striking;
    public double StrikeTime;
    public GolfStrike.Loft Loft = GolfStrike.Loft.Normal;
}

public sealed partial class ActivitiesView
{
    private const double ChargeSeconds = 1.2, TurnRate = 0.9;
    private readonly Aim _aim = new();
    private (double X, double Y, Buttons Held) _sent;
    private (int Hole, Spot Lie)? _aimedFrom;

    private bool Down(string action) => _input.Held(action);
    private double Axis(string plus, string minus) => (Down(plus) ? 1 : 0) - (Down(minus) ? 1 : 0);

    // keys first, else the left stick
    private (double X, double Y) Move()
    {
        double x = Axis("minigame_right", "minigame_left"), y = Axis("minigame_up", "minigame_down");
        if (x != 0 || y != 0 || _input.Suppressed) return (x, y);
        var stick = _input.LeftStick();
        return (stick.X, -stick.Y);
    }

    private Buttons Holds(params ReadOnlySpan<(string Action, Buttons Button)> map)
    {
        var held = Buttons.None;
        foreach (var (action, button) in map)
            if (Down(action)) held |= button;
        return held;
    }

    private void Press(Buttons button, int index = 0, double a = 0, double b = 0, double c = 0) =>
        _send(new ActivityPress(_me, button, index, a, b, c));

    private void ResetControls()
    {
        _sent = default;
        _aim.Charging = _aim.Striking = false;
        _aim.Power = 0;
        _aimedFrom = null;
    }

    private static bool Charged(ActivityRun run) => run is GolfRun or ClosestRun or PenaltyRun or SjoelRun or MidgetRun or RangeRun;

    private bool NeedsStrike(ActivityRun run) => run is RangeRun
        || (run is PitchPuttRun && ActivityCourse.Hole(_system.Data, (GolfRun)run) is { } hole
            && !GolfPhysics.OnGreen(_system.Data.Courses.Pitchputt[((GolfRun)run).Hole], ((GolfRun)run).Strokes == 0 ? hole.Tee.X : ((GolfRun)run).Lie.X, ((GolfRun)run).Strokes == 0 ? hole.Tee.Y : ((GolfRun)run).Lie.Y));

    private void Strike(ActivityRun run, double deviation)
    {
        _aim.Striking = false;
        Press(Buttons.Primary, (int)_aim.Loft, _aim.Yaw, _aim.Power, deviation);
    }

    private double StrikeWindow(ActivityRun run) => GolfStrike.Window(run is PitchPuttRun { InSand: true }, _runningDifficulty);

    private int _bait;

    private void SendControls(double delta, ActivityRun run)
    {
        double x = 0, y = 0;
        var held = Buttons.None;
        switch (run)
        {
            case CarbidRun:
                held = Holds(("minigame_alt", Buttons.Secondary));
                _aim.Yaw = Math.Clamp(_aim.Yaw + Move().X * 0.5 * delta, -0.42, 0.42);
                _aim.Lift = Math.Clamp((_aim.Lift == 0 ? 0.52 : _aim.Lift) + Move().Y * 0.3 * delta, 0.26, 0.8);
                break;
            case GolfRun golf:
                FaceTarget(golf);
                _aim.Yaw += Move().X * TurnRate * delta;
                if (golf is DiscGolfRun) _aim.Release = Math.Clamp(_aim.Release + Move().Y * 1.2 * delta, -1, 1);
                break;
            case MidgetRun midget:
                if (_aimedFrom != (midget.Lane, midget.Lie))
                {
                    _aimedFrom = (midget.Lane, midget.Lie);
                    _aim.Yaw = Math.Atan2(midget.Current.CupX - midget.Lie.X, midget.Current.Length - midget.Lie.Y);
                }
                _aim.Yaw = Math.Clamp(_aim.Yaw + Move().X * TurnRate * delta, -1.2, 1.2);
                break;
            case RangeRun:
                _aim.Yaw = Math.Clamp(_aim.Yaw + Move().X * TurnRate * delta, -0.6, 0.6);
                break;
            case ClosestRun closest:
                // face the basket once, before the first throw
                if (closest.Thrown == 0 && _aimedFrom is null)
                {
                    var first = _system.Data.Courses.Discgolf[0];
                    _aimedFrom = (0, first.Tee);
                    _aim.Yaw = Math.Atan2(first.Basket.Y - first.Tee.Y, first.Basket.X - first.Tee.X);
                }
                _aim.Yaw += Move().X * TurnRate * delta;
                _aim.Release = Math.Clamp(_aim.Release + Move().Y * 1.2 * delta, -1, 1);
                break;
            case SjoelRun:
                _aim.Across = Math.Clamp(_aim.Across + Move().X * 0.9 * delta, -1, 1);
                break;
            case PenaltyRun:
                _aim.Across = Math.Clamp(_aim.Across + Move().X * 1.2 * delta, -1.45, 1.45);
                _aim.Height = Math.Clamp(_aim.Height + Move().Y * 0.9 * delta, 0, 1.35);
                break;
            case ClimbRun:
                held = Holds(("minigame_left", Buttons.Left), ("minigame_right", Buttons.Right), ("minigame_secondary", Buttons.Secondary));
                break;
            case SkiRun:
                (x, y) = Move();
                held = Holds(("minigame_grab", Buttons.Grab));
                break;
            case FierljepRun:
                held = Holds(("minigame_primary", Buttons.Primary));
                break;
        }
        if (_aim.Striking && (_aim.StrikeTime += delta) >= GolfStrike.Duration) Strike(run, 1);
        if (_aim.Charging) _aim.Power = Math.Min(1, _aim.Power + delta / ChargeSeconds);
        Send(x, y, held);
    }

    private void Send(double x, double y, Buttons held)
    {
        if (_sent != (x, y, held))
        {
            _sent = (x, y, held);
            _send(new ActivityControls(_me, x, y, held));
        }
    }

    /// <summary>The setting "Voetbaltoetsen klassiek": a second row of keys in a match.</summary>
    public bool ClassicFootball { get; set; }

    // the games in the world go by what is on screen, so a guest steers them the same way
    private void SendSceneControls()
    {
        var (x, y) = Move();
        var held = _frame.Kind switch
        {
            SceneKind.Football => Holds(("minigame_primary", Buttons.Primary), ("minigame_secondary", Buttons.Secondary), ("minigame_alt", Buttons.Extra),
                ("minigame_grab", Buttons.Jump), ("minigame_pick_1", Buttons.Grab), ("minigame_pick_2", Buttons.Left))
                | (ClassicFootball ? Holds(("football_shot", Buttons.Primary), ("football_pass", Buttons.Secondary), ("football_long", Buttons.Extra),
                    ("football_tackle", Buttons.Grab), ("football_switch", Buttons.Left)) : Buttons.None),
            SceneKind.Padel => Holds(("minigame_primary", Buttons.Primary), ("minigame_secondary", Buttons.Secondary)),
            SceneKind.Skate => Holds(("minigame_primary", Buttons.Jump), ("minigame_grab", Buttons.Grab),
                ("minigame_pick_1", Buttons.Left), ("minigame_pick_2", Buttons.Right)),
            SceneKind.SkateBike => Holds(("minigame_primary", Buttons.Jump), ("minigame_secondary", Buttons.Primary), ("minigame_grab", Buttons.Grab)),
            SceneKind.Dive => Holds(("minigame_secondary", Buttons.Down), ("minigame_primary", Buttons.Up)),
            _ => Buttons.None,
        };
        Send(x, y, held);
    }

    // a new lie turns the aim to the basket or cup again
    private void FaceTarget(GolfRun golf)
    {
        if (ActivityCourse.Hole(_system.Data, golf) is not { } hole || _aimedFrom == (golf.Hole, golf.Lie)) return;
        var from = golf.Strokes == 0 ? hole.Tee : golf.Lie;
        _aimedFrom = (golf.Hole, golf.Lie);
        _aim.Yaw = Math.Atan2(hole.Target.Y - from.Y, hole.Target.X - from.X);
        _aim.Release = 0;
    }

    private bool Pressed(InputEvent happened, string action) => _input.Pressed(happened, action);

    private int Picked(InputEvent happened, string prefix, int count)
    {
        for (var i = 0; i < count; i++)
            if (Pressed(happened, prefix + (i + 1))) return i;
        return -1;
    }

    /// <summary>Call before the game's own input; true means the event was used here.</summary>
    public bool HandleInput(InputEvent happened)
    {
        if (happened is InputEventMouseMotion || Pressed(happened, "pause")) return false;
        // the camera is this screen's own choice, for a guest too
        if (_scene.Director is { } director && Pressed(happened, "minigame_pick_3"))
        {
            director.NextMode();
            Toast(T("activitiesui.camera." + (int)director.Mode));
            return true;
        }
        if (_system.RunOf(_me) is { } run) return RunInput(run, happened);
        if (_frame.Kind != SceneKind.None)
        {
            // a guest in a game of the host
            if (!Pressed(happened, "minigame_quit")) return CapturesMovement;
            _send(new QuitActivity(_me));
            _frame.Clear();
            return true;
        }
        if (_invite is { } invite)
        {
            var yes = Pressed(happened, "activity_yes");
            if (yes || Pressed(happened, "activity_no"))
            {
                _send(new AnswerInvite(_me, yes, _difficulty));
                if (yes) (_running, _runningDifficulty, _runningOption) = (invite.Activity, Difficulty.Normal, 0);
                _invite = null;
                return true;
            }
        }
        if (_system.IsBusy(_me))
        {
            // waiting for the others to answer
            if (!Pressed(happened, "minigame_quit")) return false;
            _send(new QuitActivity(_me));
            return true;
        }
        // one key for another go (game/js/herkansing.js); the simulation refuses when the start is too far away
        if (_resultLeft > 0 && _running != "" && Pressed(happened, "menu_accept"))
        {
            ResetControls();
            _resultLeft = 0;
            _send(new StartActivity(_me, _running, _runningDifficulty, _runningOption));
            return true;
        }
        if (_near is not { } spot) return false;
        if (Pressed(happened, "foot_use"))
        {
            Start(spot);
        }
        else if (Pressed(happened, "activity_next")) _choice++;
        else if (Pressed(happened, "activity_difficulty")) NextDifficulty();
        else if (Pressed(happened, "activity_option") && Options(spot.Definition) > 1) _option = (_option + 1) % Options(spot.Definition);
        else return false;
        return true;
    }

    private void Start(ActivitySpot spot)
    {
        var def = spot.Definition;
        (_running, _runningDifficulty, _runningOption) = (def.Id, _difficulty, _option % Options(def));
        ResetControls();
        _aim.Yaw = _aim.Lift = _aim.Across = 0;
        _send(new StartActivity(_me, def.Id, _runningDifficulty, _runningOption));
    }

    private void NextDifficulty() => _difficulty = (Difficulty)(((int)_difficulty + 1) % 3);

    private bool RunInput(ActivityRun run, InputEvent happened)
    {
        var quit = run switch { CarillonRun => "carillon_quit", PancakeRun => "pancake_quit", _ => "minigame_quit" };
        if (Pressed(happened, quit))
        {
            _send(new QuitActivity(_me));
            return true;
        }
        if (run is PitchPuttRun or RangeRun && Picked(happened, "minigame_pick_", 3) is >= 0 and var loft)
        {
            _aim.Loft = (GolfStrike.Loft)loft;
            return true;
        }
        if (_aim.Striking && Pressed(happened, "minigame_primary"))
        {
            Strike(run, GolfStrike.Deviation(_aim.StrikeTime, StrikeWindow(run)));
            return true;
        }
        if (Charged(run))
        {
            if (Pressed(happened, "minigame_primary"))
            {
                (_aim.Charging, _aim.Power) = (true, 0);
                return true;
            }
            if (_input.Released(happened, "minigame_primary") && _aim.Charging)
            {
                _aim.Charging = false;
                if (NeedsStrike(run)) (_aim.Striking, _aim.StrikeTime) = (true, 0);
                else if (run is MidgetRun) Press(Buttons.Primary, a: _aim.Yaw, b: _aim.Power);
                else if (run is SjoelRun) Press(Buttons.Primary, a: _aim.Across, c: _aim.Power);
                else if (run is PenaltyRun) Press(Buttons.Primary, a: _aim.Across, b: _aim.Height, c: _aim.Power);
                else Press(Buttons.Primary, _aim.Disc, _aim.Yaw, _aim.Power, _aim.Release);
                return true;
            }
        }
        var primary = Pressed(happened, "minigame_primary");
        switch (run)
        {
            case CarbidRun when primary: Press(Buttons.Primary, a: _aim.Yaw, b: _aim.Lift); break;
            case DiscGolfRun or ClosestRun when Picked(happened, "minigame_pick_", 3) is >= 0 and var disc: _aim.Disc = disc; break;
            case CarillonRun when Picked(happened, "carillon_bell_", 8) is >= 0 and var bell: Press(Buttons.Primary, bell); break;
            case FishingRun when primary: Press(Buttons.Primary); break;
            case FishingRun when Pressed(happened, "minigame_pick_1"): _send(new BuyTackle(_me, TackleItem.Rod)); break;
            case FishingRun when Pressed(happened, "minigame_pick_2"): _send(new BuyTackle(_me, TackleItem.Line)); break;
            case FishingRun when Pressed(happened, "minigame_pick_3"): _send(new BuyTackle(_me, TackleItem.Bait, _bait++ % Tackle.Baits.Length)); break;
            case PancakeRun when Picked(happened, "pancake_pan_", 3) is >= 0 and var pan: Press(Buttons.Primary, pan); break;
            case PancakeRun when Picked(happened, "pancake_topping_", 4) is >= 0 and var topping: Press(Buttons.Secondary, topping); break;
            case SwimRun when Pressed(happened, "minigame_left"): Press(Buttons.Left); break;
            case SwimRun when Pressed(happened, "minigame_right"): Press(Buttons.Right); break;
            case SwimRun when primary:
                // the first press dives, later ones flip at the wall
                Press(Buttons.Primary);
                Press(Buttons.Jump);
                break;
            case SkiRun when primary: Press(Buttons.Jump); break;
            case FjordRun when Picked(happened, "minigame_pick_", 3) is >= 0 and var snack: Press(Buttons.Primary, snack); break;
            case FjordRun when Pressed(happened, "minigame_left"): Press(Buttons.Primary, 3); break;
            case FjordRun when Pressed(happened, "minigame_up"): Press(Buttons.Primary, 4); break;
            case FjordRun when Pressed(happened, "minigame_right"): Press(Buttons.Primary, 5); break;
            case FjordRun when primary: Press(Buttons.Secondary); break;
            case FjordRun when Pressed(happened, "minigame_alt"): Press(Buttons.Extra); break;
        }
        // games that own the movement keys also keep the other game keys away from the rest of the game
        return CapturesMovement;
    }
}

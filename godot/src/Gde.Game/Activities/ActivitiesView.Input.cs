using Gde.Activities;
using Gde.Core;
using Godot;

namespace Gde.Game.Activities;

/// <summary>Aim and power of the running game, kept on the presentation side until a press is sent.</summary>
internal sealed class Aim
{
    public double Yaw, Lift, Across, Height = 0.5, Release, Power;
    public int Disc;
    public bool Charging;
}

public sealed partial class ActivitiesView
{
    private const double ChargeSeconds = 1.2, TurnRate = 0.9;
    private readonly Aim _aim = new();
    private (double X, double Y, Buttons Held) _sent;
    private (int Hole, Spot Lie)? _aimedFrom;

    private static bool Down(Key key) => Input.IsPhysicalKeyPressed(key);
    private static double Axis(Key plus, Key minus) => (Down(plus) ? 1 : 0) - (Down(minus) ? 1 : 0);

    private void Press(Buttons button, int index = 0, double a = 0, double b = 0, double c = 0) =>
        _simulation.Enqueue(new ActivityPress(_me, button, index, a, b, c));

    private void ResetControls()
    {
        _sent = default;
        _aim.Charging = false;
        _aim.Power = 0;
        _aimedFrom = null;
    }

    private static bool Charged(ActivityRun run) => run is GolfRun or PenaltyRun;

    private void SendControls(double delta, ActivityRun run)
    {
        double x = 0, y = 0;
        var held = Buttons.None;
        switch (run)
        {
            case CarbidRun:
                if (Down(Key.R)) held |= Buttons.Secondary;
                _aim.Yaw = Math.Clamp(_aim.Yaw + Axis(Key.D, Key.A) * 0.5 * delta, -0.42, 0.42);
                _aim.Lift = Math.Clamp((_aim.Lift == 0 ? 0.52 : _aim.Lift) + Axis(Key.W, Key.S) * 0.3 * delta, 0.26, 0.8);
                break;
            case GolfRun golf:
                FaceTarget(golf);
                _aim.Yaw += Axis(Key.D, Key.A) * TurnRate * delta;
                _aim.Release = Math.Clamp(_aim.Release + Axis(Key.W, Key.S) * 1.2 * delta, -1, 1);
                break;
            case PenaltyRun:
                _aim.Across = Math.Clamp(_aim.Across + Axis(Key.D, Key.A) * 1.2 * delta, -1.45, 1.45);
                _aim.Height = Math.Clamp(_aim.Height + Axis(Key.W, Key.S) * 0.9 * delta, 0, 1.35);
                break;
            case ClimbRun:
                if (Down(Key.A)) held |= Buttons.Left;
                if (Down(Key.D)) held |= Buttons.Right;
                if (Down(Key.C)) held |= Buttons.Secondary;
                break;
            case SkiRun:
                (x, y) = (Axis(Key.D, Key.A), Axis(Key.W, Key.S));
                if (Down(Key.Shift)) held |= Buttons.Grab;
                break;
            case DiveRun:
                if (Down(Key.C)) held |= Buttons.Down;
                if (Down(Key.Space)) held |= Buttons.Up;
                break;
        }
        if (_aim.Charging) _aim.Power = Math.Min(1, _aim.Power + delta / ChargeSeconds);
        if (_sent != (x, y, held))
        {
            _sent = (x, y, held);
            _simulation.Enqueue(new ActivityControls(_me, x, y, held));
        }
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

    /// <summary>Call before the game's own input; true means the key was used here.</summary>
    public bool HandleInput(InputEvent happened)
    {
        if (happened is not InputEventKey { Echo: false } key || key.PhysicalKeycode == Key.Escape) return false;
        if (_system.RunOf(_me) is { } run) return RunKey(run, key.PhysicalKeycode, key.Pressed);
        if (!key.Pressed) return false;
        if (_invite is { } && key.PhysicalKeycode is Key.J or Key.N)
        {
            _simulation.Enqueue(new AnswerInvite(_me, key.PhysicalKeycode == Key.J, _difficulty));
            if (key.PhysicalKeycode == Key.J)
            {
                _running = _invite.Value.Activity;
                (_runningDifficulty, _runningOption) = (Difficulty.Normal, 0);
            }
            _invite = null;
            return true;
        }
        if (_system.IsBusy(_me))
        {
            // waiting for the others to answer
            if (key.PhysicalKeycode != Key.Backspace) return false;
            _simulation.Enqueue(new QuitActivity(_me));
            return true;
        }
        if (_near is not { } spot) return false;
        switch (key.PhysicalKeycode)
        {
            case Key.F when !ActivitySpots.NotPlayable(spot.Definition):
                var def = spot.Definition;
                (_running, _runningDifficulty, _runningOption) = (def.Id, _difficulty, _option % Options(def));
                ResetControls();
                _aim.Yaw = _aim.Lift = _aim.Across = 0;
                _simulation.Enqueue(new StartActivity(_me, def.Id, _runningDifficulty, _runningOption));
                return true;
            case Key.Tab:
                _choice++;
                return true;
            case Key.G:
                _difficulty = (Difficulty)(((int)_difficulty + 1) % 3);
                return true;
            case Key.O when Options(spot.Definition) > 1:
                _option = (_option + 1) % Options(spot.Definition);
                return true;
            default: return false;
        }
    }

    private bool RunKey(ActivityRun run, Key key, bool pressed)
    {
        if (key == Key.Backspace)
        {
            if (pressed) _simulation.Enqueue(new QuitActivity(_me));
            return true;
        }
        if (Charged(run) && key == Key.Space)
        {
            if (pressed) (_aim.Charging, _aim.Power) = (true, 0);
            else if (_aim.Charging)
            {
                _aim.Charging = false;
                if (run is PenaltyRun) Press(Buttons.Primary, a: _aim.Across, b: _aim.Height, c: _aim.Power);
                else Press(Buttons.Primary, _aim.Disc, _aim.Yaw, _aim.Power, _aim.Release);
            }
            return true;
        }
        if (pressed)
            switch (run)
            {
                case CarbidRun when key == Key.Space: Press(Buttons.Primary, a: _aim.Yaw, b: _aim.Lift); break;
                case DiscGolfRun when key is >= Key.Key1 and <= Key.Key3: _aim.Disc = (int)(key - Key.Key1); break;
                case CarillonRun when key is >= Key.Key1 and <= Key.Key8: Press(Buttons.Primary, (int)(key - Key.Key1)); break;
                case FishingRun when key == Key.Space: Press(Buttons.Primary); break;
                case PancakeRun when key is >= Key.Key1 and <= Key.Key3: Press(Buttons.Primary, (int)(key - Key.Key1)); break;
                case PancakeRun when key is Key.Q or Key.W or Key.E or Key.R:
                    Press(Buttons.Secondary, key == Key.Q ? 0 : key == Key.W ? 1 : key == Key.E ? 2 : 3);
                    break;
                case SwimRun when key is Key.A or Key.D: Press(key == Key.A ? Buttons.Left : Buttons.Right); break;
                case SwimRun when key == Key.Space:
                    // the first press dives, later ones flip at the wall
                    Press(Buttons.Primary);
                    Press(Buttons.Jump);
                    break;
                case SkiRun when key == Key.Space: Press(Buttons.Jump); break;
            }
        // games that own the movement keys also keep the other game keys away from the rest of the game
        return CapturesMovement;
    }
}

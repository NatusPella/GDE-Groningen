using Gde.Ui;
using Gde.Vehicles;
using Godot;

namespace Gde.Game;

/// <summary>Looking back, the camera lean and the log of hitches. All of this player, on this computer.</summary>
public partial class Main
{
    private readonly CameraLean _lean = new();
    private HitchLog? _hitches;
    private bool _lookedBack;
    private ulong _frameAt;

    /// <summary>Held in a vehicle (game/js/controls.js lookBackActive); not while a game owns the keys.</summary>
    private bool LookingBack => _driving && Held("vehicle_lookback") && !(_activities?.CapturesMovement ?? false);

    private double ViewYaw => LookingBack ? _heading + Math.PI : _manual ? _cameraYaw : _heading;

    // the change to and from looking back is a cut, not a swing round the car
    private bool TurnedRound()
    {
        var now = LookingBack;
        var changed = now != _lookedBack;
        _lookedBack = now;
        return changed;
    }

    private void LeanCamera(double delta)
    {
        var kind = LeanKind.None;
        double angle = 0, speed = 0, slip = 0;
        if (_driving && MyVehicle is { } mine && !(_director?.Filming ?? false))
        {
            kind = mine.Spec.Family switch
            {
                VehicleFamily.Boat or VehicleFamily.Plane or VehicleFamily.Helicopter => LeanKind.None,
                VehicleFamily.Bicycle or VehicleFamily.Motorcycle or VehicleFamily.Scooter => LeanKind.Bike,
                _ => LeanKind.Car,
            };
            (angle, speed) = (Math.PI / 2 - _heading, mine.Speed);
            slip = Math.Atan2(mine.DriftY * Math.Cos(angle) - mine.DriftX * Math.Sin(angle), Math.Abs(speed) + 0.1);
        }
        _lean.Step(kind, angle, speed, slip, delta, _options.CameraSway && !_options.ReduceMotion);
        if (_lean.Roll != 0) _camera.RotateObjectLocal(Vector3.Back, (float)-_lean.Roll);
    }

    private void WatchHitches()
    {
        var now = Time.GetTicksUsec();
        var gap = _frameAt == 0 ? 0 : (now - _frameAt) / 1e6;
        _frameAt = now;
        // every frame of playing, also what the log below leaves out
        if (_ready && _warm <= 0) _frameHistory.Add(gap);
        // loading and a window in the background are no hitches
        if (!_options.HitchLog || !_ready || !_manual || !DisplayServer.WindowIsFocused()) return;
        _hitches ??= new HitchLog(ProjectSettings.GlobalizePath("user://haperlog.txt"));
        _hitches.Frame(gap, DateTime.Now, () => string.Create(System.Globalization.CultureInfo.InvariantCulture,
            $"x={FocusX:0} y={FocusY:0} {TownName(FocusX, FocusY)} geheugen={GC.GetTotalMemory(false) / 1048576} MB video={Performance.GetMonitor(Performance.Monitor.RenderVideoMemUsed) / 1048576.0:0} MB"));
    }
}

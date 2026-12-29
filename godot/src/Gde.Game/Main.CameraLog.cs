using System.Globalization;
using Gde.Game.Driving;
using Gde.Vehicles;
using Godot;

namespace Gde.Game;

/// <summary>
/// Measures whether the camera holds still: --demo --camera-log=file.csv drives the own vehicle along the measured
/// route at --speed (m/s) for --camera-seconds and notes per frame where the camera is and where the vehicle is in
/// its picture; --camera-vehicle takes another model. Quits with a summary.
/// </summary>
public partial class Main
{
    // getting up to speed is not measured
    private const double LogWarmUp = 6;

    private string? _cameraLog;
    private double _logSeconds, _logClock, _logAlong;
    private readonly TickPose _logTruth = new();
    private readonly List<(double T, double Delta, Vector3 View, Vector3 At, Vector3 Turn, double Speed)> _logged = [];

    private void SetupCameraLog(Dictionary<string, string> args)
    {
        _cameraLog = args.GetValueOrDefault("--camera-log");
        _logSeconds = Number(args, "--camera-seconds", 20);
    }

    private (double Throttle, double Steer, double Handbrake) Pilot(Vehicle v)
    {
        while (Distance(_route.At(_logAlong), v) < 4 + Math.Abs(v.Speed) * 0.5) _logAlong += 1;
        var (x, y) = _route.At(_logAlong);
        var error = Math.IEEERemainder(Math.Atan2(y - v.Y, x - v.X) - v.Heading, Math.Tau);
        return (v.Speed < _autoSpeed ? 1 : 0, Math.Clamp(error * 2, -1, 1), 0);

        static double Distance((double X, double Y) p, Vehicle v) => Math.Sqrt((p.X - v.X) * (p.X - v.X) + (p.Y - v.Y) * (p.Y - v.Y));
    }

    private void LogCamera(double delta)
    {
        if (_cameraLog is null || !_ready || MyVehicle is not { } mine || !_logTruth.Holds(mine.Id.Value)) return;
        _logClock += delta;
        if (_logClock < LogWarmUp) return;
        var truth = _logTruth.At(_accumulator / Gde.Core.Simulation.TickSeconds);
        var view = _camera.Transform.AffineInverse() * (Scene(truth.X, truth.Y, truth.Height) + Vector3.Up);
        var turn = _camera.Basis.GetEuler();
        _logged.Add((_logClock, delta, view, new Vector3((float)(_camera.Position.X + _originX), _camera.Position.Y, (float)(_camera.Position.Z + _originY)),
            turn, mine.Speed));
        if (_logClock >= LogWarmUp + _logSeconds) FinishCameraLog();
    }

    private void FinishCameraLog()
    {
        var c = CultureInfo.InvariantCulture;
        File.WriteAllLines(_cameraLog!, ["t,dt,viewx,viewy,viewz,camx,camy,camz,pitch,yaw,roll,speed",
            .. _logged.Select(r => string.Join(",", new[] { r.T, r.Delta, r.View.X, r.View.Y, r.View.Z, r.At.X, r.At.Y, r.At.Z, r.Turn.X, r.Turn.Y, r.Turn.Z, r.Speed }
                .Select(n => n.ToString("0.#####", c))))]);
        // the change of the change from frame to frame: nothing for a picture that moves evenly
        var shake = new double[5][];
        for (var k = 0; k < shake.Length; k++) shake[k] = new double[Math.Max(0, _logged.Count - 2)];
        for (var i = 2; i < _logged.Count; i++)
        {
            var (a, b, d) = (_logged[i - 2], _logged[i - 1], _logged[i]);
            double Second(float p, float q, float r) => Math.Abs(r - 2.0 * q + p);
            double Degrees(float p, float q, float r) => Math.Abs(Math.IEEERemainder(r - q, Math.Tau) - Math.IEEERemainder(q - p, Math.Tau)) * 180 / Math.PI;
            shake[0][i - 2] = (d.View - 2 * b.View + a.View).Length();
            shake[1][i - 2] = Second(a.At.Y, b.At.Y, d.At.Y);
            shake[2][i - 2] = Degrees(a.Turn.X, b.Turn.X, d.Turn.X);
            shake[3][i - 2] = Degrees(a.Turn.Y, b.Turn.Y, d.Turn.Y);
            shake[4][i - 2] = Degrees(a.Turn.Z, b.Turn.Z, d.Turn.Z);
        }
        string[] names = ["vehicle_in_view_m", "camera_height_m", "pitch_deg", "yaw_deg", "roll_deg"];
        var speed = _logged.Count > 0 ? _logged.Average(r => Math.Abs(r.Speed)) : 0;
        GD.Print(string.Create(c, $"camera: frames {_logged.Count}, mean speed {speed:0.0} m/s"));
        for (var k = 0; k < shake.Length; k++)
        {
            if (shake[k].Length == 0) continue;
            var rms = Math.Sqrt(shake[k].Average(v => v * v));
            Array.Sort(shake[k]);
            GD.Print(string.Create(c, $"camera: {names[k]} rms {rms:0.00000} p99 {shake[k][(int)(shake[k].Length * 0.99)]:0.00000} max {shake[k][^1]:0.00000}"));
        }
        _cameraLog = null;
        Quit();
    }
}

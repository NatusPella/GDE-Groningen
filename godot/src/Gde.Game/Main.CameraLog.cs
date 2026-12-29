using System.Globalization;
using Gde.Core;
using Gde.Game.Driving;
using Gde.Vehicles;
using Godot;

namespace Gde.Game;

/// <summary>
/// Measures whether the camera holds still: --demo --camera-log=file.csv moves along for --camera-seconds after
/// --camera-warmup and notes per frame where the camera is and where what it follows is in its picture, then quits
/// with a summary. --camera-route=file (lines "x y") drives the own vehicle along it at --speed (m/s),
/// --camera-vehicle takes another model, --camera-spawn=x,y,angle puts it elsewhere, --camera-scene is craft (boat or
/// aircraft, full throttle), balloon, bus, train, host or guest, --camera-frames=dir saves a run of pictures.
/// </summary>
public partial class Main
{
    private const int PictureRun = 24;

    private string? _cameraLog, _cameraScene, _cameraPictures;
    private double _logSeconds, _logWarmUp, _logClock, _logAlong, _sceneClock;
    private int _pictures, _sinceScene;
    private bool _sceneTravelled;
    private readonly TickPose _logTruth = new();

    private record struct Logged(double T, double Delta, Vector3 View, Vector3 At, Vector3 Turn, double Speed, double Arm, double Lift, bool Crash);

    private readonly List<Logged> _logged = [];

    private void SetupCameraLog(Dictionary<string, string> args)
    {
        _cameraLog = args.GetValueOrDefault("--camera-log");
        _cameraScene = args.GetValueOrDefault("--camera-scene");
        _cameraPictures = args.GetValueOrDefault("--camera-frames");
        _logSeconds = Number(args, "--camera-seconds", 20);
        _logWarmUp = Number(args, "--camera-warmup", 6);
    }

    private void PlaceForCameraLog(Dictionary<string, string> args)
    {
        if (args.GetValueOrDefault("--camera-route") is { } file)
        {
            _route = new RoutePath([.. File.ReadAllLines(file).Select(l => l.Split(' ').Select(n => double.Parse(n, CultureInfo.InvariantCulture)).ToArray())]);
            (_x, _y) = _route.At(0);
            var next = _route.At(8);
            _heading = _cameraYaw = Math.Atan2(next.X - _x, next.Y - _y);
        }
        if (args.GetValueOrDefault("--camera-spawn")?.Split(',').Select(n => double.Parse(n, CultureInfo.InvariantCulture)).ToArray() is { } spot)
            (_x, _y, _heading) = (spot[0], spot[1], Math.PI / 2 - spot[2]);
        else if (args.ContainsKey("--camera-route") is false) return;
        _cameraYaw = _heading;
        _z = _session.World.GroundHeight(_x, _y);
    }

    private (double Throttle, double Steer, double Handbrake) Pilot(double x, double y, double heading, double speed)
    {
        while (Distance(_route.At(_logAlong)) < 4 + Math.Abs(speed) * 0.5) _logAlong += 1;
        var (toX, toY) = _route.At(_logAlong);
        var error = Math.IEEERemainder(Math.Atan2(toY - y, toX - x) - heading, Math.Tau);
        return (speed < _autoSpeed ? 1 : 0, Math.Clamp(error * 2, -1, 1), 0);

        double Distance((double X, double Y) p) => Math.Sqrt((p.X - x) * (p.X - x) + (p.Y - y) * (p.Y - y));
    }

    // the scenes that have their own keys; true when nothing else is to be sent this tick
    private bool SteerForCameraLog()
    {
        if (_cameraLog is null) return false;
        if (_cameraScene == "craft" && MyVehicle is { } craft)
        {
            // a helicopter climbs with its own lever
            Send(craft.Spec.Family == VehicleFamily.Helicopter ? new DriveCommand(Me, Throttle: 1, Pitch: 0.5) : Drive(craft.Spec.Family, 1, 0, 0, 0, 0));
            return true;
        }
        if (_cameraScene != "balloon" || _craft?.Balloon is null) return false;
        Send(new Craft.BalloonControl(Me, true, false));
        return true;
    }

    // after every tick: get to where the scene is
    private void CameraScene()
    {
        if (_cameraScene is null || !_ready) return;
        _sceneClock += Gde.Core.Simulation.TickSeconds;
        if (_sinceScene++ % 30 != 0) return;
        switch (_cameraScene)
        {
            case "balloon" when _craft?.Balloon is null:
                var basket = _session.Craft.Balloons.Balloons[0];
                if (GoTo(new WorldPos(basket.X, basket.Y))) Send(new Craft.BoardBalloon(Me));
                break;
            case "bus" when !OnBus && _session.Buses is { } buses:
                var found = new Gde.Transit.BusView[32];
                var count = buses.Near(Focus, 3000, found);
                if (count == 0) break;
                var bus = found.Take(count).OrderByDescending(b => b.AtStop).ThenBy(b => b.Position.DistanceTo(Focus)).First();
                if (GoTo(bus.Position)) Send(new Gde.Transit.BoardBusCommand(Me, bus.Id));
                break;
            case "train" when !OnTrain && _session.Trains is { } trains:
                foreach (var train in trains.Trains)
                {
                    if (!train.AtStation) continue;
                    if (GoTo(train.Position)) Send(new Gde.Transit.BoardTrainCommand(Me, train.Id));
                    break;
                }
                break;
            case "host" when _sceneClock > 2 && MyVehicle is not null:
                Send(new ExitVehicle(Me));
                break;
            case "host" when _lan is { RoomCode.Length: > 0 } && _sinceScene % 600 == 1:
                GD.Print($"camera: room {_lan.RoomCode}");
                break;
            case "guest" when Guest && !_driving:
                var (atX, atY) = _route.At(0);
                if (GoTo(new WorldPos(atX, atY)) && _lan!.Guest!.TryGetVehicleNear(_walkX, _walkY, out var car)) Send(new EnterVehicle(Me, car.Id));
                break;
        }
    }

    // false while the world there still has to load
    private bool GoTo(WorldPos to)
    {
        if (Math.Abs(to.X - _walkX) + Math.Abs(to.Y - _walkY) > 200 && !_sceneTravelled)
        {
            _sceneTravelled = true;
            Relocate(to with { Height = _session.World.GroundHeight(to.X, to.Y) });
            return false;
        }
        (_walkX, _walkY, _walkZ) = (to.X, to.Y, to.Height);
        _bodyStale = true;
        Send(new MoveCommand(Me, to, 0));
        return true;
    }

    private void TickTruth()
    {
        if (_cameraLog is null) return;
        if (_craft?.Balloon is { } b) _logTruth.Tick(1, new(b.X, b.Y, b.GroundHeight + b.Altitude, 0));
        else if (!Guest && MyVehicle is { } v) _logTruth.Tick(v.Id.Value, new(v.X, v.Y, v.Z, v.Heading));
        else if (Guest && _driving && _lan!.Guest!.TryGetMyVehicle(out var mine))
            _logTruth.Tick(mine.Id.Value, new(mine.Position.X, mine.Position.Y, mine.Position.Height, mine.Heading));
        // what a guest sees is the eased pose, the same one that is drawn
        else if (Carried && _session.Simulation.Find(Me) is { } player) _logTruth.Tick(-1, new(player.Position.X, player.Position.Y, player.Position.Height, 0));
        else _logTruth.Reset();
    }

    private void LogCamera(double delta)
    {
        if (_cameraLog is null || !_ready) return;
        if (!(_driving || Carried)) return;
        _logClock += delta;
        if (_logClock < _logWarmUp) return;
        var truth = _logTruth.At(_accumulator / Gde.Core.Simulation.TickSeconds);
        var view = _camera.Transform.AffineInverse() * (Scene(truth.X, truth.Y, truth.Height) + Vector3.Up);
        var speed = _driving ? _speed : 0;
        var crash = _logged.Count > 0 && Math.Abs(speed - _logged[^1].Speed) > 1;
        _logged.Add(new(_logClock, delta, view, new Vector3((float)(_camera.Position.X + _originX), _camera.Position.Y, (float)(_camera.Position.Z + _originY)),
            _camera.Basis.GetEuler(), speed, _arm.Share, _followLift, crash));
        if (_cameraPictures is not null && _pictures < PictureRun * 2 && _pictures++ % 2 == 0 && DisplayServer.GetName() != "headless")
        {
            Directory.CreateDirectory(_cameraPictures);
            GetViewport().GetTexture().GetImage().SavePng(Path.Combine(_cameraPictures, $"beeld-{_pictures / 2:00}.png"));
        }
        if (_logClock >= _logWarmUp + _logSeconds) FinishCameraLog();
    }

    private void FinishCameraLog()
    {
        var c = CultureInfo.InvariantCulture;
        File.WriteAllLines(_cameraLog!, ["t,dt,viewx,viewy,viewz,camx,camy,camz,pitch,yaw,roll,speed,arm,lift,crash",
            .. _logged.Select(r => string.Join(",", new[] { r.T, r.Delta, r.View.X, r.View.Y, r.View.Z, r.At.X, r.At.Y, r.At.Z, r.Turn.X, r.Turn.Y, r.Turn.Z, r.Speed, r.Arm, r.Lift, r.Crash ? 1 : 0 }
                .Select(n => n.ToString("0.#####", c))))]);
        // the change of the change from frame to frame: nothing for a picture that moves evenly; the frames of a
        // crash, where the vehicle itself stops at once, are counted apart
        var shake = new List<double>[5];
        for (var k = 0; k < shake.Length; k++) shake[k] = [];
        var calm = 0;
        var crashes = 0;
        for (var i = 2; i < _logged.Count; i++)
        {
            var (a, b, d) = (_logged[i - 2], _logged[i - 1], _logged[i]);
            if (d.Crash) crashes++;
            calm = d.Crash ? 30 : calm - 1;
            if (calm > 0) continue;
            double Degrees(float p, float q, float r) => Math.Abs(Math.IEEERemainder(r - q, Math.Tau) - Math.IEEERemainder(q - p, Math.Tau)) * 180 / Math.PI;
            shake[0].Add((d.View - 2 * b.View + a.View).Length());
            shake[1].Add(Math.Abs(d.At.Y - 2.0 * b.At.Y + a.At.Y));
            shake[2].Add(Degrees(a.Turn.X, b.Turn.X, d.Turn.X));
            shake[3].Add(Degrees(a.Turn.Y, b.Turn.Y, d.Turn.Y));
            shake[4].Add(Degrees(a.Turn.Z, b.Turn.Z, d.Turn.Z));
        }
        string[] names = ["vehicle_in_view_m", "camera_height_m", "pitch_deg", "yaw_deg", "roll_deg"];
        var mean = _logged.Count > 0 ? _logged.Average(r => Math.Abs(r.Speed)) : 0;
        var height = _logged.Count > 0 ? _logged.Max(r => r.At.Y) - _logged.Min(r => r.At.Y) : 0;
        GD.Print(string.Create(c, $"camera: frames {_logged.Count}, mean speed {mean:0.0} m/s, height range {height:0.0} m, crashes {crashes}"));
        for (var k = 0; k < shake.Length; k++)
        {
            if (shake[k].Count == 0) continue;
            var rms = Math.Sqrt(shake[k].Average(v => v * v));
            shake[k].Sort();
            GD.Print(string.Create(c, $"camera: {names[k]} rms {rms:0.00000} p99 {shake[k][(int)(shake[k].Count * 0.99)]:0.00000} max {shake[k][^1]:0.00000}"));
        }
        _cameraLog = null;
        Quit();
    }
}

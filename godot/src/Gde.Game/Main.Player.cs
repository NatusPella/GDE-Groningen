using Gde.Core;
using Gde.Vehicles;
using Gde.World;
using Godot;

namespace Gde.Game;

/// <summary>Walking, driving and the camera of the local player.</summary>
public partial class Main
{
    private Node3D _walker = null!, _car = null!;
    private double _walkX, _walkY, _walkZ, _cameraYaw, _cameraPitch = 0.35, _walkSpeed;
    private double _x, _y, _z, _heading, _speed, _previousX, _previousY, _previousHeading, _travelled, _autoSpeed = 25;
    private bool _driving;

    private double FocusX => _driving ? _x : _walkX;
    private double FocusY => _driving ? _y : _walkY;
    private double FocusZ => _driving ? _z : _walkZ;
    private WorldPos Focus => new(FocusX, FocusY, FocusZ);

    private Vehicle? MyVehicle => _session.Vehicles.VehicleOf(Me);
    private bool OnTrain => _session.Trains?.Rider(Me) is not null;
    private bool OnBus => _session.Buses?.Riding(Me) is not null;

    /// <summary>Something else moves the player: a train, a bus, a balloon, a glider or a pigeon.</summary>
    private bool OnJourney => _session.Journeys.Of(Me) is not null || (_transport?.Journey is not null);
    private bool Carried => OnTrain || OnBus || OnJourney || _craft?.Balloon is not null || (_transport?.Carries ?? false);

    private void SetupPlayer(double x, double y, Dictionary<string, string> args, bool atHome)
    {
        _autoSpeed = Number(args, "--speed", 25);
        _walker = new Node3D { Visible = false };
        AddChild(_walker);
        _car = new Node3D();
        // in a benchmark run the route drives this car instead of the simulation
        if (!_manual) _car.AddChild(new MeshInstance3D { Mesh = new BoxMesh { Size = new Vector3(1.8f, 1.2f, 4.2f) }, Position = new Vector3(0, 0.8f, 0), MaterialOverride = new StandardMaterial3D { AlbedoColor = new Color(0.7f, 0.05f, 0.05f) } });
        AddChild(_car);

        if (atHome)
        {
            StartAtHome();
            return;
        }
        (_x, _y) = (x, y);
        _z = _walkZ = _session.World.GroundHeight(x, y);
        (_walkX, _walkY) = (x + 2.5, y);
        var (from, next) = (_route.At(0), _route.At(8));
        _heading = _cameraYaw = Math.Atan2(next.X - from.X, next.Y - from.Y);
        (_previousX, _previousY, _previousHeading) = (_x, _y, _heading);
        var own = _session.Vehicles.Spawn("mug", _x, _y, Math.PI / 2 - _heading);
        _driving = true;
        if (!_manual) return;
        // --at starts on foot beside the car; otherwise at the wheel. You have to be at the car to get in.
        _session.Simulation.Enqueue(new MoveCommand(Me, new WorldPos(_x, _y), Math.PI / 2 - _heading));
        if (args.ContainsKey("--at")) _driving = false;
        else _session.Simulation.Enqueue(new EnterVehicle(Me, own.Id));
    }

    private void StartAtHome()
    {
        (_walkX, _walkY, _walkZ) = (HomeStart.WalkX, HomeStart.WalkY, _session.World.GroundHeight(HomeStart.WalkX, HomeStart.WalkY));
        _heading = _cameraYaw = Math.PI / 2 - HomeStart.WalkAngle;
        _walker.Rotation = new Vector3(0, (float)_heading, 0);
        (_x, _y, _z) = (HomeStart.CarX, HomeStart.CarY, _session.World.GroundHeight(HomeStart.CarX, HomeStart.CarY));
        (_previousX, _previousY) = (_x, _y);
        _session.Vehicles.Spawn("escapade", HomeStart.CarX, HomeStart.CarY, HomeStart.CarAngle);
        _session.Simulation.Enqueue(new MoveCommand(Me, Focus, HomeStart.WalkAngle));
    }

    private bool Held(string action) => _manual && !Capturing && _input.Held(action);

    /// <summary>Throttle, steer and handbrake of this player; --demo holds the throttle.</summary>
    private (double Throttle, double Steer, double Handbrake) Driving()
    {
        if (!_manual || Capturing) return default;
        var (throttle, steer, brake) = _input.Drive();
        return (_demo ? 1 : throttle, steer, brake);
    }

    /// <summary>A screen has the keys: the game must not read movement.</summary>
    private bool Capturing => (_nav?.Capturing ?? false) || (_sheet?.Visible ?? false) || (_counter?.IsOpen ?? false) || _rebind is not null || (_photo?.Active ?? false) || (_director?.Filming ?? false);

    private void Simulate(double delta)
    {
        _accumulator = Math.Min(_accumulator + delta, 0.25);
        while (_accumulator >= Simulation.TickSeconds)
        {
            _accumulator -= Simulation.TickSeconds;
            Steer();
            var before = _session.Simulation.TickCount;
            if (_lan is null) _session.Step();
            else _lan.Tick();
            FrameProbe.Mark(FramePart.World);
            // no step (no host yet): the events of the last one must not happen again
            if (_session.Simulation.TickCount != before) AfterTick();
            FrameProbe.Mark(FramePart.Fill);
        }
        Follow(delta);
    }

    // game/js/laadarm.js: Z lifts, X lowers, comma and period tip the bucket
    private (double Arm, double Bucket) LoaderKeys(string vehicle) => vehicle != "laadmachine" ? default :
        ((Held("vehicle_seat") ? 1 : 0) - (Held("vehicle_trailer") ? 1 : 0), (Held("vehicle_gear_down") ? 1 : 0) - (Held("vehicle_gear_up") ? 1 : 0));

    /// <summary>What the player wants this tick.</summary>
    private void Steer()
    {
        if (_craft is not null && (_craft.Craft is not null || _craft.Balloon is not null))
            _craft.BeforeTick();
        else if (MyVehicle is not null)
        {
            var (throttle, steer, brake) = Driving();
            var (arm, bucket) = LoaderKeys(MyVehicle.Spec.Id);
            Send(new DriveCommand(Me, HeldThrottle(throttle, brake), steer, brake, arm, bucket, Sprint: Held("vehicle_boost")));
        }
        else if (!Carried)
            Send(new MoveCommand(Me, Focus with { Height = FocusZ + _stance.Height }, Math.PI / 2 - _heading));
    }

    /// <summary>Smooths the own vehicle between ticks, and follows whatever carries the player.</summary>
    private void Follow(double delta)
    {
        if (!_manual) return;
        if (MyVehicle is { } mine)
        {
            _driving = true;
            var blend = _accumulator / Simulation.TickSeconds;
            var heading = Math.PI / 2 - mine.Heading;
            _x = _previousX + (mine.X - _previousX) * blend;
            _y = _previousY + (mine.Y - _previousY) * blend;
            _z = mine.Z;
            _heading = _previousHeading + Math.IEEERemainder(heading - _previousHeading, Math.Tau) * blend;
            _speed = mine.Speed;
            _cameraYaw += Math.IEEERemainder(_heading - _cameraYaw, Math.Tau) * Math.Min(1, delta * Math.Abs(_speed) * 0.15);
            return;
        }
        if (_driving)
        {
            // out of the vehicle, however that happened
            _driving = false;
            _speed = 0;
            (_walkX, _walkY, _walkZ) = (_x + Math.Cos(_heading) * 1.8, _y - Math.Sin(_heading) * 1.8, _z);
        }
        if (Carried && _session.Simulation.Find(Me) is { } player)
            (_walkX, _walkY, _walkZ) = (player.Position.X, player.Position.Y, player.Position.Height);
    }

    private void Walk(double delta)
    {
        _walkSpeed = 0;
        StepStance(delta);
        if (_driving || Carried || Capturing || _room is { Open: true } || (_activities?.CapturesMovement ?? false) || (_combat?.Downed ?? false)) return;
        var (side, forward) = _manual ? _input.Move() : default;
        if (_demo) forward = 1;
        var length = Math.Min(1, Math.Sqrt(side * side + forward * forward));
        if (length < 0.05) return;
        var angle = _cameraYaw + Math.Atan2(-side, forward);
        var speed = (_stance.Crouching ? Gde.Moves.Stance.CrouchSpeed : Held("foot_run") ? 5.5 : 2.4) * (_combat?.WalkFactor ?? 1) * length;
        var pace = speed * delta;
        double dx = Math.Sin(angle) * pace, dy = Math.Cos(angle) * pace;
        _walker.Rotation = new Vector3(0, (float)angle, 0);
        _heading = angle;
        _walkSpeed = speed;
        if (_interiors?.TryMove(ref _walkX, ref _walkY, dx, dy) ?? false) return;
        var reach = 1 + 0.4 / Math.Max(pace, 1e-3);
        var terrain = _session.World.Terrain!;
        // a mission may open a building, and whoever is still inside afterwards walks out
        var open = (_session.StoryWorld.OpenArea(Me)?.Contains(new WorldPos(_walkX + dx, _walkY + dy)) ?? false) || terrain.InBuilding(_walkX, _walkY);
        if (!open && (!_session.World.Clear(_walkX, _walkY, _walkX + dx * reach, _walkY + dy * reach)
            || !terrain.CanWalk(_walkX, _walkY, _walkX + dx * reach, _walkY + dy * reach, _walkZ))) return;
        _walkX += dx;
        _walkY += dy;
        _walkZ = terrain.GroundHeight(_walkX, _walkY, _walkZ);
    }

    private void FollowRoute(double delta)
    {
        _travelled += _autoSpeed * Math.Min(delta, 0.05);
        (_x, _y) = _route.At(_travelled);
        _z = _session.World.GroundHeight(_x, _y);
        var ahead = _route.At(_travelled + 6);
        var target = Math.Atan2(ahead.X - _x, ahead.Y - _y);
        _heading += Math.IEEERemainder(target - _heading, Math.Tau) * Math.Min(1, delta * 6);
    }

    private Vector3 Scene(double x, double y, double height) => new((float)(x - _originX), (float)height, (float)(y - _originY));

    private void PlaceCamera(double delta)
    {
        _car.Position = Scene(_x, _y, _z);
        if (!_driving) _walker.Position = Scene(_walkX, _walkY, _walkZ + _stance.Height);
        if (_director?.Filming ?? false) return;
        if (_craft?.Camera(_camera, delta, _originX, _originY) ?? false) return;
        _camera.Fov = _fov;
        if (!_driving && _interiors is not null && _interiors.Camera(_walkX, _walkY, _originX, _originY, _cameraYaw, out var inside, out var target))
        {
            (inside.Y, target.Y) = (inside.Y + (float)_walkZ, target.Y + (float)_walkZ);
            _camera.Position = inside;
            _camera.LookAt(target);
            return;
        }
        if (EyeCamera()) return;
        var yaw = _manual ? _cameraYaw : _heading;
        var body = _driving ? _car.Position : _walker.Position;
        var distance = _driving || OnTrain || OnBus || OnJourney ? 14f : 6f;
        var pitch = _manual ? _cameraPitch : 0.46;
        var back = new Vector3((float)(-Math.Sin(yaw) * Math.Cos(pitch)), (float)Math.Sin(pitch), (float)(-Math.Cos(yaw) * Math.Cos(pitch)));
        var wanted = body + Vector3.Up * 1.2f + back * Unblocked(back, distance);
        _camera.Position = _ready ? _camera.Position.Lerp(wanted, (float)Math.Min(1, delta * 8)) : wanted;
        // the camera never goes under the ground behind the player
        var floor = (float)_session.World.Terrain!.TerrainHeight(_camera.Position.X + _originX, _camera.Position.Z + _originY) + 0.5f;
        if (_camera.Position.Y < floor) _camera.Position = new Vector3(_camera.Position.X, floor, _camera.Position.Z);
        _camera.LookAt(body + Vector3.Up * 1.5f);
        if (_servicesView is not null) _camera.Position += _servicesView.CameraShake() * _shake;
    }

    // the camera comes closer rather than look from inside a building
    private float Unblocked(Vector3 back, float distance)
    {
        if (!_manual) return distance;
        var reach = distance;
        while (reach > 2 && !_session.World.Clear(FocusX, FocusY, FocusX + back.X * reach, FocusY + back.Z * reach)) reach -= 0.5f;
        return reach;
    }

    /// <summary>Puts the player somewhere else at once (hospital, travel); the world there loads behind the message.</summary>
    private void Relocate(WorldPos to)
    {
        if (MyVehicle is not null) Send(new ExitVehicle(Me));
        _driving = false;
        _speed = 0;
        (_walkX, _walkY, _walkZ) = (to.X, to.Y, _session.World.GroundHeight(to.X, to.Y));
        _ready = false;
        _hud?.Say("ui.loading");
    }

    /// <summary>A save slot was applied to the simulation: take over where the player now is.</summary>
    private void AfterLoad()
    {
        var player = _session.Simulation.Join(Me, "speler");
        _driving = MyVehicle is not null;
        if (MyVehicle is { } mine) (_x, _y, _z, _heading) = (mine.X, mine.Y, mine.Z, Math.PI / 2 - mine.Heading);
        else
        {
            (_walkX, _walkY, _walkZ) = (player.Position.X, player.Position.Y, player.Position.Height);
            if (_session.Vehicles.Vehicles is [var car, ..]) (_x, _y, _z, _heading) = (car.X, car.Y, car.Z, Math.PI / 2 - car.Heading);
        }
        (_previousX, _previousY, _previousHeading) = (_x, _y, _heading);
        _speed = 0;
        _cameraYaw = _heading;
        _director?.Reset();
        _nav?.AfterLoad();
        _combat?.Reset();
        _retry = null;
        // the simulation does not save how angry drivers may get: tell it again
        _rageTold = default;
        // the world around the new place loads behind the loading message
        _ready = false;
        // a save of another seat: the screens are built for that one, after this click is done
        if (Me != _screenPlayer) Callable.From(RebindScreenToMe).CallDeferred();
    }
}

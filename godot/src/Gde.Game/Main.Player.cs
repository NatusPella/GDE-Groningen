using Gde.Core;
using Gde.Moves;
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
    // in a seat of the simulation, so that getting out is noticed
    private bool _seated;
    private readonly Solid[] _solids = new Solid[128];

    private double FocusX => _driving ? _x : _walkX;
    private double FocusY => _driving ? _y : _walkY;
    private double FocusZ => _driving ? _z : _walkZ;
    private WorldPos Focus => new(FocusX, FocusY, FocusZ);

    private Vehicle? MyVehicle => _session.Vehicles.VehicleOf(Me);
    private bool OnTrain => _session.Trains?.Rider(Me) is not null;
    private bool OnBus => _session.Buses?.Riding(Me) is not null;

    /// <summary>Something else moves the player: a train, a bus, a balloon, a glider or a pigeon.</summary>
    private bool Carried => OnTrain || OnBus || _craft?.Balloon is not null || (_transport?.Carries ?? false);

    private void SetupPlayer(double x, double y, Dictionary<string, string> args)
    {
        _autoSpeed = Number(args, "--speed", 25);
        _walker = new Node3D { Visible = false };
        AddChild(_walker);
        _car = new Node3D();
        // in a benchmark run the route drives this car instead of the simulation
        if (!_manual) _car.AddChild(new MeshInstance3D { Mesh = new BoxMesh { Size = new Vector3(1.8f, 1.2f, 4.2f) }, Position = new Vector3(0, 0.8f, 0), MaterialOverride = new StandardMaterial3D { AlbedoColor = new Color(0.7f, 0.05f, 0.05f) } });
        AddChild(_car);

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
            if (_lan is null) _session.Step();
            else _lan.Tick();
            AfterTick();
        }
        Follow(delta);
    }

    /// <summary>What the player wants this tick.</summary>
    private void Steer()
    {
        // before anything is sent: a move from the old seat would undo the spot the simulation chose
        if (MyVehicle is null) LeaveVehicle();
        if (_craft is not null && (_craft.Craft is not null || _craft.Balloon is not null))
            _craft.BeforeTick();
        else if (MyVehicle is not null)
        {
            var (throttle, steer, brake) = Driving();
            Send(new DriveCommand(Me, HeldThrottle(throttle, brake), steer, brake, Sprint: Held("vehicle_boost")));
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
            _driving = _seated = true;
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
        LeaveVehicle();
        if (Carried && _session.Simulation.Find(Me) is { } player)
            (_walkX, _walkY, _walkZ) = (player.Position.X, player.Position.Y, player.Position.Height);
    }

    // out of the vehicle, however that happened: the simulation knows where there was room
    private void LeaveVehicle()
    {
        if (!_seated || _session.Simulation.Find(Me) is not { } player) return;
        _seated = _driving = false;
        _speed = 0;
        (_walkX, _walkY, _walkZ) = (player.Position.X, player.Position.Y, player.Position.Height);
    }

    private ReadOnlySpan<Solid> Solids() => _solids.AsSpan(0, _fleet.CopySolids(_solids, _walkX, _walkY));

    private void Walk(double delta)
    {
        _walkSpeed = 0;
        StepStance(delta);
        if (_driving || Carried || Capturing || (_activities?.CapturesMovement ?? false) || (_combat?.Downed ?? false)) return;
        var (side, forward) = _manual ? _input.Move() : default;
        if (_demo) forward = 1;
        var length = Math.Min(1, Math.Sqrt(side * side + forward * forward));
        if (length < 0.05)
        {
            // a car that stops on top of somebody: they step out of it
            double px = _walkX, py = _walkY;
            if (OnFoot.PushOut(ref px, ref py, _walkZ, Solids())) WalkTo(px, py);
            return;
        }
        var angle = _cameraYaw + Math.Atan2(-side, forward);
        var speed = (_stance.Crouching ? Gde.Moves.Stance.CrouchSpeed : Held("foot_run") ? 5.5 : 2.4) * (_combat?.WalkFactor ?? 1) * length;
        var pace = speed * delta;
        double dx = Math.Sin(angle) * pace, dy = Math.Cos(angle) * pace;
        _walker.Rotation = new Vector3(0, (float)angle, 0);
        _heading = angle;
        _walkSpeed = speed;
        if (_interiors?.TryMove(ref _walkX, ref _walkY, dx, dy) ?? false) return;
        var (tx, ty) = (_walkX + dx, _walkY + dy);
        // along the side of a vehicle, never through it
        OnFoot.PushOut(ref tx, ref ty, _walkZ, Solids());
        WalkTo(tx, ty);
    }

    private void WalkTo(double x, double y)
    {
        double dx = x - _walkX, dy = y - _walkY, step = Math.Sqrt(dx * dx + dy * dy);
        if (step < 1e-4) return;
        // the body reaches a little further than the step
        var reach = 1 + 0.4 / Math.Max(step, 1e-3);
        double toX = _walkX + dx * reach, toY = _walkY + dy * reach;
        var terrain = _session.World.Terrain!;
        var clear = _session.World.Clear(_walkX, _walkY, toX, toY) && terrain.Clear(_walkX, _walkY, toX, toY);
        var allowed = OnFoot.StepAllowed(
            _session.StoryWorld.OpenArea(Me)?.Contains(new WorldPos(x, y)) ?? false,
            clear, clear && terrain.CanWalk(_walkX, _walkY, toX, toY, _walkZ),
            terrain.InBuilding(_walkX, _walkY), terrain.CanStand(toX, toY, _walkZ));
        if (!allowed) return;
        (_walkX, _walkY) = (x, y);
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
        var distance = _driving || OnTrain || OnBus ? 14f : 6f;
        var pitch = _manual ? _cameraPitch : 0.46;
        var focus = body + Vector3.Up * 1.2f;
        Vector3 Back(double tilt) => new((float)(-Math.Sin(yaw) * Math.Cos(tilt)), (float)Math.Sin(tilt), (float)(-Math.Cos(yaw) * Math.Cos(tilt)));
        var wanted = focus + Back(pitch) * distance;
        if (_manual)
        {
            var (arm, tilt) = OnFoot.CameraArm(distance, pitch, (d, p) => Unwalled(focus + Back(p) * (float)d), (d, p) => InVehicle(focus + Back(p) * (float)d));
            wanted = focus + Back(tilt) * (float)arm;
        }
        _camera.Position = _ready ? _camera.Position.Lerp(wanted, (float)Math.Min(1, delta * 8)) : wanted;
        // easing towards it may cut a corner: then jump
        if (_manual && (!Unwalled(_camera.Position) || InVehicle(_camera.Position))) _camera.Position = wanted;
        // the camera never goes under the ground behind the player
        var floor = (float)_session.World.Terrain!.TerrainHeight(_camera.Position.X + _originX, _camera.Position.Z + _originY) + 0.5f;
        if (_camera.Position.Y < floor) _camera.Position = new Vector3(_camera.Position.X, floor, _camera.Position.Z);
        _camera.LookAt(body + Vector3.Up * 1.5f);
        if (_servicesView is not null) _camera.Position += _servicesView.CameraShake() * _shake;
    }

    // no wall between the player and this point of the scene
    private bool Unwalled(Vector3 at) => _session.World.Clear(FocusX, FocusY, at.X + _originX, at.Z + _originY);

    // on foot, the own car is as solid to the camera as any other
    private bool InVehicle(Vector3 at) => !_driving && OnFoot.Inside(at.X + _originX, at.Z + _originY, at.Y, Solids());

    /// <summary>Puts the player somewhere else at once (hospital, travel); the world there loads behind the message.</summary>
    private void Relocate(WorldPos to)
    {
        if (MyVehicle is not null) Send(new ExitVehicle(Me));
        _driving = _seated = false;
        _speed = 0;
        (_walkX, _walkY, _walkZ) = (to.X, to.Y, _session.World.GroundHeight(to.X, to.Y));
        _ready = false;
        _hud?.Say("ui.loading");
    }

    /// <summary>A save slot was applied to the simulation: take over where the player now is.</summary>
    private void AfterLoad()
    {
        var player = _session.Simulation.Join(Me, "speler");
        _driving = _seated = MyVehicle is not null;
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
        // the world around the new place loads behind the loading message
        _ready = false;
    }
}

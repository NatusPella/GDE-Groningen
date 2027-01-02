using Gde.Core;
using Gde.Moves;
using Gde.Game.VehicleModels;
using Gde.Vehicles;
using Gde.World;
using Gde.Game.Settings;
using Godot;

namespace Gde.Game;

/// <summary>Walking, driving and the camera of the local player.</summary>
public partial class Main
{
    private Node3D _walker = null!, _car = null!;
    private double _walkX, _walkY, _walkZ, _cameraYaw, _cameraPitch = FollowRig.DefaultPitch, _walkSpeed;
    private double _x, _y, _z, _heading, _speed, _travelled, _autoSpeed = 25;
    private bool _driving;
    // in a seat of the simulation, so that getting out is noticed
    private bool _seated;
    // the own vehicle and whatever carries the player, between their last two ticks
    private readonly Driving.TickPose _ownPose = new(), _carriedPose = new();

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
        SetupCameraLog(args);
        _walker = new Node3D { Visible = false };
        AddChild(_walker);
        _car = new Node3D();
        // in a benchmark run the route drives this car instead of the simulation
        if (!_manual) _car.AddChild(RouteCar());
        AddChild(_car);

        if (atHome)
        {
            StartAtHome();
            return;
        }
        // a place inside a building (a shop's map point) would show nothing but the inside of its walls
        _session.World.Terrain!.OpenSpot(x, y, 2.5, out var car, out var walker);
        (_x, _y) = (car.X, car.Y);
        _z = _walkZ = _session.World.GroundHeight(car.X, car.Y);
        (_walkX, _walkY) = (walker.X, walker.Y);
        // starting inside a building (--at): the car waits on the nearest road
        if (args.ContainsKey("--at") && (_session.InHall(x, y) || _session.World.Terrain!.InBuilding(x, y))
            && _session.World.Terrain!.NearestRoad(x, y, out var road, out _))
        {
            (_x, _y, _walkX, _walkY) = (road.X, road.Y, x, y);
            _z = _session.World.GroundHeight(_x, _y);
            _walkZ = _session.World.GroundHeight(x, y);
        }
        var (from, next) = (_route.At(0), _route.At(8));
        _heading = _cameraYaw = Math.Atan2(next.X - from.X, next.Y - from.Y);
        PlaceForCameraLog(args);
        var own = _session.Vehicles.Spawn(args.GetValueOrDefault("--camera-vehicle") ?? "mug", _x, _y, Math.PI / 2 - _heading);
        _driving = true;
        if (!_manual) return;
        // --at starts on foot beside the car; otherwise at the wheel. You have to be at the car to get in.
        _session.Simulation.Enqueue(new MoveCommand(Me, args.ContainsKey("--at") ? new WorldPos(_walkX, _walkY) : new WorldPos(_x, _y), Math.PI / 2 - _heading));
        if (args.ContainsKey("--at") && _cameraLog is null || _cameraScene is "balloon" or "bus" or "train" or "guest") _driving = false;
        else _session.Simulation.Enqueue(new EnterVehicle(Me, own.Id));
    }

    private MeshInstance3D RouteCar()
    {
        var car = new MeshInstance3D { Mesh = VehicleModels.Models.Mesh(_session.VehicleCatalog["mug"]) };
        VehicleModels.Models.Apply(car, OwnPaint);
        return car;
    }

    // the direction of the front of the flat, towards the garage
    private const double AlongHomeFront = -1.06;

    private void StartAtHome()
    {
        (_walkX, _walkY, _walkZ) = (HomeStart.WalkX, HomeStart.WalkY, _session.World.GroundHeight(HomeStart.WalkX, HomeStart.WalkY));
        _heading = _cameraYaw = Math.PI / 2 - HomeStart.WalkAngle;
        // the camera looks along the front of the flat, not at it and not out of it: the car is in view, the camera has
        // room behind the player, and walking forward leads along the front instead of pushing the camera into it
        _cameraYaw = AlongHomeFront;
        _walker.Rotation = new Vector3(0, (float)_heading, 0);
        (_x, _y, _z) = (HomeStart.CarX, HomeStart.CarY, _session.World.GroundHeight(HomeStart.CarX, HomeStart.CarY));
        _session.Vehicles.Spawn("escapade", HomeStart.CarX, HomeStart.CarY, HomeStart.CarAngle);
        _session.Simulation.Enqueue(new MoveCommand(Me, Focus, HomeStart.WalkAngle));
    }

    private bool Held(string action) => _manual && !Capturing && _input.Held(action);

    private double _drunkShare = 1;
    private double Drunk => _session.StoryWorld.DrunkOf(Me) * _drunkShare;
    private static double DrunkClock => Time.GetTicksMsec() / 1000.0;

    /// <summary>Throttle, steer and handbrake of this player; --demo holds the throttle.</summary>
    private (double Throttle, double Steer, double Handbrake) Driving()
    {
        if (!_manual || Capturing) return default;
        // in the parking garage the car of the simulation stands still at the entrance
        if (_hall is not null) return (0, 0, 1);
        if (_cameraLog is not null && (!Guest && MyVehicle is { } piloted)) return Pilot(piloted.X, piloted.Y, piloted.Heading, piloted.Speed);
        if (_cameraLog is not null && Guest && _lan!.Guest!.TryGetMyVehicle(out var ridden)) return Pilot(ridden.Position.X, ridden.Position.Y, ridden.Heading, ridden.Speed);
        var (throttle, steer, brake) = _input.Drive();
        return (_demo ? 1 : throttle, steer, brake);
    }

    /// <summary>A screen has the keys: the game must not read movement.</summary>
    private bool Capturing => (_nav?.Capturing ?? false) || (_sheet?.Visible ?? false) || (_counter?.IsOpen ?? false) || _rebind is not null || (_photo?.Active ?? false) || (_lookout?.Active ?? false) || (_director?.Locks ?? false) || (_credits?.Playing ?? false) || _room is { Open: true };

    private void Simulate(double delta)
    {
        _accumulator = Math.Min(_accumulator + delta, 0.25);
        // a jump within a tick stops the ticks: the next ones wait behind the loading screen
        while (_ready && _accumulator >= Simulation.TickSeconds)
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
        if (SteerForCameraLog()) return;
        // before anything is sent: a move from the old seat would undo the spot the simulation chose
        if (MyVehicle is null) LeaveVehicle();
        if (_worldHeld) return;
        // a pad has no run button to spare while seated: the previous-weapon bumper does it too, as in the JavaScript game
        if (_sitting && (Held("foot_run") || (_input.Device == Controls.InputDevice.Pad && Held("foot_weapon_prev"))))
            Send(new Gde.Environment.HurryTimeCommand(Me));
        if (_craft is not null && (_craft.Craft is not null || _craft.Balloon is not null))
            _craft.BeforeTick();
        else if (MyVehicle is not null)
        {
            var (throttle, steer, brake) = Driving();
            var (arm, bucket) = LoaderKeys(MyVehicle.Spec.Id);
            if (Math.Abs(MyVehicle.Speed) >= 1) steer = Math.Clamp(steer + Gde.Story.DrunkRules.Sway(Drunk, DrunkClock), -1, 1);
            Send(Drive(MyVehicle.Spec.Family, DoorsShut(MyVehicle.Id.Value, HeldThrottle(Controls.Feel.Pedal(throttle, MyVehicle.Speed, MyVehicle.Spec.TopSpeed), brake), MyVehicle.Speed), steer, brake, arm, bucket));
        }
        else if (!Carried)
            Send(new MoveCommand(Me, Focus with { Height = FocusZ + _stance.Height - _dive.Depth }, Math.PI / 2 - _heading));
    }

    /// <summary>Smooths the own vehicle between ticks, and follows whatever carries the player.</summary>
    private void Follow(double delta)
    {
        if (!_manual) return;
        if (_craft is not null) _craft.Blend = _accumulator / Simulation.TickSeconds;
        if (MyVehicle is { } mine)
        {
            _driving = _seated = true;
            if (!_ownPose.Holds(mine.Id.Value)) TickOwn(mine);
            ShowOwn();
            _speed = mine.Speed;
            _cameraYaw += Math.IEEERemainder(_heading - _cameraYaw, Math.Tau) * Math.Min(1, delta * Math.Abs(_speed) * Handling.Recenter(_options.CameraBack));
            return;
        }
        _ownPose.Reset();
        LeaveVehicle();
        ShowCarried();
    }

    private void TickOwn(Vehicle mine) => _ownPose.Tick(mine.Id.Value, new(mine.X, mine.Y, mine.Z, Math.PI / 2 - mine.Heading));

    private void ShowOwn()
    {
        var at = _ownPose.At(_accumulator / Simulation.TickSeconds);
        (_x, _y, _z, _heading) = (at.X, at.Y, at.Height, at.Heading);
    }

    private void TickCarried(WorldPos at) => _carriedPose.Tick(Me.Value, new(at.X, at.Y, at.Height, 0));

    // trains and buses are drawn between two ticks: whoever sits in one, and the camera, go along the same way
    private void ShowCarried()
    {
        if (!Carried || !_carriedPose.Holds(Me.Value))
        {
            _carriedPose.Reset();
            return;
        }
        var at = _carriedPose.At(_accumulator / Simulation.TickSeconds);
        (_walkX, _walkY, _walkZ) = (at.X, at.Y, at.Height);
    }

    // out of the vehicle, however that happened: the simulation knows where there was room (or water to swim in)
    private void LeaveVehicle()
    {
        if (!_seated || _session.Simulation.Find(Me) is not { } player) return;
        _seated = _driving = false;
        _speed = 0;
        (_walkX, _walkY, _walkZ) = (player.Position.X, player.Position.Y, player.Position.Height);
    }

    private void FollowRoute(double delta)
    {
        _travelled += _autoSpeed * Math.Min(delta, 0.05);
        (_x, _y) = _route.At(_travelled);
        _z = _session.World.GroundHeight(_x, _y);
        _car.Rotation = new Vector3(0, (float)_heading, 0);
        var ahead = _route.At(_travelled + 6);
        var target = Math.Atan2(ahead.X - _x, ahead.Y - _y);
        _heading += Math.IEEERemainder(target - _heading, Math.Tau) * Math.Min(1, delta * 6);
    }

    private bool _snapCamera;
    // where the follow camera trails to, and where it was put; another camera in between starts the trail anew
    private Vector3 _followAt, _followShown, _followWanted;
    private float _followLift;
    private readonly Driving.ArmEase _arm = new();
    private readonly Driving.HeightEase _focusHeight = new();
    private Vector3 _pivotWas;

    private Vector3 Scene(double x, double y, double height) => new((float)(x - _originX), (float)height, (float)(y - _originY));

    private readonly Driving.CameraBlend _blend = new();
    private Transform3D _rawCamera, _shownCamera;

    // The depth buffer is 24 bit (Godot takes D24S8 where the card has it), so reverse-Z does not help and the step
    // between two depths is about d² / (near × 2²⁴). With the engine's 5 cm near plane that is 11 cm at 300 m: road
    // paint, paving and water flicker in the distance. The near plane therefore stands as far out as the view allows.
    private const double NearClose = 0.08, NearFollow = 0.25, NearHigh = 1.5;

    private void SetNearPlane()
    {
        if (_vr is not null) return;
        var near = NearClose;
        if (!InCabin && !FirstPerson && !UnderRoof)
        {
            var height = _camera.Position.Y - _session.World.Terrain!.TerrainHeight(_originX + _camera.Position.X, _originY + _camera.Position.Z);
            // high above everything nothing comes close but what one flies in, ten metres off
            near = Math.Clamp(height * 0.02, NearFollow, NearHigh);
        }
        _camera.Near = (float)near;
    }

    // getting in or out and another view ease over instead of jumping
    private void PlaceCamera(double delta)
    {
        // the follow camera eases from where it stood itself, not from the blend that was shown
        if (_blend.Running && _camera.Transform == _shownCamera) _camera.Transform = _rawCamera;
        PlaceStand(delta);
        if ((_director?.Filming ?? false) || TrailerCamera() || TestCamera())
        {
            _blend.Reset();
            return;
        }
        _rawCamera = _camera.Transform;
        var at = _camera.Position;
        var turn = _camera.Quaternion;
        var (to, look, fov) = _blend.Step(Stand(), new System.Numerics.Vector3(at.X, at.Y, at.Z),
            new System.Numerics.Quaternion(turn.X, turn.Y, turn.Z, turn.W), _camera.Fov, delta, !_options.ReduceMotion);
        if (!_blend.Running) return;
        _camera.Transform = _shownCamera = new Transform3D(new Basis(new Quaternion(look.X, look.Y, look.Z, look.W).Normalized()), new Vector3(to.X, to.Y, to.Z));
        _camera.Fov = fov;
    }

    private void ShiftCameraBlend(Vector3 shift)
    {
        _blend.Shift(new System.Numerics.Vector3(shift.X, shift.Y, shift.Z));
        _rawCamera.Origin += shift;
        _followAt += shift;
        _followShown += shift;
        _followWanted += shift;
        _pivotWas += shift;
        _shownCamera.Origin += shift;
    }

    // on foot, at the wheel (per vehicle), through your own eyes, in the cabin or carried
    private long Stand() => (long)(MyVehicle?.Id.Value ?? 0) * 16
        + (_driving ? 1 : 0) + (InCabin || FirstPerson ? 2 : 0) + (OnTrain || OnBus || OnJourney ? 4 : 0);

    private float? _swimLevel;

    // the camera of a swimmer rides on a calm water line instead of bobbing along (game/js/swimcam.js)
    private float? SwimAnchor(double delta)
    {
        var terrain = _session.World.Terrain!;
        if (!terrain.IsDeepWater(_walkX, _walkY)) return _swimLevel = null;
        var level = (float)terrain.WaterLevel(_walkX, _walkY) - 0.5f;
        if (_walkZ > level + 2) return _swimLevel = null;
        var from = _swimLevel ?? level;
        return _swimLevel = from + Math.Clamp((level - from) * (float)Math.Min(1, delta * 5), -5 * (float)delta, 5 * (float)delta);
    }

    private void PlaceStand(double delta)
    {
        _car.Position = Scene(_x, _y, _z);
        if (!_driving) _walker.Position = Scene(_walkX, _walkY, _walkZ + _stance.Height - _dive.Depth);
        if (_vr is not null)
        {
            PlaceVr(delta);
            return;
        }
        OpeningHandOver();
        if (_director?.Filming ?? false) return;
        if (TrailerCamera() || TestCamera()) return;
        if (FinishCamera(delta) || RevealCamera(delta) || CarbidIntroCamera(delta) || LookCamera(delta)) return;
        WatchOutskirts();
        if (!Ui.UiTheme.Calm && OutskirtsCamera(delta)) return;
        if (!_driving && _storyRoom is { } room && room.Camera(_camera, new WorldPos(_walkX, _walkY), _cameraYaw, _originX, _originY)) return;
        if (!InCabin && (_craft?.Camera(_camera, delta, _originX, _originY, drawn: _driving ? new Driving.Pose(_x, _y, _z, Math.PI / 2 - _heading) : null) ?? false)) return;
        var fov = _fov + (_driving ? (float)(Handling.SpeedFov(_speed, _options) + _lean.Fov) : 0);
        _camera.Fov = fov;
        if (_combat is not null) _combat.Fov = fov;
        if (GarageCamera()) return;
        if (UnderCamera(delta) || ForumCamera(delta) || MuseumCamera()) return;
        if (RideShots(delta)) return;
        if (!_driving && _interiors is not null && _interiors.Camera(_walkX, _walkY, _originX, _originY, _cameraYaw, out var inside, out var target))
        {
            (inside.Y, target.Y) = (inside.Y + (float)_walkZ, target.Y + (float)_walkZ);
            _camera.Position = inside;
            // somebody who stands where the camera looks from has no direction to look in
            if (inside.DistanceSquaredTo(target) > 1e-4f) _camera.LookAt(target);
            return;
        }
        if (EyeCamera() || DirectorCamera()) return;
        var yaw = ViewYaw;
        var cut = TurnedRound() | _snapCamera;
        _snapCamera = false;
        var body = _driving ? _car.Position : _walker.Position;
        var rig = OnTrain || OnBus || OnJourney ? new FollowRig(14, 1.2, 0)
            : _driving && MySpec() is { } own ? FollowRig.Of(own, Models.Mesh(own).GetAabb().End.Y) : FollowRig.Foot;
        var pitch = _manual ? _cameraPitch : FollowRig.DefaultPitch;
        var scenic = !_options.ClassicCamera && !(OnTrain || OnBus || OnJourney);
        if (scenic) pitch = Math.Max(pitch - FollowRig.ScenicDrop, MinPitch);
        // in the open, high up or at speed: a little more of the horizon, and never below a view that keeps the road
        var horizon = scenic && !(_sitting || LookingBack) ? Horizon(body, yaw, cut, delta) : 0;
        pitch = Math.Max(pitch - horizon * Gde.Game.Driving.HorizonEase.MaxDrop, Math.Min(pitch, LowestHorizonPitch));
        if (!_driving && SwimAnchor(delta) is { } surface)
        {
            body.Y = surface;
            pitch = Math.Max(pitch, Mathf.DegToRad(4));
        }
        // in the private garage the roof is off: look down over its walls
        var garaged = Gde.Vehicles.HomeGaragePlan.Inside(FocusX, FocusY);
        if (garaged) pitch = Math.Max(pitch, Mathf.DegToRad(38));
        var back = new Vector3((float)(-Math.Sin(yaw) * Math.Cos(pitch)), (float)Math.Sin(pitch), (float)(-Math.Cos(yaw) * Math.Cos(pitch)));
        var trails = _ready && !cut && !LookingBack;
        if (!trails) _focusHeight.Reset();
        // the road is stepped: the camera looks at a height that goes over the steps evenly
        if (_driving) body.Y = (float)_focusHeight.Step(body.Y, delta);
        else _focusHeight.Reset();
        if (!_driving && !Ui.UiTheme.ReducedMotion) body.Y -= (float)_landDip;
        var pivot = body + Vector3.Up * (float)rig.Eye;
        var arm = rig.Radius * _options.CameraDistance * (scenic ? FollowRig.ScenicArm * (1 + horizon * Gde.Game.Driving.HorizonEase.MaxArm) : 1);
        if (_sitting && _seat is { } sat)
        {
            var (longest, lift) = Gde.Interiors.SitCamera.Of(sat.Kind);
            arm = Math.Min(arm, longest);
            pivot += Vector3.Up * (float)lift;
        }
        if (garaged) arm = Math.Min(arm, 5.5);
        var wanted = pivot + back * (float)arm;
        // looking back is rigid: a lagging camera would trail the car and look forward again
        var eased = wanted;
        if (trails)
        {
            // another camera moved it meanwhile: trail on from there
            var (from, before) = _camera.Position == _followShown ? (_followAt, _followWanted) : (_camera.Position, wanted);
            eased = Follow(from, before, wanted, delta);
        }
        else _followLift = 0;
        _followWanted = wanted;
        _followAt = eased;
        _camera.Position = Shorten(pivot, eased, trails, delta);
        // a wall right behind: rather than end up inside the player's head the camera rises and looks down on them
        var cramped = CloseArm - _camera.Position.DistanceTo(pivot);
        if (_manual && cramped > 0) _camera.Position = Unblocked(_camera.Position, _camera.Position + Vector3.Up * (float)(cramped * 1.3));
        // nor does it hang in a vehicle: it rises over it, quickly but not in one frame
        if (_manual)
        {
            var at = _camera.Position;
            var lift = (float)OnFoot.AboveVehicles(at.X + _originX, at.Z + _originY, at.Y, Solids(at.X + _originX, at.Z + _originY)) - at.Y;
            _followLift += (lift - _followLift) * (float)(1 - Math.Exp(-(lift > _followLift ? 15 : 4) * delta));
            if (_followLift > 0.001f) _camera.Position = Unblocked(pivot, at + Vector3.Up * _followLift);
        }
        // the camera never goes under the ground behind the player, and hovers above water
        var terrain = _session.World.Terrain!;
        double cx = _camera.Position.X + _originX, cy = _camera.Position.Z + _originY;
        var floor = (float)(terrain.IsDeepWater(cx, cy) ? terrain.WaterLevel(cx, cy) + 0.7 : Math.Max(terrain.TerrainHeight(cx, cy), terrain.BankTop(cx, cy) ?? double.MinValue) + 0.5);
        if (_camera.Position.Y < floor) _camera.Position = new Vector3(_camera.Position.X, floor, _camera.Position.Z);
        SeeOverBank(pivot, delta);
        _followShown = _camera.Position;
        // pulled in by a wall the camera looks less far ahead, or the player would drop out of the picture
        var reach = scenic && !(_sitting || garaged) ? rig.ScenicAhead(_driving) * Math.Clamp(_camera.Position.DistanceTo(pivot) / Math.Max(arm, 0.1), 0, 1) : rig.Ahead;
        var ahead = new Vector3((float)Math.Sin(yaw), 0, (float)Math.Cos(yaw)) * (float)reach;
        var looked = body + ahead + Vector3.Up * (float)(_driving ? rig.Eye * 0.85 : rig.Eye);
        // shortened all the way to what it looks at, it keeps its direction
        if (_camera.Position.DistanceSquaredTo(looked) > 1e-4f) _camera.LookAt(looked);
        if (Drunk > 0.005)
            _camera.RotateObjectLocal(Vector3.Back, (float)((Math.Sin(DrunkClock * 0.55) * 0.045 + Math.Sin(DrunkClock * 1.6) * 0.01) * Drunk));
        if (_servicesView is not null) _camera.Position += _servicesView.CameraShake() * _shake;
    }

    private float _bankLift;

    // a swimmer lies below the street: from just over the water the bank or the quay stands between, so the camera
    // goes up until it looks over the edge of it
    private void SeeOverBank(Vector3 pivot, double delta)
    {
        var at = _camera!.Position;
        var lift = 0f;
        if (!_driving && _swimLevel is not null)
        {
            var terrain = _session.World.Terrain!;
            var samples = new float?[8];
            for (var i = 0; i < samples.Length; i++)
            {
                var p = pivot.Lerp(at, (i + 1f) / samples.Length);
                double x = p.X + _originX, y = p.Z + _originY;
                if (!terrain.IsDeepWater(x, y)) samples[i] = (float)terrain.TerrainHeight(x, y);
            }
            var height = Gde.Game.Driving.BankSight.Height(pivot.Y, (float)terrain.TerrainHeight(at.X + _originX, at.Z + _originY), samples, new Vector2(at.X - pivot.X, at.Z - pivot.Z).Length());
            lift = Math.Max(0, height - at.Y);
        }
        _bankLift += (lift - _bankLift) * (float)(1 - Math.Exp(-(lift > _bankLift ? 8 : 3) * delta));
        if (_bankLift > 0.001f) _camera.Position = Unblocked(pivot, at + Vector3.Up * _bankLift);
    }

    private const float CloseArm = 1.6f;
    private const double LowestHorizonPitch = 9 * Math.PI / 180;

    // something in the way shortens the arm: eased, and looking a little ahead so that it has moved in time
    private Vector3 Shorten(Vector3 pivot, Vector3 wanted, bool trails, double delta)
    {
        var clear = ClearShare(pivot, wanted);
        var moved = pivot - _pivotWas;
        _pivotWas = pivot;
        if (!trails || moved.LengthSquared() > 400 || !(delta > 0))
        {
            _arm.Reset(clear);
            return pivot + (wanted - pivot) * (float)clear;
        }
        var speed = moved / (float)delta;
        var ahead = Math.Min(ClearShare(pivot + speed * 0.15f, wanted + speed * 0.15f), ClearShare(pivot + speed * 0.35f, wanted + speed * 0.35f));
        return pivot + (wanted - pivot) * (float)_arm.Step(clear, ahead, delta);
    }

    private static Vector3 Follow(Vector3 from, Vector3 before, Vector3 wanted, double delta)
    {
        static System.Numerics.Vector3 N(Vector3 v) => new(v.X, v.Y, v.Z);
        var to = Gde.Game.Driving.FollowEase.Step(N(from), N(before), N(wanted), delta);
        return new Vector3(to.X, to.Y, to.Z);
    }

    private bool _land;

    /// <summary>Puts the player somewhere else at once (hospital, travel); the world there loads behind the loading screen.</summary>
    private void Relocate(WorldPos to) => Relocate(to, leave: true);

    private void Relocate(WorldPos to, bool leave)
    {
        if (leave && MyVehicle is not null) Send(new ExitVehicle(Me));
        _driving = _seated = false;
        _speed = 0;
        // the height of the ground is asked once it is in: asking now would read it on this thread
        (_walkX, _walkY, _walkZ) = (to.X, to.Y, to.Height);
        _land = true;
        _ready = false;
        _room?.Abort();
        _hud?.Jumped();
    }

    // once the ground of a jump is in. A spot chosen before that may lie inside a building (the police station where an
    // arrest drops you is one): while its tile was not loaded nothing stood there, so step out now.
    private void Land()
    {
        if (!_session.Interiors.Holds(Me, _walkX, _walkY)) (_walkX, _walkY) = _session.World.Terrain!.OutOfBuilding(_walkX, _walkY);
        _walkZ = _session.World.GroundHeight(_walkX, _walkY);
    }

    // what this screen remembers of the game before: after "Nieuw spel" or a load it must not carry on
    private void ForgetLastGame()
    {
        _dialogue?.Reset();
        ForgetTalk();
        _careerFilms = new Story.CareerFilms(_session.Football.Career);
        _creditsDue = false;
        // or the wardrobe "follows the story" back and undoes who was chosen
        _tessa = _session.Story.IsTessa(Me);
    }

    private bool _wakeInside;

    // the opening starts before the door: going in is the first thing to do
    private bool OpeningAtDoor => !_session.Story.IsDone(Me, "h1x-flat");

    private bool _openingFilms;

    // the first hand-over after the opening: at eye height behind the player, looking at the own front door
    private void OpeningHandOver()
    {
        if (_session.Story.ActivityOf(Me)?.Step.Id == "M00" || _openingFilms && (_director?.Playing ?? false))
        {
            _openingFilms = true;
            return;
        }
        if (!_openingFilms) return;
        _openingFilms = false;
        var (dx, dy) = (HomeStart.DoorX - _walkX, HomeStart.DoorY - _walkY);
        if (_driving || Carried || dx * dx + dy * dy > 30 * 30) return;
        _heading = _cameraYaw = Math.Atan2(dx, dy);
        _cameraPitch = EyePitch;
        _snapCamera = true;
        _walker.Rotation = new Vector3(0, (float)_heading, 0);
        Send(new MoveCommand(Me, Focus, Math.PI / 2 - _heading));
    }

    /// <summary>The camera tilt at about eye height (the follow camera looks at 1.3 m).</summary>
    private const double EyePitch = 0.09;

    // "Binnen starten" (spawnbinnen.js): at home one is upstairs, not before the lobby door
    private void WakeInside()
    {
        if (!_wakeInside || !_ready) return;
        _wakeInside = false;
        if (OpeningAtDoor || !_options.StartInside || _driving || Carried || Guest || (_director?.Playing ?? false) || _session.Story.MissionOf(Me) is not null
            || _session.Police.Status(Me).Stars > 0 || _session.Economy.Home.Active(Me) != Gde.Economy.HomeSystem.Flat
            || Math.Abs(_walkX - HomeStart.WalkX) + Math.Abs(_walkY - HomeStart.WalkY) > 40) return;
        _room?.Show(Me);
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
        _ownPose.Reset();
        _carriedPose.Reset();
        _speed = 0;
        _cameraYaw = _heading;
        _director?.Reset();
        _room?.Abort();
        _nav?.AfterLoad();
        _combat?.Reset();
        _retry = null;
        ForgetLastGame();
        _wakeInside = true;
        _openingFilms = false;
        // the simulation does not save how angry drivers may get: tell it again
        _rageTold = default;
        // the world around the new place loads behind the loading screen
        _land = false;
        _ready = false;
        // a save of another seat: the screens are built for that one, after this click is done
        if (Me != _screenPlayer) Callable.From(RebindScreenToMe).CallDeferred();
    }
}

using Gde.Economy;
using Gde.Moves;
using Godot;

namespace Gde.Game;

/// <summary>The body of the local player on foot, the net for whoever is stuck, and the camera that stays outside buildings.</summary>
public partial class Main
{
    private WalkerBody? _body;
    private readonly StuckNet _stuck = new();
    private bool _jumpPressed, _bodyStale = true;
    private double _poleHeld;

    private readonly Solid[] _solids = new Solid[128];
    private readonly SphereShape3D _lens = new() { Radius = 0.25f };
    private PhysicsShapeQueryParameters3D? _sight;
    private RayCast3D? _ray;

    private void Walk(double delta)
    {
        var crouched = _stance.Crouching;
        WalkBody(delta);
        // the searchlight of a mission judges a crouching player differently
        if (crouched != _stance.Crouching) Send(new Gde.Story.SetCrouching(Me, _stance.Crouching));
    }

    private readonly Gde.Moves.LandDust _landDust = new();
    // the view gives in for a moment where the feet land
    private double _landDip;

    private void WalkBody(double delta)
    {
        _walkSpeed = 0;
        _landDip *= Math.Exp(-delta * 9);
        var jump = _jumpPressed && !Capturing;
        _jumpPressed = false;
        // the pole: hold to charge, let go to jump
        var pole = 0.0;
        if (!_driving && !Capturing && Held("foot_pole")) _poleHeld += delta;
        else if (_poleHeld > 0)
        {
            pole = Math.Min(1, _poleHeld / PoleVault.ChargeSeconds);
            _poleHeld = 0;
        }
        if (!_driving) _hold.Release();
        WatchVehicle(delta);
        if (_driving || Carried || (_combat?.Downed ?? false))
        {
            _stance.Reset();
            _bodyStale = true;
            return;
        }
        var frozen = Capturing || _room is { Open: true } || (_activities?.CapturesMovement ?? false);
        var (side, forward) = _manual && !frozen ? _vr is null ? _input.Move() : _vrWalk : default;
        if (_demo && !frozen) forward = 1;
        // sitting stays put; the stick or a jump is getting up
        if (_sitting)
        {
            _stance.Reset();
            if (jump || side * side + forward * forward > 0.12) Send(new StandCommand(Me));
            return;
        }
        var length = Math.Min(1, Math.Sqrt(side * side + forward * forward));
        if (length < 0.05) length = 0;
        var angle = _cameraYaw + Math.Atan2(-side, forward) + Gde.Story.DrunkRules.Wander(Drunk, DrunkClock);
        var crouch = !Capturing && Held("foot_sneak");
        var sprint = Held("foot_run") || _vrRun;
        var pace = (_stance.Crouching ? Gde.Moves.Stance.CrouchSpeed : PoliceLimited(sprint ? Gde.Moves.Stance.RunSpeed : Gde.Moves.Stance.WalkSpeed)) * (_combat?.WalkFactor ?? 1) * _session.CollectionRewards.Pace(Me) * length;
        (angle, pace) = EasePace(angle, pace, delta);

        // indoors the rooms decide where somebody can go
        double step = pace * delta, dx = Math.Sin(angle) * step, dy = Math.Cos(angle) * step;
        if (GarageWalk(delta, dx, dy, jump, crouch, angle, pace)) return;
        if (ForumWalk(delta, dx, dy, jump, crouch, angle, pace)) return;
        if (MuseumWalk(delta, dx, dy, jump, crouch, angle, pace)) return;
        var moved = pace > 0 && (_interiors?.TryMove(ref _walkX, ref _walkY, dx, dy) ?? false);
        var floor = _interiors?.FloorAt(_walkX, _walkY);
        if (moved || floor is not null)
        {
            // the floor of the room or hall, which need not be the ground under the building
            if (floor is { } height) _walkZ = height;
            if (jump) _stance.Jump();
            _stance.Step(delta, crouch);
            if (moved) Face(angle, pace);
            _bodyStale = true;
            return;
        }

        var body = _body ??= new WalkerBody(_session.World.Terrain!, _stance) { Props = _session.Breakables, Platforms = _session.Transit is { } rail ? new PlatformFloors(rail.Platforms.Select(p => p.Points)) : null };
        // anything else may have moved the player: travel, a load, the hospital, an activity
        if (_bodyStale || body.X != _walkX || body.Y != _walkY || body.Z != _walkZ) body.Place(_walkX, _walkY, _walkZ);
        _bodyStale = false;
        body.BreathUse = _session.CollectionRewards.BreathUse(Me);
        body.InAlgae = _session.Services.Incidents.AlgaeAt(new Gde.Core.WorldPos(_walkX, _walkY)) != Gde.Services.AlgaeEffect.None;
        // a mission may open a building
        var open = pace > 0 && (_session.StoryWorld.OpenArea(Me)?.Contains(new Gde.Core.WorldPos(_walkX + dx, _walkY + dy)) ?? false);
        var impact = body.Step(delta, new WalkInput(angle, pace, sprint && length > 0, crouch, jump, open, pole, _options.Glide && !frozen && Held("foot_jump")), _session.Vehicles.Vehicles, Solids(_walkX, _walkY));
        (_walkX, _walkY, _walkZ) = (body.X, body.Y, body.Z);
        if (_landDust.Step(body.Speed, impact, _stance.Crouching, delta) is > 0 and var puffs) _effects.FootDust(body.X, body.Y, body.Z, puffs);
        if (impact >= Gde.Moves.LandDust.LandFrom) _landDip = Math.Min(0.22, impact * 0.028) * Math.Min(1, (double)_shake);
        if (body.VaultRefused) _hud?.Say("moves.pole.short");
        if (impact > WalkerHazardSystem.FallHurtSpeed) Send(new HardLanding(Me, impact));
        if (pace > 0 || body.Speed > 0 || body.Climbing || body.Vaulting) Face(body.Facing, body.Speed);
    }

    // the vehicles as drawn: the same for host and guest, parked, driving and police alike
    private ReadOnlySpan<Solid> Solids(double x, double y) => _solids.AsSpan(0, _fleet.CopySolids(_solids, x, y));

    private double _paceX, _paceY;

    // getting going and coming to a halt take a moment (footfeel.js): stopping quicker than starting, so it is never ice
    private (double Angle, double Pace) EasePace(double angle, double pace, double delta)
    {
        const double Start = 14, Stop = 20, Still = 0.12;
        var k = 1 - Math.Exp(-(pace == 0 ? Stop : Start) * delta);
        _paceX += (Math.Sin(angle) * pace - _paceX) * k;
        _paceY += (Math.Cos(angle) * pace - _paceY) * k;
        var eased = Math.Sqrt(_paceX * _paceX + _paceY * _paceY);
        if (pace == 0 && eased < Still) (_paceX, _paceY, eased) = (0, 0, 0);
        return eased == 0 ? (angle, 0) : (Math.Atan2(_paceX, _paceY), eased);
    }

    private void Face(double angle, double speed)
    {
        _walker.Rotation = new Vector3(0, (float)angle, 0);
        _heading = angle;
        _walkSpeed = speed;
    }

    private void WatchVehicle(double delta)
    {
        var mine = MyVehicle is { } v && v.Driver == Me ? v : null;
        var (hint, free) = _stuck.Step(delta, mine is not null, mine is not null && Driving().Throttle > 0, mine?.Speed ?? 0, Held("vehicle_unstuck") || _input.Device == Controls.InputDevice.Pad && Held("vehicle_siren"));
        if (hint) _hud?.Say(_input.Device == Controls.InputDevice.Pad ? "moves.stuck.pad" : "moves.stuck");
        if (free) Send(new FreeVehicle(Me));
    }

    /// <summary>"Vastgelopen?" from the menu: the vehicle or the player goes to the closest road.</summary>
    private void Unstuck()
    {
        if (Carried || ShowStuckOffer()) return;
        FreeMe();
    }

    private void FreeMe()
    {
        if (MyVehicle is not null)
        {
            Send(new FreeVehicle(Me));
            return;
        }
        if (!_session.World.Terrain!.NearestRoad(_walkX, _walkY, out var spot, out _)) return;
        // whatever holds somebody indoors lets go: a building, the own room upstairs, a garage, a seat (#2067)
        if (_session.Interiors.InsideOf(Me) != 0) Send(new Gde.Interiors.LeaveBuilding(Me));
        _room?.Abort();
        if (_hall is not null) CloseHall();
        if (_sitting) Send(new StandCommand(Me));
        (_walkX, _walkY, _walkZ) = (spot.X, spot.Y, spot.Height);
        _bodyStale = true;
        _hud?.Say("moves.freed");
    }

    /// <summary>
    /// The camera comes closer rather than look through a building: a ball swept from the player against the
    /// walls the streamer put in the physics server (what a SpringArm3D does, without its frame of delay).
    /// </summary>
    private Vector3 Unblocked(Vector3 pivot, Vector3 wanted) => pivot + (wanted - pivot) * (float)ClearShare(pivot, wanted);

    /// <summary>The part of the way from the player to the camera that is free.</summary>
    private double ClearShare(Vector3 pivot, Vector3 wanted)
    {
        if (!_manual) return 1;
        var bank = BeforeBank(pivot, wanted);
        _sight ??= new PhysicsShapeQueryParameters3D { Shape = _lens };
        _sight.Transform = new Transform3D(Basis.Identity, pivot);
        _sight.Motion = wanted - pivot;
        var swept = (double)GetWorld3D().DirectSpaceState.CastMotion(_sight)[0];
        // the swept ball ignores what it already touches where it starts (a car against a facade), and the camera
        // ended up inside the house: a ray from the same spot does not. A node, so that asking costs no allocation
        var length = (wanted - pivot).Length();
        if (length < 0.01f) return Math.Min(bank, swept);
        if (_ray is null) AddChild(_ray = new RayCast3D { Enabled = false, TopLevel = true, CollisionMask = uint.MaxValue });
        _ray.GlobalPosition = pivot;
        _ray.TargetPosition = wanted - pivot;
        _ray.ForceRaycastUpdate();
        if (!_ray.IsColliding()) return Math.Min(bank, swept);
        return Math.Min(Math.Min(bank, swept), Math.Max(0, (pivot.DistanceTo(_ray.GetCollisionPoint()) - _lens.Radius) / length));
    }

    /// <summary>
    /// The part of the way to the camera before an abutment. A slope is no wall: there the camera rises over the ground.
    /// </summary>
    private double BeforeBank(Vector3 pivot, Vector3 wanted)
    {
        const float step = 0.4f, steep = 0.8f;
        if (_session.World.Terrain is not { } terrain) return 1;
        var way = wanted - pivot;
        var length = way.Length();
        // the ground under the last spot; the first is that of the player
        var ground = (double)pivot.Y;
        for (var d = 0f; d <= length; d += step)
        {
            var p = pivot + way * (d / length);
            double x = p.X + _originX, y = p.Z + _originY;
            var bank = terrain.BankTop(x, y);
            if (bank is { } top && top > ground + steep && top > p.Y) return Math.Max(0, d - step) / length;
            ground = bank ?? terrain.TerrainHeight(x, y);
        }
        return 1;
    }
}

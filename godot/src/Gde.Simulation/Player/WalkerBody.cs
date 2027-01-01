using Gde.Terrain;
using Gde.Vehicles;

namespace Gde.Moves;

public enum WaterState { Dry, Falling, Swimming, Climbing }

/// <summary>
/// What a player on foot wants this step. <paramref name="Angle"/> is 0 to the north and grows to the east;
/// <paramref name="Pace"/> is the speed on land in m/s, 0 when standing; <paramref name="Open"/> ignores walls.
/// </summary>
public readonly record struct WalkInput(double Angle, double Pace, bool Sprint, bool Crouch, bool Jump, bool Open, double Pole = 0, bool Glide = false);

/// <summary>
/// The body of one player on foot, from game/js/player.js: walking, falling off things, deep water, climbing
/// out and climbing onto a car roof. Run by the player's own game, like all walking; others see the position.
/// Deterministic for the same ground, input and step length, and a step does not allocate.
/// </summary>
public sealed partial class WalkerBody(TerrainWorld ground, Stance stance)
{
    public const double SwimSpeed = 1.8, SwimSprint = 3.0, ClimbTime = 0.6, RoofClimbTime = 0.55, RoofWalk = 2.2;
    private const double ClimbReach = 1.3, ClimbLand = 0.4, ClimbScan = 0.15, ClimbGrace = 0.7, SwimClear = 0.6;
    private const double VaultReach = 1.05, VaultRunReach = 0.45, ThrownSpeed = 18, HopSpeed = 1.5, Ledge = 0.4;
    private const int ClimbDirections = 16;

    /// <summary>game/js/zweefstand.js: from this height on, at these speeds down and forward.</summary>
    public const double GlideFrom = 4, GlideSink = 2.2, GlideSpeed = 7, GlideTurn = 1.6, GlideSeconds = 25;

    private double _glide, _glideAngle;
    /// <summary>Holding jump after a fall, sinking softly.</summary>
    public bool Gliding { get; private set; }

    private double _waterAngle, _vx, _vy, _climbTime, _fromX, _fromY, _fromZ, _toX, _toY, _toZ, _scan, _grace;
    private bool _spot;
    private double _spotX, _spotY;
    private Vehicle? _roof, _climbing;
    private double _along, _across;

    public double X, Y;
    /// <summary>The ground underfoot, or the water surface for a swimmer; <see cref="Stance.Height"/> comes on top.</summary>
    public double Z;

    public Stance Stance => stance;
    /// <summary>The street furniture, trees and fences nobody walks through; null in a world without them.</summary>
    public Gde.Breakables.IWalkerProps? Props { get; set; }
    public WaterState Water { get; private set; }
    /// <summary>Breath for sprinting in the water, 0 to 1.</summary>
    public double Stamina { get; private set; } = 1;
    /// <summary>How fast a sprint in the water uses the breath; below 1 for whoever has collected a lot.</summary>
    public double BreathUse { get; set; } = 1;
    /// <summary>Swimming through blue-green algae: slower, and the breath runs out by itself (player.js).</summary>
    public bool InAlgae { get; set; }
    public bool CanClimbOut => Water == WaterState.Swimming && _spot;
    public bool OnRoof => _roof is not null;
    public bool Climbing => Water == WaterState.Climbing || _climbing is not null || _toLedge;
    /// <summary>Metres per second over the ground in the last step.</summary>
    public double Speed { get; private set; }
    /// <summary>The way the body faces, as <see cref="WalkInput.Angle"/>.</summary>
    public double Facing { get; private set; }

    // the pole vault under way
    private readonly List<(double X, double Y, double Z)> _pole = new(PoleVault.Samples + 2);
    private double _poleTime, _poleSeconds, _poleBase, _poleCool;

    public bool Vaulting => _poleSeconds > 0;
    /// <summary>The last step was asked for a vault that would not make it.</summary>
    public bool VaultRefused { get; private set; }

    /// <summary>Puts the body somewhere at once: after driving, travelling, loading or being carried.</summary>
    public void Place(double x, double y, double z)
    {
        (X, Y, Z) = (x, y, z);
        (Water, _roof, _climbing, _spot, _vx, _vy, _grace, Speed) = (WaterState.Dry, null, null, false, 0, 0, 0, 0);
        (_poleSeconds, _poleCool) = (0, 0);
        (_onLedge, _toLedge) = (false, false);
        (Gliding, _glide) = (false, 0);
        stance.Reset();
    }

    /// <summary>One step. Returns the speed of a hard landing on solid ground, else 0.</summary>
    /// <param name="solids">The vehicles around, which nobody walks through.</param>
    public double Step(double delta, in WalkInput input, IReadOnlyList<Vehicle> vehicles, ReadOnlySpan<Solid> solids = default)
    {
        Speed = 0;
        _grace = Math.Max(0, _grace - delta);
        VaultRefused = false;
        _poleCool = Math.Max(0, _poleCool - delta);
        if (Vaulting) { Vault(delta); return 0; }
        if (input.Pace > 0) Facing = input.Angle;
        if (_climbing is not null) { ClimbRoof(delta); return 0; }
        if (_roof is not null) return Perched(delta, input);
        if (_toLedge) { ClimbLedge(delta); return 0; }
        if (_onLedge) return PerchedLedge(delta, input);
        if (Water == WaterState.Climbing) { ClimbOut(delta); return 0; }
        if (Water == WaterState.Swimming) { Swim(delta, input); return 0; }
        if (Water == WaterState.Falling) { Fall(delta); return 0; }

        // a boat left in deep water, or a bridge that ends under the feet
        if (Deep(X, Y)) { IntoWater(); return 0; }
        if (input.Pole >= PoleVault.MinCharge && !stance.Airborne && _poleCool <= 0)
        {
            if (!PoleVault.Plan(ground, X, Y, Z, Facing, input.Pole, _pole)) VaultRefused = true;
            else
            {
                (_poleTime, _poleSeconds) = (0, PoleVault.Arc(input.Pole).Seconds);
                _poleBase = Math.Min(Z, _pole[^1].Z);
                return 0;
            }
        }
        if (Glide(delta, input, solids)) return 0;
        if (input.Jump)
        {
            if (!stance.Airborne && (RoofAhead(input, vehicles) || VaultAhead(input, vehicles))) return 0;
            stance.Jump();
        }
        // standing still too: a car may stop on top of somebody, and they step out of it
        if (input.Pace > 0 || !solids.IsEmpty) Walk(delta, input, solids);
        return Water == WaterState.Dry ? stance.Step(delta, input.Crouch) : 0;
    }

    // one glide per fall: letting go is an ordinary fall from there
    private bool Glide(double delta, in WalkInput input, ReadOnlySpan<Solid> solids)
    {
        if (!stance.Airborne) _glide = 0;
        if (!input.Glide || !stance.Airborne || !Gliding && (stance.Height < GlideFrom || _glide > 0))
        {
            Gliding = false;
            return false;
        }
        if (!Gliding) (Gliding, _glideAngle) = (true, Facing);
        if ((_glide += delta) >= GlideSeconds) { Gliding = false; return false; }
        if (input.Pace > 0)
            _glideAngle += Math.Clamp(Math.IEEERemainder(input.Angle - _glideAngle, Math.Tau), -GlideTurn * delta, GlideTurn * delta);
        Facing = _glideAngle;
        Walk(delta, input with { Angle = _glideAngle, Pace = GlideSpeed }, solids);
        // into deep water: the water takes it from here
        if (Water == WaterState.Dry) stance.Sink(GlideSink * delta);
        if (!stance.Airborne) Gliding = false;
        return true;
    }

    private void Vault(double delta)
    {
        var f = Math.Min(1, (_poleTime += delta) / _poleSeconds) * (_pole.Count - 1);
        var i = Math.Min(_pole.Count - 2, (int)f);
        var (a, b, w) = (_pole[i], _pole[i + 1], f - i);
        (X, Y) = (a.X + (b.X - a.X) * w, a.Y + (b.Y - a.Y) * w);
        Speed = Math.Sqrt((b.X - a.X) * (b.X - a.X) + (b.Y - a.Y) * (b.Y - a.Y)) * (_pole.Count - 1) / _poleSeconds;
        var height = a.Z + (b.Z - a.Z) * w;
        if (_poleTime < _poleSeconds)
        {
            Z = _poleBase;
            stance.Perch(Math.Max(0, height - _poleBase));
            return;
        }
        (Z, _poleSeconds, _poleCool) = (_pole[^1].Z, 0, PoleVault.Cooldown);
        stance.Reset();
    }

    private bool Deep(double x, double y) => ground.IsDeepWater(x, y) && !ground.CanStand(x, y, Z);

    private void Walk(double delta, in WalkInput input, ReadOnlySpan<Solid> solids)
    {
        var pace = input.Pace * delta;
        double dx = Math.Sin(input.Angle) * pace, dy = Math.Cos(input.Angle) * pace;
        // along the side of a vehicle, never through it
        double tx = X + dx, ty = Y + dy;
        if (OnFoot.PushOut(ref tx, ref ty, Z + stance.Height, solids)) (dx, dy) = (tx - X, ty - Y);
        if (Props is not null && !input.Open)
        {
            (tx, ty) = (X + dx, Y + dy);
            Props.Push(ref tx, ref ty, Z + stance.Height, OnFoot.Radius, input.Pace, false);
            (dx, dy) = (tx - X, ty - Y);
        }
        var step = Math.Sqrt(dx * dx + dy * dy);
        if (step < 1e-4) return;
        // the body reaches a little further than the step
        var reach = 1 + 0.4 / Math.Max(step, 1e-3);
        double ax = X + dx * reach, ay = Y + dy * reach;
        if (!input.Open)
        {
            var clear = ground.Clear(X, Y, ax, ay, Z + stance.Height);
            // up on the roof of the home tower one is not "inside" it: the parapet and the hatch house hold
            var inside = ground.InBuilding(X, Y);
            if (ground.RoofAt(X, Y, Z) is not null) { if (!clear) return; }
            else if (!OnFoot.StepAllowed(clear, inside, !inside && ground.InBuilding(ax, ay), inside && ground.CanStand(ax, ay, Z))) return;
        }
        // just out of the water, holding the same key does not walk straight back in
        if (_grace > 0 && Deep(X + dx, Y + dy)) return;
        (X, Y, Speed, _vx, _vy) = (X + dx, Y + dy, input.Pace, dx / delta, dy / delta);
        if (Deep(X, Y)) { IntoWater(); return; }
        var height = Z + stance.Height;
        var next = ground.GroundHeight(X, Y, height);
        if (Platforms?.At(X, Y) is { } top && top <= height) next = Math.Max(next, top);
        // off an edge the drop becomes height above the ground, and gravity takes over
        if (next < Z - Ledge) stance.Drop(Z - next);
        Z = next;
    }

    /// <summary>Station platforms, walked on where somebody can reach them.</summary>
    public PlatformFloors? Platforms { get; set; }

    private void IntoWater()
    {
        var level = ground.WaterLevel(X, Y);
        stance.Drop(Z - level);
        Z = level;
        (_spot, _scan) = (false, 0);
        Water = WaterState.Falling;
    }

    private void Fall(double delta)
    {
        double x = X + _vx * delta, y = Y + _vy * delta;
        if (ground.IsDeepWater(x, y) && ground.Clear(X, Y, x, y)) (X, Y) = (x, y);
        else (_vx, _vy) = (0, 0);
        // water takes any fall
        stance.Step(delta, false);
        if (!stance.Airborne) (Water, _vx, _vy) = (WaterState.Swimming, 0, 0);
    }

    private void Swim(double delta, in WalkInput input)
    {
        if (!ground.IsDeepWater(X, Y)) { StandUp(); return; }
        Z = ground.WaterLevel(X, Y);
        var moving = input.Pace > 0;
        var sprint = input.Sprint && moving && Stamina > 0;
        Stamina = Math.Clamp(Stamina + (sprint ? -delta / 6 * BreathUse : delta / 5), 0, 1);
        if (moving) _waterAngle = input.Angle;
        if (InAlgae) Stamina = Math.Clamp(Stamina - delta * 0.32 * BreathUse, 0, 1);
        var speed = (!moving ? 0 : sprint ? SwimSprint : SwimSpeed) * (InAlgae ? Gde.Services.AlgaeEffect.InAlgae.Speed : 1);
        var k = Math.Min(1, delta * 3);
        _vx += (Math.Sin(_waterAngle) * speed - _vx) * k;
        _vy += (Math.Cos(_waterAngle) * speed - _vy) * k;
        Speed = Math.Sqrt(_vx * _vx + _vy * _vy);

        double x = X + _vx * delta, y = Y + _vy * delta;
        var blocked = false;
        if (Free(x, y)) (X, Y) = (x, y);
        else
        {
            blocked = true;
            if (Free(x, Y)) X = x;
            else if (Free(X, y)) Y = y;
        }

        if ((_scan -= delta) <= 0)
        {
            _scan = ClimbScan;
            _spot = FindClimbSpot();
        }
        if (_spot && (input.Jump || blocked && moving && ground.IsBank(_spotX, _spotY))) StartClimbOut();
    }

    // the body keeps off the quay and the houseboats; moving away from them is always possible
    private bool Free(double x, double y)
    {
        double dx = x - X, dy = y - Y, length = Math.Sqrt(dx * dx + dy * dy);
        if (length < 1e-9) return true;
        double px = x + dx / length * SwimClear, py = y + dy / length * SwimClear;
        return ground.IsWater(px, py) && ground.Clear(X, Y, px, py);
    }

    private void StandUp()
    {
        Water = WaterState.Dry;
        (_vx, _vy) = (0, 0);
        Z = ground.GroundHeight(X, Y);
        stance.Reset();
    }

    // game/js/player.js findClimbSpot: the first dry point each way, the best in the way the swimmer faces
    private bool FindClimbSpot()
    {
        var best = double.NegativeInfinity;
        for (var i = 0; i < ClimbDirections; i++)
        {
            var a = i * Math.Tau / ClimbDirections;
            double cx = Math.Sin(a), cy = Math.Cos(a);
            var edge = -1.0;
            for (var d = 0.2; d <= ClimbReach; d += 0.15)
                if (!ground.IsDeepWater(X + cx * d, Y + cy * d)) { edge = d; break; }
            if (edge < 0) continue;
            double x = X + cx * (edge + ClimbLand), y = Y + cy * (edge + ClimbLand);
            var score = Math.Cos(a - _waterAngle) - edge * 0.08;
            if (score <= best || ground.IsDeepWater(x, y) || ground.InBuilding(x, y) || !ground.Clear(X, Y, x, y)) continue;
            (best, _spotX, _spotY) = (score, x, y);
        }
        return best > double.NegativeInfinity;
    }

    private void StartClimbOut()
    {
        (_climbTime, _fromX, _fromY, _fromZ, _toX, _toY) = (0, X, Y, Z, _spotX, _spotY);
        _toZ = ground.GroundHeight(_toX, _toY);
        Facing = Math.Atan2(_toX - X, _toY - Y);
        (Water, _spot) = (WaterState.Climbing, false);
    }

    private void ClimbOut(double delta)
    {
        var k = Math.Min(1, (_climbTime += delta) / ClimbTime);
        var lift = Math.Sin(Math.Min(1, k / 0.6) * Math.PI / 2);
        var slide = Math.Max(0, (k - 0.45) / 0.55);
        slide = slide * slide * (3 - 2 * slide);
        (X, Y, Z) = (_fromX + (_toX - _fromX) * slide, _fromY + (_toY - _fromY) * slide, _fromZ + (_toZ - _fromZ) * lift);
        if (k < 1) return;
        (Water, _vx, _vy, _grace) = (WaterState.Dry, 0, 0, ClimbGrace);
    }

    /// <summary>The roof of a standing vehicle in metres (game/js/vaultkit.js), 0 when it cannot be climbed.</summary>
    public static double RoofHeight(VehicleSpec spec) => spec.Family != VehicleFamily.Car ? 0 : spec.Id switch
    {
        "quad" => 1.2,
        // vans and buses stay too tall (CLIMB_MAX_H 1.95)
        "ambulance" or "klusbus" or "klusbus-ladders" or "bezorgbus" or "wendbus" or "pakezel" or "trekkerlimo" or "fjordfrituur" => 0,
        _ => 1.5,
    };

    private static (double Along, double Across) Local(Vehicle v, double x, double y)
    {
        double c = Math.Cos(v.Heading), s = Math.Sin(v.Heading), dx = x - v.X, dy = y - v.Y;
        return (dx * c + dy * s, -dx * s + dy * c);
    }

    private static bool Over(Vehicle v, double along, double across) => Math.Abs(along) <= v.Spec.Length / 2 && Math.Abs(across) <= v.Spec.Width / 2;

    private bool RoofAhead(in WalkInput input, IReadOnlyList<Vehicle> vehicles)
    {
        var reach = VaultReach + (input.Sprint && input.Pace > 0 ? VaultRunReach : 0);
        double fx = Math.Sin(Facing), fy = Math.Cos(Facing);
        for (var i = 0; i < vehicles.Count; i++)
        {
            var v = vehicles[i];
            if (v.Wrecked || Math.Abs(v.Speed) > 3 || Math.Abs(v.Z - Z) > 1 || RoofHeight(v.Spec) <= 0) continue;
            if (Math.Abs(v.X - X) > v.Spec.Length + reach || Math.Abs(v.Y - Y) > v.Spec.Length + reach) continue;
            for (var d = 0.0; d <= reach; d += 0.1)
            {
                var (along, across) = Local(v, X + fx * d, Y + fy * d);
                if (!Over(v, along, across)) continue;
                _along = Math.Clamp(along, -v.Spec.Length / 2 + 0.3, v.Spec.Length / 2 - 0.3);
                _across = Math.Clamp(across, -v.Spec.Width / 2 + 0.3, v.Spec.Width / 2 - 0.3);
                (_climbing, _climbTime, _fromX, _fromY, _fromZ) = (v, 0, X, Y, Z);
                return true;
            }
        }
        return false;
    }

    private (double X, double Y) OnTop(Vehicle v)
    {
        double c = Math.Cos(v.Heading), s = Math.Sin(v.Heading);
        return (v.X + _along * c - _across * s, v.Y + _along * s + _across * c);
    }

    private void ClimbRoof(double delta)
    {
        var v = _climbing!;
        if (Math.Abs(v.Speed) > 6) { _climbing = null; stance.Reset(); return; }
        var k = Math.Min(1, (_climbTime += delta) / RoofClimbTime);
        var e = k * k * (3 - 2 * k);
        var (x, y) = OnTop(v);
        (X, Y) = (_fromX + (x - _fromX) * e, _fromY + (y - _fromY) * e);
        stance.Perch(RoofHeight(v.Spec) * Math.Sin(Math.Min(1, k * 1.4) * Math.PI / 2));
        if (k >= 1) (_climbing, _roof) = (null, v);
    }

    private double Perched(double delta, in WalkInput input)
    {
        var v = _roof!;
        if (input.Pace > 0)
        {
            double wx = Math.Sin(input.Angle) * RoofWalk * delta, wy = Math.Cos(input.Angle) * RoofWalk * delta;
            double c = Math.Cos(v.Heading), s = Math.Sin(v.Heading);
            _along += wx * c + wy * s;
            _across += -wx * s + wy * c;
            Speed = RoofWalk;
        }
        (X, Y) = OnTop(v);
        Z = v.Z;
        stance.Perch(RoofHeight(v.Spec));
        var off = v.Wrecked || Math.Abs(v.Speed) > ThrownSpeed || v.Driver is not null && Math.Abs(v.Speed) > 8 || !Over(v, _along, _across);
        if (!off && !input.Jump) return 0;
        _roof = null;
        if (input.Jump) stance.Hop(HopSpeed);
        // beside the car the street may be lower than under its wheels
        var next = ground.GroundHeight(X, Y, Z + stance.Height);
        if (next < Z - Ledge) stance.Drop(Z - next);
        Z = next;
        return stance.Step(delta, false);
    }
}

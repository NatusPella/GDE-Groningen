using Gde.Core;

namespace Gde.Combat;

/// <summary>Somebody who can be aimed at, as this machine sees them.</summary>
public readonly record struct AimTarget(EntityId Id, double X, double Y, bool Hostile, bool Floored);

/// <summary>
/// The auto-aim of game/js/aimassist.js: holding the aim button locks softly onto the best target in a cone around
/// the camera, never through a wall; a flick or the next-target key switches; firing from the hip bends a few degrees
/// towards a target close to the crosshair. All of it belongs to the player at this screen: only the angle of the
/// attack command changes, so nothing of it goes over the network. Angles are atan2(dy, dx) in the world.
/// </summary>
public sealed class AimAssist(ICombatSurroundings around)
{
    private const double LockCone = 0.45, KeepCone = 0.8, MaxLockRange = 34, TrackRate = 9, HipCone = 0.1, HipBend = 0.07, MeleeCone = 1.2;
    public const double FlickPixels = 70, FlickWindow = 0.18;
    /// <summary>A sweep this long within one window lets go when nobody stands on that side.</summary>
    public const double ReleasePixels = 3 * FlickPixels;
    // a free aim takes hold again when the hand rests with somebody under the crosshair
    private const double RestSeconds = 0.35, RestPixels = 2;
    // a controller is coarser than a mouse, and up close a person is wide
    private const double PadHipCone = 0.17, PadHipBend = 0.12, CloseReach = 0.5, CloseFrom = 0.08;

    private double _flick, _flickLeft, _lastX, _lastY, _velX, _velY;
    private bool _free, _wasAiming, _lost;
    private double _rest;
    private AimTarget _target;

    public EntityId? Locked { get; private set; }
    public AimTarget? Target => Locked is null ? null : _target;

    public void Clear()
    {
        Locked = null;
        (_flick, _free, _wasAiming, _lost, _rest) = (0, false, false, false, 0);
    }

    /// <summary>
    /// One frame. <paramref name="mouse"/> is the sideways movement of this frame in pixels, positive to the right.
    /// Returns how far the camera should turn towards the target this frame (world angle).
    /// </summary>
    public double Update(double delta, WorldPos from, double yaw, double weaponRange, bool aiming, double mouse, bool next, ReadOnlySpan<AimTarget> targets)
    {
        var was = _wasAiming;
        _wasAiming = aiming && weaponRange > 0;
        if (!_wasAiming)
        {
            Locked = null;
            (_flick, _free, _lost) = (0, false, false);
            return 0;
        }
        var range = Math.Min(MaxLockRange, weaponRange * 1.15);
        // a locked target that is gone is let go; a new one is picked below
        // after somebody is gone only an attacker is taken by itself: the aim does not wander on to a bystander
        if (Locked is { } held && !Find(targets, held, out _target)) (Locked, _lost) = (null, true);

        _flickLeft -= delta;
        if (_flickLeft <= 0) (_flick, _flickLeft) = (0, FlickWindow);
        _flick += mouse;
        var flick = Math.Abs(_flick) > FlickPixels ? Math.Sign(_flick) : 0;

        // a flick with nothing beside it frees the aim until the key or a new press
        if (next || !was) (_free, _lost) = (false, false);
        if (_free)
        {
            _rest = Math.Abs(mouse) <= RestPixels ? _rest + delta : 0;
            if (_rest < RestSeconds || Best(targets, from, yaw, HipCone, range) is null) return 0;
            _free = false;
        }

        if (flick != 0 && Locked is not null)
        {
            // a nudge with nobody on that side is the player correcting, not letting go
            if (Neighbour(targets, from, yaw, range, flick) is { } beside) (_, _flick) = (Lock(beside), 0);
            else if (Math.Abs(_flick) > ReleasePixels) (Locked, _free, _flick, _rest) = (null, true, 0, 0);
        }
        else if (next && Locked is not null)
        {
            if (Cycle(targets, from, yaw, range) is { } following) Lock(following);
        }
        else if (Locked is null && Best(targets, from, yaw, LockCone, range, _lost) is { } best) Lock(best);
        if (_free || Locked is null) return 0;

        double dx = _target.X - from.X, dy = _target.Y - from.Y, off = Turn(Math.Atan2(dy, dx) - yaw);
        if (Math.Sqrt(dx * dx + dy * dy) > range * 1.2 || Math.Abs(off) > KeepCone || Walled(from, _target.X, _target.Y))
        {
            Locked = null;
            return 0;
        }
        // smoothed velocity, to lead a target that moves
        if (delta > 0)
        {
            var k = Math.Min(1, delta * 8);
            _velX += ((_target.X - _lastX) / delta - _velX) * k;
            _velY += ((_target.Y - _lastY) / delta - _velY) * k;
        }
        (_lastX, _lastY) = (_target.X, _target.Y);
        return off * Math.Min(1, delta * TrackRate);
    }

    /// <summary>The direction a shot leaves in: at the locked target, or bent a little towards one near the crosshair.</summary>
    public double FireAngle(WorldPos from, double angle, double speed, double range, ReadOnlySpan<AimTarget> targets, bool pad = false)
    {
        if (Locked is not null)
        {
            double dx = _target.X - from.X, dy = _target.Y - from.Y;
            var lead = Math.Min(0.6, Math.Sqrt(dx * dx + dy * dy) / (speed > 0 ? speed : 55));
            // faster than this is a jump, not movement
            if (_velX * _velX + _velY * _velY > 25 * 25) lead = 0;
            return Math.Atan2(dy + _velY * lead, dx + _velX * lead);
        }
        if (range <= 0 || Best(targets, from, angle, pad ? PadHipCone : HipCone, range) is not { } near) return angle;
        var bend = (pad ? PadHipBend : HipBend)
            + Math.Max(0, CloseReach / Math.Sqrt(Square(near.X - from.X) + Square(near.Y - from.Y)) - CloseFrom);
        return angle + Math.Clamp(Turn(Math.Atan2(near.Y - from.Y, near.X - from.X) - angle), -bend, bend);
    }

    public double? LockedDistance(WorldPos from) =>
        Locked is null ? null : Math.Sqrt(Square(_target.X - from.X) + Square(_target.Y - from.Y));

    /// <summary>Game/js/combat.js meleeLock: a swing turns to the nearest person in front, a little beyond its reach.</summary>
    public static double? Melee(WorldPos from, double angle, double reach, ReadOnlySpan<AimTarget> targets)
    {
        reach += 0.8;
        var score = double.MaxValue;
        double? found = null;
        foreach (var t in targets)
        {
            double dx = t.X - from.X, dy = t.Y - from.Y, d = Math.Sqrt(dx * dx + dy * dy);
            if (d > reach || d < 0.05) continue;
            var towards = Math.Atan2(dy, dx);
            var off = Math.Abs(Turn(towards - angle));
            if (off > MeleeCone || d + off * 2 >= score) continue;
            (score, found) = (d + off * 2, towards);
        }
        return found;
    }

    private bool Lock(in AimTarget t)
    {
        if (Locked != t.Id) (_velX, _velY, _lastX, _lastY) = (0, 0, t.X, t.Y);
        (Locked, _target, _lost) = (t.Id, t, false);
        return true;
    }

    private static bool Find(ReadOnlySpan<AimTarget> targets, EntityId id, out AimTarget found)
    {
        foreach (var t in targets)
            if (t.Id == id)
            {
                found = t;
                return true;
            }
        found = default;
        return false;
    }

    // inside the cone, in range and with a free line; off is the signed angle from the heading
    private bool Fits(in AimTarget t, WorldPos from, double yaw, double cone, double range, out double off, out double score)
    {
        double dx = t.X - from.X, dy = t.Y - from.Y, d = Math.Sqrt(dx * dx + dy * dy);
        (off, score) = (0, 0);
        if (d < 0.4 || d > range) return false;
        off = Turn(Math.Atan2(dy, dx) - yaw);
        // a near target is wide, so a bit more angle up close
        if (Math.Abs(off) > cone + Math.Min(0.25, 0.6 / d) || Walled(from, t.X, t.Y)) return false;
        score = Math.Abs(off) / cone + d / range * 0.45 - (t.Hostile ? 0.5 : 0) + (t.Floored ? 0.3 : 0);
        return true;
    }

    private AimTarget? Best(ReadOnlySpan<AimTarget> targets, WorldPos from, double yaw, double cone, double range, bool hostileOnly = false)
    {
        AimTarget? best = null;
        var lowest = double.MaxValue;
        foreach (var t in targets)
            if ((t.Hostile || !hostileOnly) && Fits(t, from, yaw, cone, range, out _, out var score) && score < lowest) (best, lowest) = (t, score);
        return best;
    }

    // the next target sideways: 1 is to the right on screen
    private AimTarget? Neighbour(ReadOnlySpan<AimTarget> targets, WorldPos from, double yaw, double range, int side)
    {
        var current = Turn(Math.Atan2(_target.Y - from.Y, _target.X - from.X) - yaw);
        AimTarget? pick = null;
        var nearest = double.MaxValue;
        foreach (var t in targets)
        {
            if (t.Id == Locked || !Fits(t, from, yaw, LockCone * 1.6, range, out var off, out _)) continue;
            var step = (off - current) * side;
            if (step > 0.01 && step < nearest) (pick, nearest) = (t, step);
        }
        return pick;
    }

    // from left to right and around
    private AimTarget? Cycle(ReadOnlySpan<AimTarget> targets, WorldPos from, double yaw, double range)
    {
        var current = Turn(Math.Atan2(_target.Y - from.Y, _target.X - from.X) - yaw);
        AimTarget? after = null, first = null;
        double afterOff = double.MaxValue, firstOff = double.MaxValue;
        foreach (var t in targets)
        {
            if (t.Id == Locked || !Fits(t, from, yaw, LockCone * 1.6, range, out var off, out _)) continue;
            if (off > current && off < afterOff) (after, afterOff) = (t, off);
            if (off < firstOff) (first, firstOff) = (t, off);
        }
        return after ?? first;
    }

    private bool Walled(WorldPos from, double x, double y) => around.WallOnPath(from, new WorldPos(x, y, from.Height), out _);

    private static double Square(double v) => v * v;

    private static double Turn(double angle) => Math.IEEERemainder(angle, Math.Tau);
}

using Gde.Core;
using Gde.Pedestrians;
using Gde.Police;
using Gde.Traffic;
using Gde.Vehicles;

namespace Gde.Combat;

/// <summary>
/// A cyclist was knocked off. <paramref name="Direction"/> is the way they are thrown (radians, world frame). How bad it looks
/// follows from the two speeds with <see cref="CombatMath.Rider"/>, with the gore choice of whoever looks (constitution 6c).
/// </summary>
public sealed record CyclistDown(long Cyclist, WorldPos Where, double Heading, double Direction, double BikeSpeed, double Closing,
    bool Melee, PlayerId? By, int Variant, bool Dropped = false) : IEvent;

/// <summary>
/// Cyclists of the traffic can be hit by a vehicle, pushed by a runner and struck (ADR 0065). The rider is made up and an adult;
/// there is no lasting loss: new cyclists ride in. It is part of the world, so every player sees the same fall.
/// </summary>
public sealed class CyclistSystem(TrafficSystem traffic, VehicleSystem vehicles) : ISystem
{
    public const double HitReach = 0.45, MinClosing = 2, PushReach = 0.9, PushSpeed = 4, MeleeReach = 2.2, MeleeAngle = 1.2;
    private const double FistClosing = 4.2, WeaponClosing = 6.5, FallHeard = 25;

    private readonly Dictionary<int, (double X, double Y, double Speed)> _walkers = [];
    private readonly Queue<MeleeSwung> _swings = new();

    public string Key => "traffic.cyclists";

    public void Tick(SimContext context)
    {
        Feet(context);
        while (_swings.TryDequeue(out var swing)) Strike(swing, context);
        var bikes = traffic.Vehicles;
        for (var i = 0; i < bikes.Length; i++)
        {
            var bike = bikes[i];
            if (bike.Kind != VehicleKind.Bike) continue;
            if (Hit(bike, context))
            {
                // the views were rebuilt
                bikes = traffic.Vehicles;
                i = -1;
            }
        }
    }

    public void On(IEvent happened, SimContext context)
    {
        if (happened is MeleeSwung swing) _swings.Enqueue(swing);
        if (happened is PlayerLeft left) _walkers.Remove(left.Player.Value);
    }

    public void Reset()
    {
        _walkers.Clear();
        _swings.Clear();
    }

    // traffic that knows no height is on the ground, wherever that is
    private static bool Apart(double height, double bike, double by) => bike != 0 && Math.Abs(height - bike) > by;

    // how fast everybody on foot goes: a runner pushes, a stroller does not
    private void Feet(SimContext context)
    {
        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
        {
            var p = players[i];
            var speed = 0.0;
            if (p.Connected && _walkers.TryGetValue(p.Id.Value, out var was))
            {
                var moved = Math.Sqrt((p.Position.X - was.X) * (p.Position.X - was.X) + (p.Position.Y - was.Y) * (p.Position.Y - was.Y)) / context.Delta;
                // a jump across the map is not running
                if (moved < 12) speed = was.Speed * 0.5 + moved * 0.5;
            }
            _walkers[p.Id.Value] = (p.Position.X, p.Position.Y, speed);
        }
    }

    private bool Hit(in VehicleView bike, SimContext context)
    {
        double bx = bike.Position.X, by = bike.Position.Y;
        var list = vehicles.Vehicles;
        for (var i = 0; i < list.Count; i++)
        {
            var v = list[i];
            if (v.Driver is not { } driver || v.Spec.Flies || v.Spec.Family == VehicleFamily.Boat || Apart(v.Z, bike.Position.Height, 3)) continue;
            double c = Math.Cos(v.Heading), s = Math.Sin(v.Heading), dx = bx - v.X, dy = by - v.Y;
            double along = Math.Max(0, Math.Abs(dx * c + dy * s) - v.Spec.Length / 2), side = Math.Max(0, Math.Abs(-dx * s + dy * c) - v.Spec.Radius);
            if (along * along + side * side > HitReach * HitReach) continue;
            double rx = c * v.Speed + v.DriftX - Math.Cos(bike.Heading) * bike.Speed, ry = s * v.Speed + v.DriftY - Math.Sin(bike.Heading) * bike.Speed;
            var closing = Math.Sqrt(rx * rx + ry * ry);
            // only when they come together, not while pulling away
            if (closing < MinClosing || rx * dx + ry * dy <= 0) continue;
            return Down(bike, Math.Atan2(ry, rx), closing, false, driver, context);
        }
        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
        {
            var p = players[i];
            if (!p.Connected || !_walkers.TryGetValue(p.Id.Value, out var walker) || walker.Speed < PushSpeed || vehicles.VehicleOf(p.Id) is not null) continue;
            double dx = bx - p.Position.X, dy = by - p.Position.Y;
            if (dx * dx + dy * dy > PushReach * PushReach || Apart(p.Position.Height, bike.Position.Height, 2)) continue;
            return Down(bike, Math.Atan2(dy, dx), walker.Speed, false, p.Id, context);
        }
        return false;
    }

    private void Strike(MeleeSwung swing, SimContext context)
    {
        if (context.Find(swing.Player) is not { Connected: true } player || vehicles.VehicleOf(player.Id) is not null) return;
        var bikes = traffic.Vehicles;
        for (var i = 0; i < bikes.Length; i++)
        {
            var bike = bikes[i];
            if (bike.Kind != VehicleKind.Bike) continue;
            double dx = bike.Position.X - player.Position.X, dy = bike.Position.Y - player.Position.Y;
            if (dx * dx + dy * dy > MeleeReach * MeleeReach || Math.Abs(CombatMath.AngleBetween(Math.Atan2(dy, dx), swing.Aim)) > MeleeAngle) continue;
            Down(bike, swing.Aim, swing.Weapon == "fists" ? FistClosing : WeaponClosing, true, player.Id, context);
            return;
        }
    }

    private bool Down(VehicleView bike, double direction, double closing, bool melee, PlayerId by, SimContext context)
    {
        if (!traffic.Remove(bike.Id)) return false;
        var onFoot = melee || vehicles.VehicleOf(by) is null;
        context.Publish(new CyclistDown(bike.Id, bike.Position, bike.Heading, direction, bike.Speed, closing, melee, by, bike.Variant, onFoot));
        // one report, as hitting somebody on foot (pedestrians.js throwRider: pedHit or pedKill)
        var dead = CombatMath.Rider(bike.Speed, closing, melee, false).Tier == RiderTier.Dead;
        context.Publish(new PoliceOffence(by, dead ? Offence.PedKill : Offence.PedHit, bike.Position));
        context.Publish(new PedestrianDisturbance(onFoot ? DisturbanceKind.Assault : DisturbanceKind.Crash, bike.Position, FallHeard));
        return true;
    }
}

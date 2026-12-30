using Gde.Core;
using Gde.Traffic;
using Gde.Vehicles;
using Gde.World;

namespace Gde.Breakables;

/// <summary>What stands in the way of somebody on foot.</summary>
public interface IWalkerProps
{
    /// <summary>Moves (x, y) out of everything solid. Feet is the absolute height under the walker.</summary>
    void Push(ref double x, ref double y, double feet, double radius, double speed, bool pedestrian);

    /// <summary>A standing thing at this spot, for whoever jumps at it; <paramref name="flat"/> when one can stand on it.</summary>
    bool Solid(double x, double y, double radius, double feet, out Obstacle found, out bool flat)
    {
        (found, flat) = (default, false);
        return false;
    }

    /// <summary>Appends the terrace chairs that stand (not knocked over) within reach.</summary>
    void Chairs(double x, double y, double reach, List<Prop> into) { }
}

/// <summary>A prop that was knocked over: where it stood, which way it flew and how hard.</summary>
public readonly record struct BrokenProp(long Key, double X, double Y, double Nx, double Ny, double Speed, long Tick);

/// <summary>By: who knocked it over, when it was a player who did.</summary>
public sealed record PropBroken(long Key, WorldPos Where, double Speed, InstanceKind Kind = default, PlayerId? By = null) : IEvent;

/// <summary>
/// Breakable street furniture (game/js/breakables.js). Below its break speed a prop is a solid post, above it it
/// falls; players on foot kick over the light ones. It is part of the world: the same for every player, and it
/// stands again after a while when nobody is near. Not saved, as in the JavaScript game.
/// </summary>
public sealed class BreakableSystem(VehicleSystem vehicles, PropField props) : ISystem, IWalkerProps
{
    private const double RestoreAfter = 180, RestoreDistance = 190, KickMin = 1.8, KickMax = 15, KickMass = 25, KickHeight = 1.3;
    // a low hedge takes 30% on the way in and then brings the car down to walking pace (impactclasses.js)
    private const double HedgeEntry = 0.7, HedgeTop = 6, HedgeDrag = 14, HedgeHold = 0.2;

    private readonly Dictionary<long, BrokenProp> _broken = [];
    // street lamps that were shot out: they stand, but dark
    private readonly Dictionary<long, BrokenProp> _dark = [];
    private readonly Dictionary<int, (double X, double Y)> _walked = [];
    private readonly List<Prop> _near = [];
    private readonly List<Prop> _walk = [];
    private readonly List<long> _gone = [];
    private readonly Dictionary<long, long> _hedged = [];

    public string Key => "world.breakables";

    /// <summary>The cars of the traffic: they knock over what they drive into, as in the JavaScript game.</summary>
    public TrafficSystem? Traffic { get; set; }

    public PropField Field => props;

    /// <summary>What lies flat now, by key.</summary>
    public IReadOnlyDictionary<long, BrokenProp> Broken => _broken;

    /// <summary>The street lamps that stand with their light shot out, by key.</summary>
    public IReadOnlyDictionary<long, BrokenProp> Dark => _dark;

    private static bool IsLamp(InstanceKind kind) => kind is InstanceKind.Lamp or InstanceKind.Lantern or InstanceKind.PathLamp or InstanceKind.Mast;

    /// <summary>The first standing, lit street lamp whose post the line from a to b crosses.</summary>
    public bool LampOnPath(WorldPos from, WorldPos to, out long key, out WorldPos where)
    {
        (key, where) = (0, to);
        double dx = to.X - from.X, dy = to.Y - from.Y, l2 = dx * dx + dy * dy, best = 2;
        _walk.Clear();
        props.Near((from.X + to.X) / 2, (from.Y + to.Y) / 2, Math.Sqrt(l2) / 2 + 1, _walk);
        foreach (var p in _walk)
        {
            if (!IsLamp(p.Kind) || _broken.ContainsKey(p.Key) || _dark.ContainsKey(p.Key) || Math.Abs(p.Z + 1.2 - from.Height) > 3) continue;
            var t = l2 > 1e-12 ? Math.Clamp(((p.X - from.X) * dx + (p.Y - from.Y) * dy) / l2, 0, 1) : 0;
            if (t >= best || Square(p.X - from.X - dx * t, p.Y - from.Y - dy * t) > Square(p.Class.Radius + 0.1, 0)) continue;
            (best, key, where) = (t, p.Key, new WorldPos(from.X + dx * t, from.Y + dy * t, from.Height));
        }
        return best <= 1;
    }

    public void Chairs(double x, double y, double reach, List<Prop> into)
    {
        var from = into.Count;
        props.Near(x, y, reach, into);
        for (var i = into.Count - 1; i >= from; i--)
        {
            var p = into[i];
            if (p.Kind != InstanceKind.CafeChair || _broken.ContainsKey(p.Key) || (p.X - x) * (p.X - x) + (p.Y - y) * (p.Y - y) > reach * reach) into.RemoveAt(i);
        }
    }

    /// <summary>Counts every change, so that the picture only looks when there is something to see.</summary>
    public int Version { get; private set; }

    public void Reset()
    {
        _broken.Clear();
        _dark.Clear();
        _walked.Clear();
        _hedged.Clear();
        Version++;
    }

    /// <summary>For a guest: what the host says lies flat, and (with a negative speed) what stands dark.</summary>
    public void Mirror(IReadOnlyList<BrokenProp> broken)
    {
        var same = broken.Count == _broken.Count + _dark.Count;
        for (var i = 0; same && i < broken.Count; i++) same = (broken[i].Speed < 0 ? _dark : _broken).ContainsKey(broken[i].Key);
        if (same) return;
        _broken.Clear();
        _dark.Clear();
        foreach (var b in broken) (b.Speed < 0 ? _dark : _broken)[b.Key] = b;
        Version++;
    }

    // a blast throws over what stands around it, also what a car would only bend
    public void On(IEvent happened, SimContext context)
    {
        // taken scenery is left out like something knocked over, without anything that tumbles
        if (happened is SceneryTaken taken)
        {
            _broken[taken.Key] = new BrokenProp(taken.Key, taken.Where.X, taken.Where.Y, 0, 0, -1, context.Tick);
            Version++;
        }
        if (happened is Gde.Combat.LampShot shot)
        {
            var at = context.Tick;
            // the key carries the spot (Prop.KeyOf): decimetres in 28 bits each
            double x = Signed(shot.Key >> 28) / 10.0, y = Signed(shot.Key) / 10.0;
            _dark[shot.Key] = new BrokenProp(shot.Key, x, y, 0, 0, -1, at);
            Version++;
            return;
        }
        if (happened is not Gde.Combat.Explosion blast || !blast.Carbid && blast.Where.Height >= 3.5) return;
        var reach = 5 * (blast.Carbid ? 1.15 : 0.42);
        _near.Clear();
        props.Near(blast.Where.X, blast.Where.Y, reach, _near);
        foreach (var p in _near)
        {
            double dx = p.X - blast.Where.X, dy = p.Y - blast.Where.Y, d = Math.Sqrt(dx * dx + dy * dy);
            if (_broken.ContainsKey(p.Key) || d > reach || p.Class.MinBreakKg > 0) continue;
            Break(p, d > 0 ? dx / d : 1, d > 0 ? dy / d : 0, 7, null, context);
        }
    }

    public void Handle(ICommand command, SimContext context)
    {
        if (command is not PlaceSolid place || place.Shape == SolidShape.None) return;
        if (vehicles.VehicleOf(place.Player) is not { } v || !(Math.Abs(place.X - v.X) < 30 && Math.Abs(place.Y - v.Y) < 30)) return;
        var prop = SolidShapes.Make(place.Shape, place.X, place.Y, place.Z, place.Heading, place.Radius, place.Half, place.Height);
        if (!props.Has(prop)) props.Add(prop);
    }

    public void Tick(SimContext context)
    {
        var players = context.Players;
        if (context.Tick % 15 == 0)
            for (var i = 0; i < players.Count; i++)
                if (players[i].Connected) props.Want(players[i].Position.X, players[i].Position.Y);
        props.Collect();
        var fleet = vehicles.Vehicles;
        for (var i = 0; i < fleet.Count; i++) Hit(fleet[i], context);
        for (var i = 0; i < players.Count; i++)
            if (players[i].Connected) Kick(players[i], context);
        if (Traffic is not null) HitByTraffic(context);
        if (context.Tick % 30 == 0) Restore(context);
    }

    private void Restore(SimContext context)
    {
        Restore(_broken, context);
        Restore(_dark, context);
    }

    private static long Signed(long bits) => (bits & 0xFFFFFFF) << 36 >> 36;

    private void Restore(Dictionary<long, BrokenProp> broken, SimContext context)
    {
        _gone.Clear();
        foreach (var (key, b) in broken)
        {
            if ((context.Tick - b.Tick) * context.Delta < RestoreAfter) continue;
            var close = false;
            var players = context.Players;
            for (var i = 0; i < players.Count && !close; i++)
                close = players[i].Connected && Square(players[i].Position.X - b.X, players[i].Position.Y - b.Y) < RestoreDistance * RestoreDistance;
            if (!close) _gone.Add(key);
        }
        foreach (var key in _gone) broken.Remove(key);
        if (_gone.Count > 0) Version++;
    }

    private void Break(in Prop p, double nx, double ny, double speed, PlayerId? by, SimContext context)
    {
        _dark.Remove(p.Key);
        _broken[p.Key] = new BrokenProp(p.Key, p.X, p.Y, nx, ny, speed, context.Tick);
        Version++;
        context.Publish(new PropBroken(p.Key, new WorldPos(p.X, p.Y, p.Z), speed, p.Kind, by));
    }

    private void Kick(Player player, SimContext context)
    {
        var (x, y) = (player.Position.X, player.Position.Y);
        var known = _walked.TryGetValue(player.Id.Value, out var was);
        _walked[player.Id.Value] = (x, y);
        if (!known || vehicles.VehicleOf(player.Id) is not null) return;
        double vx = (x - was.X) / context.Delta, vy = (y - was.Y) / context.Delta, speed = Math.Sqrt(vx * vx + vy * vy);
        if (speed < KickMin || speed > KickMax) return;
        _near.Clear();
        props.Near(x, y, 1.5, _near);
        foreach (var p in _near)
        {
            if (p.Class.Soft || p.Class.CarsOnly || p.Class.Mass > KickMass || p.Class.Height > KickHeight || _broken.ContainsKey(p.Key)) continue;
            var reach = p.Class.Radius + 0.35;
            if (Distance2(p, x, y) <= reach * reach) Break(p, vx / speed, vy / speed, speed * 0.6, player.Id, context);
        }
    }

    // the cars of the traffic follow their lane, so they only knock over and never stop against anything
    private void HitByTraffic(SimContext context)
    {
        const double Half = 1.2, Radius = 0.9, Range = 60, Kg = 4.2 * Radius * 2 * 190;
        var players = context.Players;
        var cars = Traffic!.Vehicles;
        for (var i = 0; i < cars.Length; i++)
        {
            ref readonly var car = ref cars[i];
            if (car.Kind == VehicleKind.Bike || car.Speed <= 0.15) continue;
            var (x, y) = (car.Position.X, car.Position.Y);
            var seen = false;
            for (var p = 0; p < players.Count && !seen; p++)
                seen = players[p].Connected && Square(players[p].Position.X - x, players[p].Position.Y - y) < Range * Range;
            if (!seen) continue;
            _near.Clear();
            props.Near(x, y, Half + Radius + 1, _near);
            foreach (var p in _near)
            {
                if (p.Class.Soft || car.Speed <= p.Class.BreakSpeed || p.Class.MinBreakKg > Kg || _broken.ContainsKey(p.Key)) continue;
                double c = Math.Cos(car.Heading), s = Math.Sin(car.Heading);
                var d = Collision.Closest(x - c * Half, y - s * Half, x + c * Half, y + s * Half, p.X - p.Hx, p.Y - p.Hy, p.X + p.Hx, p.Y + p.Hy,
                    out _, out _, out _, out _);
                if (d < Radius + p.Class.Radius) Break(p, c, s, car.Speed, null, context);
            }
        }
    }

    /// <summary>
    /// Keeps somebody on foot out of everything solid (breakables.js resolveWalkerProps). Who walks briskly into a
    /// light thing is not stopped: <see cref="Tick"/> kicks it over. Low things are jumped over, soft ones walked through.
    /// </summary>
    public void Push(ref double x, ref double y, double feet, double radius, double speed, bool pedestrian)
    {
        const double HopMargin = 0.15, Below = 2;
        // a guest does not tick this system, so the tiles round a walker are asked for here as well
        if (!pedestrian)
        {
            props.Want(x, y);
            props.Collect();
        }
        _walk.Clear();
        props.Near(x, y, radius + 2, _walk);
        foreach (var p in _walk)
        {
            var c = p.Class;
            if (c.Soft || c.CarsOnly || feet > p.Z + c.Height - HopMargin || feet < p.Z - Below || _broken.ContainsKey(p.Key)) continue;
            if (pedestrian ? PropTable.PedPassable(c) : speed >= KickMin && c.Mass <= KickMass && c.Height <= KickHeight) continue;
            var reach = c.Radius + radius;
            double ex = 2 * p.Hx, ey = 2 * p.Hy, l2 = ex * ex + ey * ey, ax = p.X - p.Hx, ay = p.Y - p.Hy;
            var t = l2 > 1e-12 ? Math.Clamp(((x - ax) * ex + (y - ay) * ey) / l2, 0, 1) : 0;
            double qx = ax + ex * t, qy = ay + ey * t, d2 = Square(x - qx, y - qy);
            if (d2 >= reach * reach) continue;
            var d = Math.Sqrt(d2);
            var (nx, ny) = d > 1e-4 ? ((x - qx) / d, (y - qy) / d) : (1.0, 0.0);
            (x, y) = (qx + nx * reach, qy + ny * reach);
        }
    }

    public bool Solid(double x, double y, double radius, double feet, out Obstacle found, out bool flat)
    {
        _walk.Clear();
        props.Near(x, y, radius + 2, _walk);
        foreach (var p in _walk)
        {
            var c = p.Class;
            var top = p.Z + c.Height;
            if (c.Soft || c.CarsOnly || top < feet + 0.3 || feet < p.Z - 2 || _broken.ContainsKey(p.Key)) continue;
            double ex = 2 * p.Hx, ey = 2 * p.Hy, l2 = ex * ex + ey * ey, ax = p.X - p.Hx, ay = p.Y - p.Hy;
            var t = l2 > 1e-12 ? Math.Clamp(((x - ax) * ex + (y - ay) * ey) / l2, 0, 1) : 0;
            var reach = c.Radius + radius;
            if (Square(x - ax - ex * t, y - ay - ey * t) >= reach * reach) continue;
            (found, flat) = (new Obstacle(ax, ay, ax + ex, ay + ey, c.Radius, top), c == PropTable.Bale || c == PropTable.Skip || c == PropTable.PlayTower);
            return true;
        }
        (found, flat) = (default, false);
        return false;
    }

    private void Hit(Vehicle v, SimContext context)
    {
        if (v.Wrecked || v.Sink != SinkPhase.None || v.Spec.Family == VehicleFamily.Boat) return;
        if (Math.Abs(v.Speed) <= 0.15 && Math.Abs(v.DriftX) + Math.Abs(v.DriftY) <= 0.15) return;
        // riders nobody steers do not clear the pavement
        var twoWheeled = v.Spec.TwoWheeled;
        if (v.Driver is null && twoWheeled) return;
        _near.Clear();
        props.Near(v.X, v.Y, v.Spec.Length / 2 + 2, _near);
        foreach (var p in _near)
        {
            if (_broken.ContainsKey(p.Key) || v.Z > p.Z + p.Class.Height - 0.3 || v.Z < p.Z - 3) continue;
            if (!Touches(v, p, out var nx, out var ny, out var depth)) continue;
            if (p.Class.Soft)
            {
                Brake(v, context);
                continue;
            }
            var (vx, vy) = Collision.Velocity(v);
            var vn = vx * nx + vy * ny;
            var slide = Math.Abs(-vx * ny + vy * nx);
            var hitSpeed = p.Class.Glance > 0 && vn > 0.5 ? vn + slide * p.Class.Glance : vn;
            var kg = v.Spec.Length * v.Spec.Radius * 2 * 190;
            // a parked bike gives way to whoever leans on it, also from a standstill
            var parkedWheels = v.Driver is not null && (p.Class == PropTable.Bike || p.Class == PropTable.Scooter) && vn > 0.02;
            if (parkedWheels) hitSpeed = Math.Max(hitSpeed, p.Class.BreakSpeed + 0.01);
            if (hitSpeed > p.Class.BreakSpeed && (p.Class.MinBreakKg == 0 || kg >= p.Class.MinBreakKg))
            {
                var hard = Math.Max(vn, 0.5);
                var mp = p.Class.Mass;
                var lost = Math.Min(hard, hard * mp / (kg + mp) + p.Class.BreakCost * Math.Clamp(mp / kg * 4, 0.1, 1));
                Collision.SetVelocity(v, vx - nx * lost, vy - ny * lost);
                // game/js/impactbalance.js propBreakDamage
                vehicles.Bump(v, Math.Clamp(hard * mp * 0.002, 0, 10), context);
                // a lamp post or a column takes the headlight with it
                if (mp >= 100) VehicleSystem.Strike(v, p.X, p.Y, hard);
                Break(p, nx, ny, hard, v.Driver, context);
                continue;
            }
            // too slow to break it: a solid post. What already stood inside it may leave
            if (!Entered(v, p, context.Delta)) continue;
            v.X -= nx * depth;
            v.Y -= ny * depth;
            if (vn > 0) Collision.SetVelocity(v, vx - nx * vn * 1.2, vy - ny * vn * 1.2);
            // what does not give way costs bodywork, as a wall does
            if (vn > 1.5) vehicles.Bump(v, Math.Min(25, (vn - 1.5) * 2), context);
        }
    }

    private void Brake(Vehicle v, SimContext context)
    {
        var inside = _hedged.TryGetValue(v.Id.Value, out var last) && (context.Tick - last) * context.Delta <= HedgeHold;
        _hedged[v.Id.Value] = context.Tick;
        var (vx, vy) = Collision.Velocity(v);
        var speed = Math.Sqrt(vx * vx + vy * vy);
        if (speed < 0.01) return;
        var to = !inside ? speed * HedgeEntry : speed > HedgeTop ? Math.Max(HedgeTop, speed - HedgeDrag * context.Delta) : speed;
        Collision.SetVelocity(v, vx * to / speed, vy * to / speed);
    }

    // whether the vehicle was still clear of it a step ago
    private static bool Entered(Vehicle v, in Prop p, double delta)
    {
        var (vx, vy) = Collision.Velocity(v);
        var half = Math.Max(0, v.Spec.Length / 2 - v.Spec.Radius);
        double c = Math.Cos(v.Heading) * half, s = Math.Sin(v.Heading) * half;
        double x = v.X - vx * delta, y = v.Y - vy * delta;
        var reach = v.Spec.Radius + p.Class.Radius - 0.02;
        var d = Collision.Closest(x - c, y - s, x + c, y + s, p.X - p.Hx, p.Y - p.Hy, p.X + p.Hx, p.Y + p.Hy, out _, out _, out _, out _);
        return d >= reach;
    }

    // normal from the vehicle towards the prop
    private static bool Touches(Vehicle v, in Prop p, out double nx, out double ny, out double depth)
    {
        var half = Math.Max(0, v.Spec.Length / 2 - v.Spec.Radius);
        double c = Math.Cos(v.Heading) * half, s = Math.Sin(v.Heading) * half;
        var d = Collision.Closest(v.X - c, v.Y - s, v.X + c, v.Y + s, p.X - p.Hx, p.Y - p.Hy, p.X + p.Hx, p.Y + p.Hy,
            out var px, out var py, out var qx, out var qy);
        var reach = v.Spec.Radius + p.Class.Radius;
        nx = ny = depth = 0;
        if (d >= reach) return false;
        (nx, ny) = d > 1e-4 ? ((qx - px) / d, (qy - py) / d) : (Math.Cos(v.Heading), Math.Sin(v.Heading));
        depth = reach - d;
        return true;
    }

    private static double Distance2(in Prop p, double x, double y)
    {
        double ex = 2 * p.Hx, ey = 2 * p.Hy, l2 = ex * ex + ey * ey, ax = p.X - p.Hx, ay = p.Y - p.Hy;
        var t = l2 > 1e-12 ? Math.Clamp(((x - ax) * ex + (y - ay) * ey) / l2, 0, 1) : 0;
        return Square(x - ax - ex * t, y - ay - ey * t);
    }

    private static double Square(double x, double y) => x * x + y * y;
}

using Gde.Core;
using Gde.Pedestrians;
using Gde.Police;
using Gde.Vehicles;

namespace Gde.Breakables;

/// <summary>Somebody a car has hit: thrown along (Nx, Ny), or only shoved aside to (X, Y) below the hit speed.</summary>
public readonly record struct Bystander(long Key, double X, double Y, double Nx, double Ny, double Speed, long Tick);

/// <summary>A guest's car hit somebody who is only drawn on the guest's screen.</summary>
public sealed record StrikeBystander(PlayerId Player, long Key, double X, double Y) : ICommand;

/// <summary>
/// Everybody who is drawn but not simulated (the public of an event, park strollers, swimmers on the bank, folk at a
/// stall): whoever draws them says each frame where they are, and a driven vehicle hits them as it hits a walker.
/// They are adults, as everybody the character renderer makes (constitution 6b); blood follows each player's own
/// setting. Not saved.
/// </summary>
public sealed class BystanderSystem(VehicleSystem vehicles) : ISystem
{
    private const double BodyRadius = 0.35, Reach = 8;
    private const int StaleTicks = 30;
    /// <summary>The channel of police officers on foot (StreetChannel.Police).</summary>
    public const int PoliceChannel = 14;

    private readonly Dictionary<long, (double X, double Y, long Tick)> _present = [];
    private readonly Dictionary<long, Bystander> _hit = [];
    private long _now;

    public string Key => "world.bystanders";

    /// <summary>Who is down or shoved aside, by key.</summary>
    public IReadOnlyDictionary<long, Bystander> Hit => _hit;

    public void Present(long key, double x, double y) => _present[key] = (x, y, _now);

    public bool TryHit(long key, out Bystander hit) => _hit.TryGetValue(key, out hit);

    /// <summary>For a guest: what the host says.</summary>
    public void Mirror(IReadOnlyList<Bystander> hit)
    {
        _hit.Clear();
        foreach (var b in hit) _hit[b.Key] = b;
    }

    /// <summary>For a guest, who does not tick: asks the host about whoever the own car drives into.</summary>
    public void Detect(PlayerId driver, VehicleSpec spec, double x, double y, double heading, double speed, Action<ICommand> send)
    {
        if (++_now % 128 == 0) Forget();
        if (Math.Abs(speed) <= 0.3) return;
        foreach (var (key, p) in _present)
            if (_now - p.Tick <= StaleTicks && !_hit.ContainsKey(key) && Inside(spec, x, y, heading, p.X, p.Y, out _, out _, out _))
                send(new StrikeBystander(driver, key, p.X, p.Y));
    }

    public void Handle(ICommand command, SimContext context)
    {
        if (command is not StrikeBystander strike || _hit.ContainsKey(strike.Key)) return;
        if (vehicles.VehicleOf(strike.Player) is not { } v || v.Driver != strike.Player || Math.Abs(v.Speed) <= 0.3) return;
        // the guest's picture lags a little, so only the distance is checked
        if (!(Math.Abs(strike.X - v.X) < Reach && Math.Abs(strike.Y - v.Y) < Reach)) return;
        var (dx, dy) = (strike.X - v.X, strike.Y - v.Y);
        var d = Math.Max(0.1, Math.Sqrt(dx * dx + dy * dy));
        Strike(strike.Key, strike.X, strike.Y, dx / d, dy / d, 0.2, v, context);
    }

    public void Tick(SimContext context)
    {
        _now = context.Tick;
        // walkers come and go, so who was not drawn for a while is forgotten
        if (context.Tick % 128 == 0) Forget();
        foreach (var (key, b) in _hit)
            if ((context.Tick - b.Tick) * context.Delta >= (b.Speed >= PedestrianSystem.HitMinSpeed ? PedestrianSystem.DeadSeconds : 4))
                _hit.Remove(key);
        var fleet = vehicles.Vehicles;
        for (var i = 0; i < fleet.Count; i++)
        {
            var v = fleet[i];
            if (v.Driver is null || v.Wrecked || Math.Abs(v.Speed) <= 0.3 || v.Spec.Family == VehicleFamily.Boat || v.Spec.Flies && !v.OnGround) continue;
            foreach (var (key, p) in _present)
            {
                if (context.Tick - p.Tick > StaleTicks) continue;
                if (_hit.TryGetValue(key, out var was) && was.Speed >= PedestrianSystem.HitMinSpeed) continue;
                var (x, y) = _hit.ContainsKey(key) ? (was.X, was.Y) : (p.X, p.Y);
                if (Inside(v.Spec, v.X, v.Y, v.Heading, x, y, out var nx, out var ny, out var depth)) Strike(key, x, y, nx, ny, depth, v, context);
            }
        }
    }

    private void Forget()
    {
        foreach (var (key, p) in _present)
            if (_now - p.Tick > StaleTicks) _present.Remove(key);
    }

    private void Strike(long key, double x, double y, double nx, double ny, double depth, Vehicle v, SimContext context)
    {
        var speed = Math.Abs(v.Speed);
        if (speed < PedestrianSystem.HitMinSpeed)
        {
            // too slow to hurt: they step back out of the way
            _hit[key] = new Bystander(key, x + nx * depth, y + ny * depth, nx, ny, speed, context.Tick);
            return;
        }
        var sign = v.Speed < 0 ? -1 : 1;
        double dx = Math.Cos(v.Heading) * sign + nx * 0.35, dy = Math.Sin(v.Heading) * sign + ny * 0.35;
        var h = Math.Max(1e-6, Math.Sqrt(dx * dx + dy * dy));
        _hit[key] = new Bystander(key, x, y, dx / h, dy / h, speed, context.Tick);

        var light = v.Spec.Family is VehicleFamily.Bicycle or VehicleFamily.Scooter or VehicleFamily.Motorcycle;
        var dead = light ? speed >= 16 : speed >= PedestrianSystem.FlingSpeed;
        var where = new WorldPos(x, y, v.Z);
        v.Speed *= light ? 0.6 : 0.94;
        if (key >> 56 == PoliceChannel)
            context.Publish(new PedestrianImpact(new EntityId(key & 0x00FF_FFFF_FFFF_FFFF), speed, new WorldPos(v.X, v.Y, v.Z)));
        context.Publish(new PedestrianRunOver(new EntityId(0), where, dx / h, dy / h, speed, dead, light, v.Driver));
        if (v.Driver is { } driver && (dead || !light))
            context.Publish(new PoliceOffence(driver, dead ? Offence.PedKill : Offence.PedHit, where));
    }

    private static bool Inside(VehicleSpec spec, double atX, double atY, double heading, double x, double y, out double nx, out double ny, out double depth)
    {
        double halfLength = spec.Length / 2 + BodyRadius, halfWidth = spec.Width / 2 + BodyRadius;
        double fx = Math.Cos(heading), fy = Math.Sin(heading);
        double dx = x - atX, dy = y - atY, along = dx * fx + dy * fy, across = dy * fx - dx * fy;
        double inAlong = halfLength - Math.Abs(along), inAcross = halfWidth - Math.Abs(across);
        (nx, ny, depth) = (0, 0, 0);
        if (inAlong <= 0 || inAcross <= 0) return false;
        if (inAlong < inAcross) (depth, nx, ny) = (inAlong, along < 0 ? -fx : fx, along < 0 ? -fy : fy);
        else (depth, nx, ny) = (inAcross, across < 0 ? fy : -fy, across < 0 ? -fx : fx);
        return true;
    }
}

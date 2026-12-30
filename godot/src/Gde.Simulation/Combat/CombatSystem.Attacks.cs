using Gde.Core;
using Gde.Pedestrians;

namespace Gde.Combat;

public sealed partial class CombatSystem
{
    private const int MaxBullets = 256, MaxThrown = 16, MaxNpcRecords = 64, NpcBuffer = 64;
    private const double Gravity = 9.81, BulletVehicleScale = 0.6, CarbidFuse = 2.4, CarbidScale = 1.15, RocketLife = 1.7, RocketScale = 0.42;
    private const double GunshotHeard = 35, ScuffleHeard = 12;

    private struct Bullet
    {
        public PlayerId Owner;
        public int Weapon;
        public double X, Y, Height, VelX, VelY, Travelled;
    }

    private struct Thrown
    {
        public PlayerId Owner;
        public bool Rocket, Resting;
        public double X, Y, Height, VelX, VelY, VelUp, Age;
    }

    private struct NpcRecord
    {
        public EntityId Id;
        public double Health, LastHit;
        public bool Dropped;
    }

    private readonly Bullet[] _bullets = new Bullet[MaxBullets];
    private readonly Thrown[] _thrown = new Thrown[MaxThrown];
    private readonly NpcRecord[] _npcs = new NpcRecord[MaxNpcRecords];
    private readonly NpcTarget[] _near = new NpcTarget[NpcBuffer];
    private int _bulletCount, _thrownCount;

    // where every player stood the last steps, to judge a hit by what the attacker saw
    private const int Remembered = 16;
    private const double Jumped = 20;
    private readonly Dictionary<int, (long Tick, WorldPos At)[]> _stood = [];

    /// <summary>
    /// How many steps behind a player saw the others when it attacked. A host sets this for its guests; a hit on
    /// another player is then judged where that one stood then.
    /// </summary>
    public Func<PlayerId, int>? ViewLag { get; set; }

    private void Remember(Player player, long tick)
    {
        if (!_stood.TryGetValue(player.Id.Value, out var trail)) _stood[player.Id.Value] = trail = new (long, WorldPos)[Remembered];
        trail[tick % Remembered] = (tick, player.Position);
    }

    private WorldPos AsSeenBy(PlayerId attacker, Player other, long tick)
    {
        var back = Math.Min(ViewLag?.Invoke(attacker) ?? 0, Remembered - 1);
        if (back <= 0 || !_stood.TryGetValue(other.Id.Value, out var trail)) return other.Position;
        var (when, at) = trail[((tick - back) % Remembered + Remembered) % Remembered];
        // not after a jump elsewhere, such as to the hospital
        return when == tick - back && at.DistanceTo(other.Position) <= Jumped ? at : other.Position;
    }

    public int BulletCount => _bulletCount;
    public int ThrownCount => _thrownCount;

    /// <summary>Where a carbide can or firework rocket in the air (or lying fizzing) is, for drawing.</summary>
    public (double X, double Y, double Height, bool Rocket, double Age) InFlight(int index)
    {
        ref var t = ref _thrown[index];
        return (t.X, t.Y, t.Height, t.Rocket, t.Age);
    }

    private void TickAttack(Fighter f, Player player, SimContext context)
    {
        if (f.SwingAt >= 0 && _now >= f.SwingAt)
        {
            f.SwingAt = -1;
            Swing(f, player, catalog.Weapons[f.SwingWeapon], f.SwingAim, context);
        }
        if (!(f.Held || f.Wants) || _now < f.CooldownUntil) return;
        var w = catalog.Weapons[f.Weapon];
        if (!Owns(f, w)) { Equip(f, 0, context); return; }
        // from a car window only guns and the water pistol work
        if (f.InVehicle && w.Kind is not (WeaponKind.Gun or WeaponKind.Water)) { f.Wants = false; return; }
        f.Wants = false;
        if (!Loaded(f, w))
        {
            f.CooldownUntil = _now + 0.5;
            context.Publish(new CombatNotice(f.Id, CombatText.Empty));
            return;
        }
        // a double barrel fires twice and then reloads
        var reload = w.Pair > 0 && (f.PairShots[w.Index] = (f.PairShots[w.Index] + 1) % w.Pair) == 0;
        f.CooldownUntil = _now + (reload ? w.Reload : w.Cooldown);

        if (w.Kind == WeaponKind.Melee)
        {
            context.Publish(new MeleeSwung(f.Id, w.Id, f.Aim));
            if (w.Windup > 0) (f.SwingAt, f.SwingAim, f.SwingWeapon) = (_now + w.Windup, f.Aim, w.Index);
            else Swing(f, player, w, f.Aim, context);
            return;
        }
        f.ProtectedUntil = 0;
        if (w.Kind is WeaponKind.Gun or WeaponKind.Water) Shoot(f, player, w, context);
        else Throw(f, player, w, context);
        context.Publish(new WeaponFired(f.Id, w.Id, player.Position, f.Aim));
        var left = Rounds(f, w) - 1;
        SetRounds(f, w, left);
        if (left > 0) return;
        context.Publish(new CombatNotice(f.Id, CombatText.Empty));
        if (w.Kind != WeaponKind.Gun) Cycle(f, 1, context); // nothing left to throw or squirt
    }

    // ---- melee

    private void Swing(Fighter f, Player player, WeaponDef w, double aim, SimContext context)
    {
        if (f.InVehicle) return;
        var rules = _rules.Combo;
        var i = w.Index;
        var next = f.ComboCount[i] >= 1 && f.ComboCount[i] < rules.Factors.Length && _now - f.ComboAt[i] <= rules.Window + 1e-9 ? f.ComboCount[i] + 1 : 1;
        var damage = w.Damage * rules.Factors[next - 1];
        var knock = w.Knock + (next == rules.Factors.Length ? rules.ThirdKnock : 0);
        var cone = w.Cone > 0 ? w.Cone : Math.PI / 3;
        var from = player.Position;
        double dirX = Math.Cos(aim), dirY = Math.Sin(aim);
        var landed = HitSurface.Ground;

        var count = _around.NpcsNear(from, w.Range, _near);
        for (var n = 0; n < count; n++)
        {
            var t = _near[n];
            if (!InCone(from, t.X, t.Y, aim, w.Range, cone) || NpcDead(t.Id)) continue;
            DamageNpc(f, t, damage, DamageKind.Melee, knock, dirX, dirY, from, context);
            landed = HitSurface.Body;
        }
        for (var p = 0; p < context.Players.Count; p++)
        {
            var other = context.Players[p];
            if (!other.Connected || other.Id == f.Id) continue;
            var target = Get(other.Id);
            var seen = AsSeenBy(f.Id, other, context.Tick);
            if (target.InVehicle || Math.Abs(seen.Height - from.Height) > 3
                || !InCone(from, seen.X, seen.Y, aim, w.Range, cone) || !PvpAllowed(f, target, context)) continue;
            var blocked = BlockActive(target);
            PvpHit(f, target, damage, DamageKind.Melee, dirX, dirY, context);
            landed = blocked ? HitSurface.Block : HitSurface.Body;
        }

        // a hit keeps the series going, a miss ends it
        (f.ComboCount[i], f.ComboAt[i]) = landed == HitSurface.Ground ? (0, 0) : (next, _now);
        if (landed != HitSurface.Ground)
            context.Publish(new WeaponHit(f.Id, w.Id, landed, new WorldPos(from.X + dirX * w.Range, from.Y + dirY * w.Range, from.Height)));
    }

    private static bool InCone(WorldPos from, double x, double y, double aim, double range, double cone)
    {
        double dx = x - from.X, dy = y - from.Y, d = Math.Sqrt(dx * dx + dy * dy);
        return d <= range && (d < 0.3 || CombatMath.AngleBetween(Math.Atan2(dy, dx), aim) <= cone);
    }

    // ---- walkers

    private ref NpcRecord Npc(EntityId id)
    {
        var oldest = 0;
        for (var i = 0; i < MaxNpcRecords; i++)
        {
            if (_npcs[i].Id == id && _now - _npcs[i].LastHit < _rules.NpcForgetSeconds) return ref _npcs[i];
            if (_npcs[i].LastHit < _npcs[oldest].LastHit) oldest = i;
        }
        _npcs[oldest] = new NpcRecord { Id = id, Health = _rules.NpcHealth, LastHit = _now };
        return ref _npcs[oldest];
    }

    private bool NpcDead(EntityId id)
    {
        foreach (ref readonly var r in _npcs.AsSpan())
            if (r.Id == id && _now - r.LastHit < _rules.NpcForgetSeconds) return r.Health <= 0;
        return false;
    }

    private void DamageNpc(Fighter f, in NpcTarget t, double damage, DamageKind kind, double knock, double dirX, double dirY, WorldPos from, SimContext context)
    {
        ref var record = ref Npc(t.Id);
        record.Health -= damage;
        record.LastHit = _now;
        var lethal = record.Health <= 0;
        context.Publish(new NpcHit(f.Id, t.Id, damage, lethal, kind, dirX, dirY));
        var floored = lethal || kind switch
        {
            DamageKind.Melee => context.Random.NextDouble() < knock,
            DamageKind.Blast => true,
            _ => damage >= 14 && context.Random.NextDouble() < 0.25,
        };
        // below 4 m/s a walker flinches and runs, from 4 on they go down
        context.Publish(new PedestrianImpact(t.Id, floored ? CombatMath.HitMinSpeed + knock * 2 : 1, from));
        var where = new WorldPos(t.X, t.Y, from.Height);
        context.Publish(new PedestrianDisturbance(DisturbanceKind.Assault, where, ScuffleHeard));
        // for an officer the police judge it themselves, from the hit
        if (!t.IsCop) context.Publish(new CrimeCommitted(f.Id, CrimeKind.Assault, where));
        // policedrop.js: floored or worse, the service pistol falls once
        else if (floored && !record.Dropped)
        {
            record.Dropped = true;
            Drop("pistol", where, true, context);
        }
    }

    // ---- bullets

    private void Shoot(Fighter f, Player player, WeaponDef w, SimContext context)
    {
        var steady = CombatMath.Steadiness(f.Speed, f.Crouching, f.InVehicle);
        var scoped = w.Scope && !f.InVehicle && w.Pellets == 1 && f.Speed <= 0.5;
        var jitter = scoped ? 0 : _rules.ShotJitter * steady;
        var height = player.Position.Height + (f.InVehicle ? 1.1 : f.Crouching ? 0.8 : 1.2);
        for (var i = 0; i < w.Pellets && _bulletCount < MaxBullets; i++)
        {
            var a = f.Aim + (context.Random.NextDouble() - 0.5) * w.Spread + (context.Random.NextDouble() - 0.5) * jitter;
            _bullets[_bulletCount++] = new Bullet
            {
                Owner = f.Id, Weapon = w.Index,
                X = player.Position.X + Math.Cos(a) * 0.4, Y = player.Position.Y + Math.Sin(a) * 0.4, Height = height,
                VelX = Math.Cos(a) * w.Speed, VelY = Math.Sin(a) * w.Speed,
            };
        }
        if (w.Kind == WeaponKind.Gun)
        {
            context.Publish(new PedestrianDisturbance(DisturbanceKind.Gunshot, player.Position, GunshotHeard));
            // a mission handles its own police
            if (!_around.MissionActive(f.Id)) context.Publish(new Gde.Police.PoliceOffence(f.Id, Gde.Police.Offence.Gunfire, player.Position));
        }
    }

    private void TickBullets(SimContext context)
    {
        for (var i = _bulletCount - 1; i >= 0; i--)
        {
            ref var b = ref _bullets[i];
            if (StepBullet(ref b, context)) _bullets[i] = _bullets[--_bulletCount];
        }
    }

    /// <summary>One swept step; true when the bullet is spent.</summary>
    private bool StepBullet(ref Bullet b, SimContext context)
    {
        var w = catalog.Weapons[b.Weapon];
        var from = new WorldPos(b.X, b.Y, b.Height);
        var step = Math.Min(w.Speed * context.Delta, w.Range - b.Travelled);
        var to = new WorldPos(b.X + b.VelX / w.Speed * step, b.Y + b.VelY / w.Speed * step, b.Height);
        var shooter = Get(b.Owner);
        double dirX = b.VelX / w.Speed, dirY = b.VelY / w.Speed;

        var best = 2.0;
        var surface = HitSurface.Ground;
        var vehicle = default(EntityId);
        NpcTarget npc = default;
        Fighter? victim = null;

        if (_around.WallOnPath(from, to, out var wall)) (best, surface) = (Along(from, to, wall), HitSurface.Wall);
        if (_around.VehicleOnPath(from, to, b.Owner, out var car, out var at) && Along(from, to, at) < best)
            (best, surface, vehicle) = (Along(from, to, at), HitSurface.Vehicle, car);
        var lamp = 0L;
        // water does not break glass
        if (w.Kind != WeaponKind.Water && _around.LampOnPath(from, to, out var post, out var foot) && Along(from, to, foot) < best)
            (best, surface, lamp) = (Along(from, to, foot), HitSurface.Vehicle, post);

        var middle = new WorldPos((from.X + to.X) / 2, (from.Y + to.Y) / 2, from.Height);
        var count = _around.NpcsNear(middle, step / 2 + 1, _near);
        for (var n = 0; n < count; n++)
        {
            var t = _near[n];
            if (NpcDead(t.Id)) continue;
            if (CombatMath.SegmentDistance(t.X, t.Y, from.X, from.Y, to.X, to.Y, out var u) > t.Radius + 0.12 || u >= best) continue;
            (best, surface, npc) = (u, HitSurface.Body, t);
        }
        for (var p = 0; p < context.Players.Count; p++)
        {
            var other = context.Players[p];
            if (!other.Connected || other.Id == b.Owner) continue;
            var target = Get(other.Id);
            var seen = AsSeenBy(b.Owner, other, context.Tick);
            if (target.InVehicle || target.Downed > 0 || Math.Abs(seen.Height + 1.2 - b.Height) > 3) continue;
            if (CombatMath.SegmentDistance(seen.X, seen.Y, from.X, from.Y, to.X, to.Y, out var u) > 0.47 || u >= best) continue;
            // water never hurts, and a bullet goes straight through a passive or protected player
            if (w.Kind == WeaponKind.Water || !PvpAllowed(shooter, target, context)) continue;
            (best, surface, victim) = (u, HitSurface.Body, target);
        }

        (b.X, b.Y) = (to.X, to.Y);
        b.Travelled += step;
        if (best > 1) return b.Travelled >= w.Range - 1e-9;

        var impact = new WorldPos(from.X + (to.X - from.X) * best, from.Y + (to.Y - from.Y) * best, from.Height);
        if (victim is not null) PvpHit(shooter, victim, w.Damage, DamageKind.Bullet, dirX, dirY, context);
        else if (surface == HitSurface.Body)
        {
            if (w.Kind == WeaponKind.Water)
            {
                context.Publish(new PedestrianImpact(npc.Id, 1, from));
                if (npc.IsCop) context.Publish(new Gde.Police.PoliceOffence(b.Owner, Gde.Police.Offence.CopBump, impact));
            }
            else DamageNpc(shooter, npc, w.Damage, DamageKind.Bullet, 0, dirX, dirY, from, context);
        }
        else if (surface == HitSurface.Vehicle && lamp != 0) context.Publish(new LampShot(lamp));
        else if (surface == HitSurface.Vehicle && w.Kind == WeaponKind.Water) context.Publish(new VehicleDoused(shooter.Id, vehicle));
        else if (surface == HitSurface.Vehicle && w.Damage > 0) context.Publish(new VehicleStruck(shooter.Id, vehicle, w.Damage * BulletVehicleScale, impact));
        context.Publish(new WeaponHit(shooter.Id, w.Id, surface, impact));
        return true;
    }

    private static double Along(WorldPos from, WorldPos to, WorldPos point)
    {
        var length = from.DistanceTo(to);
        return length > 0 ? Math.Clamp(from.DistanceTo(point) / length, 0, 1) : 0;
    }

    // ---- carbide and fireworks

    private void Throw(Fighter f, Player player, WeaponDef w, SimContext context)
    {
        if (_thrownCount >= MaxThrown) return;
        double ca = Math.Cos(f.Aim), sa = Math.Sin(f.Aim);
        var item = new Thrown
        {
            Owner = f.Id, Rocket = w.Kind == WeaponKind.Rocket,
            X = player.Position.X + ca * 0.4, Y = player.Position.Y + sa * 0.4, Height = 1.4,
        };
        if (item.Rocket)
        {
            (item.VelX, item.VelY) = (ca * w.Speed, sa * w.Speed);
            item.VelUp = f.AimDistance > 0 ? Math.Min(3.5, 1 + f.AimDistance * 0.08) : 4.2;
        }
        else
        {
            var up = f.Crouching ? 0 : 3.6;
            var distance = Math.Clamp(f.AimDistance > 0 ? f.AimDistance : 7, 2, w.Range);
            var flight = (up + Math.Sqrt(up * up + 2 * Gravity * item.Height)) / Gravity;
            var speed = f.Crouching ? 0.6 : distance / flight;
            (item.VelX, item.VelY, item.VelUp) = (ca * speed, sa * speed, up);
        }
        _thrown[_thrownCount++] = item;
        context.Publish(new Lobbed(f.Id, item.X, item.Y, item.VelX, item.VelY, item.VelUp, item.Rocket));
    }

    private void TickThrown(SimContext context)
    {
        for (var i = _thrownCount - 1; i >= 0; i--)
        {
            ref var t = ref _thrown[i];
            var dt = context.Delta;
            t.Age += dt;
            var from = new WorldPos(t.X, t.Y, t.Height);
            var burst = t.Age >= (t.Rocket ? RocketLife : CarbidFuse);
            if (!t.Resting)
            {
                t.VelUp -= (t.Rocket ? t.Age < 0.5 ? 2 : Gravity * 0.6 : Gravity) * dt;
                t.X += t.VelX * dt;
                t.Y += t.VelY * dt;
                t.Height += t.VelUp * dt;
                var hitWall = _around.WallOnPath(from, new WorldPos(t.X, t.Y, t.Height), out var wall);
                if (t.Rocket)
                {
                    burst |= hitWall || t.Height <= 0.05 || _around.NpcsNear(new WorldPos(t.X, t.Y), 0.6, _near) > 0 && t.Height < 2;
                    if (hitWall) (t.X, t.Y) = (wall.X, wall.Y);
                }
                else
                {
                    if (hitWall) (t.X, t.Y, t.VelX, t.VelY) = (from.X, from.Y, -t.VelX * 0.4, -t.VelY * 0.4);
                    if (t.Height <= 0) (t.Height, t.VelX, t.VelY, t.VelUp, t.Resting) = (0, 0, 0, 0, true);
                }
            }
            if (!burst) continue;
            var item = t;
            _thrown[i] = _thrown[--_thrownCount];
            Burst(item, context);
        }
    }

    /// <summary>Carbide and fireworks knock walkers and vehicles about; players are not hurt.</summary>
    private void Burst(in Thrown item, SimContext context)
    {
        var scale = item.Rocket ? RocketScale : CarbidScale;
        var reach = 9 * scale;
        var where = new WorldPos(item.X, item.Y, Math.Max(0, item.Height));
        context.Publish(new Explosion(item.Owner, where, !item.Rocket));
        context.Publish(new PedestrianDisturbance(DisturbanceKind.Explosion, where, 20 + 35 * scale));
        if (item.Height >= 3.5) return; // a firework high in the air is only a show
        var owner = Get(item.Owner);
        var count = _around.NpcsNear(where, reach, _near);
        for (var n = 0; n < count; n++)
        {
            var t = _near[n];
            if (NpcDead(t.Id)) continue;
            double dx = t.X - where.X, dy = t.Y - where.Y, d = Math.Sqrt(dx * dx + dy * dy);
            if (d >= reach) continue;
            var k = 1 - d / reach;
            DamageNpc(owner, t, 90 * k * scale, DamageKind.Blast, k, d > 0 ? dx / d : 0, d > 0 ? dy / d : 0, where, context);
        }
    }
}

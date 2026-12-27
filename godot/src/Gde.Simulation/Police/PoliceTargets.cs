using Gde.Combat;
using Gde.Core;
using Gde.Pedestrians;
using Rules = Gde.Police.PoliceRules;

namespace Gde.Police;

/// <summary>
/// Entity ids of police units as seen by bullets and blows. Far above the ids of walkers and vehicles; the foot
/// officers are drawn under the same id, so a hit finds its figure.
/// </summary>
public static class PoliceIds
{
    public const long First = 1L << 42;
    public static EntityId Unit(int id) => new(First + id);
    public static bool TryUnit(EntityId entity, out int id)
    {
        id = entity.Value >= First && entity.Value < First + int.MaxValue ? (int)(entity.Value - First) : 0;
        return id > 0;
    }
}

/// <summary>
/// Officers and police vehicles can be hit (combat.js: an officer is a walker, a police car a vehicle). Everyone is
/// equal: whoever hits gets the stars, whichever player the unit was after. Invented adults only; blood is up to
/// each viewer's gore setting (constitution 6b).
/// </summary>
public sealed partial class PoliceSystem
{
    /// <summary>pedconst.js DEAD_DURATION; a knocked down officer lies about as long as a walker.</summary>
    public const double OfficerGoneSeconds = 20, OfficerDownSeconds = 2.2, UnitHealth = 100;

    private const double OfficerRadius = 0.3, UnitRadius = 1.3, AssaultEvery = 1.5;
    private const int KilledOfficerStars = 2;

    // wantedlevels.js ARMOR: the share of the damage a police vehicle still takes at this level
    private static double Armor(int stars) => stars >= 5 ? 0.6 : stars == 4 ? 0.85 : 1;

    /// <summary>Appends the standing officers on foot within <paramref name="radius"/>; returns the new count.</summary>
    public int OfficersNear(WorldPos where, double radius, Span<NpcTarget> into, int count)
    {
        for (var i = 0; i < _units.Length && count < into.Length; i++)
        {
            var u = _units[i];
            if (!u.Active || u.Kind != PoliceUnitKind.Foot || u.Dead) continue;
            double dx = u.Position.X - where.X, dy = u.Position.Y - where.Y;
            if (dx * dx + dy * dy <= radius * radius)
                into[count++] = new NpcTarget(PoliceIds.Unit(u.Id), u.Position.X, u.Position.Y, OfficerRadius, true);
        }
        return count;
    }

    /// <summary>Where a unit is, for effects; false when gone.</summary>
    public bool TryLocate(EntityId entity, out WorldPos where)
    {
        where = default;
        if (UnitOf(entity) is not { } u) return false;
        where = u.Position;
        return true;
    }

    /// <summary>The first police vehicle a swept step runs into; <paramref name="along"/> is the share of the step.</summary>
    public bool VehicleOnPath(WorldPos from, WorldPos to, out EntityId vehicle, out double along)
    {
        vehicle = default;
        along = 2;
        double dx = to.X - from.X, dy = to.Y - from.Y, a = dx * dx + dy * dy;
        for (var i = 0; i < _units.Length; i++)
        {
            var u = _units[i];
            if (!u.Active || u.Kind is PoliceUnitKind.Foot or PoliceUnitKind.Helicopter) continue;
            double fx = from.X - u.Position.X, fy = from.Y - u.Position.Y;
            double b = 2 * (fx * dx + fy * dy), c = fx * fx + fy * fy - UnitRadius * UnitRadius, d = b * b - 4 * a * c;
            double t;
            if (c <= 0) t = 0;
            else if (a <= 0 || d < 0) continue;
            else t = (-b - Math.Sqrt(d)) / (2 * a);
            if (t < 0 || t > 1 || t >= along) continue;
            (along, vehicle) = (t, PoliceIds.Unit(u.Id));
        }
        return along <= 1;
    }

    private Unit? UnitOf(EntityId entity)
    {
        if (!PoliceIds.TryUnit(entity, out var id)) return null;
        for (var i = 0; i < _units.Length; i++)
            if (_units[i].Active && _units[i].Id == id) return _units[i];
        return null;
    }

    private void OfficerHit(NpcHit hit, SimContext context)
    {
        if (UnitOf(hit.Target) is not { Kind: PoliceUnitKind.Foot, Dead: false } u) return;
        var now = Now(context);
        if (hit.Lethal)
        {
            (u.Dead, u.Down, u.DownUntil) = (true, true, now + OfficerGoneSeconds);
            (u.Speed, u.Sees) = (0, false);
        }
        if (context.Find(hit.Attacker) is not { Connected: true } player) return;
        var file = File(hit.Attacker);
        if (hit.Lethal) Punish(file, player, context);
        // a burst or a load of pellets is one assault
        else if (now - u.AssaultAt >= AssaultEvery)
        {
            u.AssaultAt = now;
            // the officer felt it: seen, whatever else was in view
            if (file.Stars < Rules.Weight(Police.Offence.CopHit).Cap)
            {
                context.Publish(new PoliceNotice(file.Player, PoliceText.WhyCopHit));
                SetStars(file, file.Stars + 1, context);
            }
            MarkSeen(file, player);
        }
    }

    // vehiclewreck.js and combat.js damagePed: an officer or police car taken out costs two stars at once
    private void Punish(PlayerFile file, Player player, SimContext context)
    {
        context.Publish(new PoliceNotice(file.Player, PoliceText.WhyCopHit));
        SetStars(file, file.Stars + KilledOfficerStars, context);
        MarkSeen(file, player);
    }

    private void OfficerKnocked(PedestrianImpact impact, SimContext context)
    {
        // below the speed that floors a walker it is only a flinch
        if (impact.Speed < CombatMath.HitMinSpeed || UnitOf(impact.Target) is not { Kind: PoliceUnitKind.Foot, Dead: false } u) return;
        (u.Down, u.DownUntil) = (true, Now(context) + OfficerDownSeconds);
        (u.Speed, u.Sees) = (0, false);
    }

    private void UnitStruck(VehicleStruck struck, SimContext context)
    {
        if (UnitOf(struck.Vehicle) is not { Down: false } u || struck.Damage <= 0) return;
        var stars = Find(u.Target)?.Stars ?? 0;
        u.Health -= struck.Damage * Armor(stars);
        if (u.Health > 0) return;
        (u.Dead, u.Down, u.DownUntil) = (true, true, Now(context) + OfficerGoneSeconds);
        (u.Speed, u.Sees) = (0, false);
        if (context.Find(struck.Attacker) is { Connected: true } player) Punish(File(struck.Attacker), player, context);
    }

    /// <summary>True while the unit lies there (or stands wrecked): it does nothing else.</summary>
    private bool Lies(Unit u, SimContext context)
    {
        if (!u.Down) return false;
        u.Speed = 0;
        u.Sees = false;
        if (Now(context) < u.DownUntil) return true;
        if (u.Dead) u.Active = false;
        else u.Down = false;
        return true;
    }
}

using Gde.Core;
using Gde.Environment;
using Gde.Economy;
using Gde.Police;
using Gde.Vehicles;

namespace Gde.Combat;

/// <summary>
/// Weapons, health, armour, hunger, going down and player against player, per player.
/// Players hurt each other only when both chose to leave passive mode (constitution 6a). The system never
/// shows anything: whether blood is drawn is each viewer's own setting (ADR 0057).
/// </summary>
public sealed partial class CombatSystem(CombatCatalog catalog, IArsenal arsenal, ICombatSurroundings? surroundings = null) : ISystem, Gde.Saving.IAdoptsPlayer
{
    private const double GameHoursPerSecond = 24.0 / 1440; // a game day lasts 1440 s
    private const int MaxFighters = 64;

    private readonly ICombatSurroundings _around = surroundings ?? new OpenCombatSurroundings();
    private readonly Dictionary<PlayerId, Fighter> _fighters = new(MaxFighters);
    private readonly CombatRulesData _rules = catalog.Rules;
    private double _now;

    public string Key => "combat";

    private Fighter Get(PlayerId player)
    {
        if (!_fighters.TryGetValue(player, out var f))
            _fighters[player] = f = new Fighter(player, catalog.Weapons.Count, _rules.MaxHealth);
        return f;
    }

    public FighterView View(PlayerId player)
    {
        var f = Get(player);
        var w = catalog.Weapons[f.Weapon];
        var hungry = f.Difficulty != Difficulty.Ontspannen;
        return new FighterView(f.Health, f.Armor, w.Id, w.Kind == WeaponKind.Melee ? 0 : Rounds(f, w), f.Downed > 0, f.Passive,
            f.ProtectedUntil > _now, BlockActive(f), CombatMath.Hunger(_rules.Hunger, f.Hungry, f.Bonus, hungry),
            CombatMath.HurtWalk(_rules, f.Health) * CombatMath.HungerWalk(_rules.Hunger, f.Hungry, f.Bonus, hungry) * (Poisoned?.Invoke(f.Id) == true ? PoisonSpeed : 1), f.ShowGore);
    }

    /// <summary>Down players cannot be arrested, shot again or act.</summary>
    public bool IsDowned(PlayerId player) => _fighters.TryGetValue(player, out var f) && f.Downed > 0;

    public bool ShowsGore(PlayerId viewer) => !_fighters.TryGetValue(viewer, out var f) || f.ShowGore;

    // ---- weapons and ammunition

    private bool Owns(Fighter f, WeaponDef w) => w.Index == 0 || arsenal.Has(f.Id, w.Id) || f.Found.ContainsKey(w.Id);

    private int Rounds(Fighter f, WeaponDef w) => arsenal.Has(f.Id, w.Id) ? arsenal.Rounds(f.Id, w.Id) : f.Found.GetValueOrDefault(w.Id);

    private void SetRounds(Fighter f, WeaponDef w, int rounds)
    {
        if (arsenal.Has(f.Id, w.Id)) arsenal.SetRounds(f.Id, w.Id, rounds);
        else if (f.Found.ContainsKey(w.Id)) f.Found[w.Id] = rounds;
    }

    private bool Loaded(Fighter f, WeaponDef w) => w.Kind == WeaponKind.Melee || Rounds(f, w) > 0;

    private void Equip(Fighter f, int weapon, SimContext context)
    {
        if (f.Weapon == weapon) return;
        f.Weapon = weapon;
        EndBlock(f);
        context.Publish(new WeaponChanged(f.Id, catalog.Weapons[weapon].Id));
    }

    private void SelectSlot(Fighter f, int slot, SimContext context)
    {
        var count = catalog.Weapons.Count;
        var current = catalog.Weapons[f.Weapon];
        var start = current.Slot == slot ? f.Weapon + 1 : 0;
        for (var i = 0; i < count; i++)
        {
            var w = catalog.Weapons[(start + i) % count];
            if (w.Slot != slot || !Owns(f, w)) continue;
            Equip(f, w.Index, context);
            if (!Loaded(f, w)) context.Publish(new CombatNotice(f.Id, CombatText.Empty));
            return;
        }
        context.Publish(new CombatNotice(f.Id, CombatText.SlotEmpty));
    }

    private void Cycle(Fighter f, int direction, SimContext context)
    {
        var count = catalog.Weapons.Count;
        var step = direction > 0 ? 1 : count - 1;
        for (int i = 1, at = f.Weapon; i < count; i++)
        {
            at = (at + step) % count;
            var w = catalog.Weapons[at];
            if (!Owns(f, w) || !Loaded(f, w)) continue;
            Equip(f, at, context);
            return;
        }
    }

    // ---- commands

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case AttackCommand c:
            {
                var f = Get(c.Player);
                if (c.Held && !f.Held) f.Wants = true;
                (f.Held, f.Crouching) = (c.Held, c.Crouching);
                if (double.IsFinite(c.Aim)) f.Aim = c.Aim;
                f.Speed = double.IsFinite(c.Speed) ? c.Speed : 0;
                f.AimDistance = double.IsFinite(c.AimDistance) ? c.AimDistance : 0;
                break;
            }
            case BlockCommand c: Block(Get(c.Player), c.Held); break;
            case SelectWeaponCommand c:
                if (catalog.Find(c.Weapon) is { } chosen && Owns(Get(c.Player), chosen)) Equip(Get(c.Player), chosen.Index, context);
                break;
            case WeaponSlotCommand c: SelectSlot(Get(c.Player), c.Slot, context); break;
            case CycleWeaponCommand c: Cycle(Get(c.Player), c.Direction, context); break;
            case PickupWeaponCommand c: Pickup(Get(c.Player), context); break;
            case PassiveCommand c: SetPassive(Get(c.Player), c.Passive, context); break;
            case CombatSettingsCommand c:
            {
                var f = Get(c.Player);
                f.Difficulty = Enum.IsDefined(c.Difficulty) ? c.Difficulty : Difficulty.Standaard;
                f.DamageScale = double.IsFinite(c.DamageScale) ? Math.Clamp(c.DamageScale, 0, 2) : 1;
                f.ShowGore = c.ShowGore;
                break;
            }
        }
    }

    private void SetPassive(Fighter f, bool passive, SimContext context)
    {
        if (f.Passive == passive) return;
        if (_now < f.PassiveFreeAt)
        {
            context.Publish(new CombatNotice(f.Id, CombatText.PassiveWait));
            return;
        }
        f.Passive = passive;
        f.PassiveFreeAt = _now + _rules.Pvp.ToggleCooldown;
        context.Publish(new CombatNotice(f.Id, passive ? CombatText.PassiveOn : CombatText.PassiveOff));
    }

    // ---- block

    private void Block(Fighter f, bool held)
    {
        var was = f.BlockPressed;
        f.BlockPressed = held;
        if (!held) EndBlock(f);
        else if (!was && !f.Blocking && f.Downed <= 0 && !f.InVehicle && catalog.Weapons[f.Weapon].Kind == WeaponKind.Melee && _now >= f.BlockRecoverUntil)
            (f.Blocking, f.BlockSince) = (true, _now);
    }

    private void EndBlock(Fighter f)
    {
        if (!f.Blocking) return;
        f.Blocking = false;
        f.BlockRecoverUntil = _now + _rules.Block.RecoverSeconds;
    }

    private bool BlockActive(Fighter f) => f.Blocking && _now - f.BlockSince < _rules.Block.MaxSeconds;

    // ---- harm

    /// <summary>The player's own option for damage to themselves; without it the level decides.</summary>
    public Func<PlayerId, double>? DamageTaken { get; set; }

    /// <summary>Whether a player is in bad water (blue-green algae): it slows and wears them down, never below the floor.</summary>
    public Func<PlayerId, bool>? Poisoned { get; set; }

    private const double PoisonPerSecond = 1.2, PoisonFloor = 40, PoisonSpeed = 0.62;

    /// <summary>Harm from the world (not from a player): difficulty, block, armour, then health.</summary>
    private void Hurt(Fighter f, double amount, DamageKind kind, SimContext context, double dirX = 0, double dirY = 0)
    {
        if (f.Downed > 0 || !(amount > 0) || !double.IsFinite(amount)) return;
        var blocked = false;
        if (kind != DamageKind.Exhaustion)
        {
            amount *= f.DamageScale * (DamageTaken?.Invoke(f.Id) ?? _rules.DifficultyDamage.GetValueOrDefault(f.Difficulty switch
            {
                Difficulty.Ontspannen => "ontspannen",
                Difficulty.Uitdagend => "uitdagend",
                _ => "standaard",
            }, 1));
            if (kind == DamageKind.Melee && BlockActive(f)) (amount, blocked) = (amount * _rules.Block.Factor, true);
            var absorbed = Math.Min(f.Armor, amount * (kind is DamageKind.Fall or DamageKind.Blast ? 0.5 : 1));
            f.Armor -= absorbed;
            amount -= absorbed;
        }
        f.Health = Math.Max(0, f.Health - amount);
        if (kind != DamageKind.Exhaustion) context.Publish(new PlayerHurt(f.Id, amount, kind, null, dirX, dirY, blocked));
        if (f.Health <= 0) Down(f, kind, context);
    }

    private void Down(Fighter f, DamageKind kind, SimContext context)
    {
        f.Downed = _rules.DownedSeconds;
        f.SwingAt = -1;
        f.Held = f.Wants = f.Exhausted = false;
        EndBlock(f);
        var free = _around.MissionActive(f.Id);
        context.Publish(new PlayerKnockedDown(f.Id, kind, null, free));
        // the economy charges the hospital bill or the fine on this
        if (!free) context.Publish(new PlayerDowned(f.Id, f.Stars, false));
        context.Publish(new CombatNotice(f.Id, CombatText.Downed));
    }

    private void Restore(Fighter f)
    {
        f.Health = _rules.MaxHealth;
        f.Armor = 0;
        f.Downed = 0;
    }

    private bool PvpAllowed(Fighter attacker, Fighter target, SimContext context)
    {
        if (attacker.Passive || target.Downed > 0 || !_around.SameRoom(attacker.Id, target.Id)) return false;
        if (target.Passive)
        {
            // one notice per few seconds: a burst is one attempt
            if (!target.AttemptNoticed.TryGetValue(attacker.Id, out var until) || until <= _now)
            {
                target.AttemptNoticed[attacker.Id] = _now + _rules.Pvp.AttemptNoticeSeconds;
                context.Publish(new CombatNotice(target.Id, CombatText.Attempt, attacker.Id));
            }
            return false;
        }
        return target.ProtectedUntil <= _now;
    }

    /// <summary>A hit between players: capped, no difficulty scaling, going down costs nothing and is instant.</summary>
    private void PvpHit(Fighter attacker, Fighter target, double amount, DamageKind kind, double dirX, double dirY, SimContext context)
    {
        amount = Math.Min(_rules.Pvp.MaxDamage, amount);
        if (!(amount > 0)) return;
        attacker.ProtectedUntil = 0; // whoever attacks gives up their protection
        var blocked = kind == DamageKind.Melee && BlockActive(target);
        if (blocked) amount *= _rules.Block.Factor;
        var absorbed = Math.Min(target.Armor, amount);
        target.Armor -= absorbed;
        target.Health = Math.Max(0, target.Health - (amount - absorbed));
        context.Publish(new PlayerHurt(target.Id, amount - absorbed, kind, attacker.Id, dirX, dirY, blocked));
        if (target.Health > 0) return;

        Restore(target);
        EndBlock(target);
        target.SwingAt = -1;
        target.ProtectedUntil = _now + _rules.Pvp.ProtectSeconds;
        context.Publish(new PlayerKnockedDown(target.Id, kind, attacker.Id, true));
        context.Publish(new PlayerDowned(target.Id, target.Stars, true));
        context.Publish(new PlayerRevived(target.Id, context.Find(target.Id)?.Position ?? default, false));
        context.Publish(new CombatNotice(target.Id, CombatText.DownedYou, attacker.Id));
        for (var i = 0; i < context.Players.Count; i++)
        {
            var other = context.Players[i];
            if (other.Connected && other.Id != target.Id)
                context.Publish(new CombatNotice(other.Id, CombatText.DownedOther, attacker.Id, target.Id));
        }
    }

    // ---- events

    public void On(IEvent happened, SimContext context)
    {
        switch (happened)
        {
            case PlayerJoined j: Get(j.Player); break;
            // the companion does you good: a kiss more than a high five (game/js/romancepace.js)
            case Gde.Progress.GestureMade g: Heal(Get(g.Player), g.Kiss ? 25 : 10); break;
            case PlayerLeft l: Get(l.Player).Calm(); break;
            case DamagePlayer d: Hurt(Get(d.Player), d.Amount, d.Kind, context); break;
            // in a vehicle the bodywork takes it
            case Gde.Police.PoliceShotHit shot when !Get(shot.Player).InVehicle: Hurt(Get(shot.Player), shot.Damage, DamageKind.Bullet, context); break;
            case HealPlayer h: Heal(Get(h.Player), h.Amount); break;
            case FoodEaten e:
            {
                var f = Get(e.Player);
                Heal(f, e.Health);
                f.Hungry = 0;
                var bonus = Math.Min(_rules.Hunger.MaxBonusHours, _rules.FoodBonusHours.GetValueOrDefault(e.Food));
                if (bonus > 0) f.Bonus = bonus;
                break;
            }
            case ArmorBought a:
            {
                var f = Get(a.Player);
                f.Armor = Math.Min(_rules.MaxArmor, f.Armor + a.Points);
                break;
            }
            case TimeSkipped { Kind: SkipKind.Sleep }:
                for (var i = 0; i < context.Players.Count; i++)
                {
                    var sleeper = Get(context.Players[i].Id);
                    (sleeper.Hungry, sleeper.Bonus) = (0, 0);
                }
                break;
            case PlayerArrested a: Released(Get(a.Player)); break;
            case WantedChanged w: Get(w.Player).Stars = w.Stars; break;
            case PlayerSwimming s:
                Get(s.Player).Exhausted = s.Exhausted;
                if (s.Exhausted) context.Publish(new CombatNotice(s.Player, CombatText.Exhausted));
                break;
            case PlayerLeftWater w: Get(w.Player).Exhausted = false; break;
            // hitting the water hurts (game/js/vehicle.js)
            case PlayerPlunged p: Hurt(Get(p.Player), p.Small ? 5 : 10, DamageKind.Vehicle, context); break;
            case VehicleEntered v:
            {
                var f = Get(v.Player);
                (f.Vehicle, f.VehicleId, f.SwingAt) = (v.Seat, v.Vehicle.Value, -1);
                EndBlock(f);
                break;
            }
            case VehicleExited v: Get(v.Player).Vehicle = -1; break;
            case VehicleExploded v:
                for (var i = 0; i < context.Players.Count; i++)
                {
                    var f = Get(context.Players[i].Id);
                    if (context.Players[i].Connected && f.InVehicle && f.VehicleId == v.Vehicle.Value)
                        Hurt(f, _rules.ExplosionSelfBlast, DamageKind.Blast, context);
                }
                break;
            case DropWeaponRequest d: Drop(d.Weapon, d.Where, d.Police, context); break;
        }
    }

    private void Heal(Fighter f, double amount)
    {
        if (f.Downed <= 0 && amount > 0 && double.IsFinite(amount)) f.Health = Math.Min(_rules.MaxHealth, f.Health + amount);
    }

    private void Released(Fighter f)
    {
        Restore(f);
        f.Stars = 0;
        f.SwingAt = -1;
    }

    // ---- tick

    public void Tick(SimContext context)
    {
        _now = context.Tick * Simulation.TickSeconds;
        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
        {
            var player = players[i];
            if (!player.Connected) continue;
            Remember(player, context.Tick);
            var f = Get(player.Id);
            if (f.Downed > 0)
            {
                if ((f.Downed -= context.Delta) <= 0) Revive(f, player, context);
                continue;
            }
            TickHunger(f, context);
            if (f.Health > PoisonFloor && Poisoned?.Invoke(f.Id) == true) f.Health = Math.Max(PoisonFloor, f.Health - PoisonPerSecond * context.Delta);
            if (f.Exhausted) Hurt(f, _rules.ExhaustionPerSecond * context.Delta, DamageKind.Exhaustion, context);
            if (f.Blocking && !BlockActive(f)) EndBlock(f);
            if (f.Downed <= 0) TickAttack(f, player, context);
        }
        TickBullets(context);
        TickThrown(context);
        TickDrops(context);
    }

    private void Revive(Fighter f, Player player, SimContext context)
    {
        Restore(f);
        f.Stars = 0;
        context.Publish(new PlayerRevived(f.Id, _around.Hospital(player.Position), true));
        context.Publish(new CombatNotice(f.Id, CombatText.Revived));
    }

    private void TickHunger(Fighter f, SimContext context)
    {
        var hours = context.Delta * GameHoursPerSecond;
        var before = f.Hungry;
        f.Hungry = Math.Min(_rules.Hunger.MaxHours, f.Hungry + hours);
        f.Bonus = Math.Max(0, f.Bonus - hours);
        if (f.Difficulty != Difficulty.Ontspannen && before < _rules.Hunger.HungryAfter && f.Hungry >= _rules.Hunger.HungryAfter)
            context.Publish(new CombatNotice(f.Id, CombatText.HungerTip));
    }
}

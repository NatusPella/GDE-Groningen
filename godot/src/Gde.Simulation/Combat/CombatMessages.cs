using Gde.Core;

namespace Gde.Combat;

public enum DamageKind { Melee, Bullet, Vehicle, Fall, Blast, Exhaustion }

public enum Difficulty { Ontspannen, Standaard, Uitdagend }

// Commands.

/// <summary>The attack button. Aim in radians, atan2(dy, dx) in the world frame. A short tap during the cooldown still counts.</summary>
public sealed record AttackCommand(PlayerId Player, bool Held, double Aim, bool Crouching = false, double Speed = 0, double AimDistance = 0) : ICommand;
/// <summary>Block with a melee weapon (held).</summary>
public sealed record BlockCommand(PlayerId Player, bool Held) : ICommand;
public sealed record SelectWeaponCommand(PlayerId Player, string Weapon) : ICommand;
/// <summary>Number key: the owned weapons of slot 1 to 4, pressing again cycles.</summary>
public sealed record WeaponSlotCommand(PlayerId Player, int Slot) : ICommand;
/// <summary>Mouse wheel: the next (1) or previous (-1) weapon that still has ammunition.</summary>
public sealed record CycleWeaponCommand(PlayerId Player, int Direction) : ICommand;
public sealed record PickupWeaponCommand(PlayerId Player) : ICommand;
public sealed record PassiveCommand(PlayerId Player, bool Passive) : ICommand;
/// <summary>A player's own settings: difficulty, extra damage help (1 is none) and blood on their screen.</summary>
public sealed record CombatSettingsCommand(PlayerId Player, Difficulty Difficulty, double DamageScale, bool ShowGore) : ICommand;

// Events other systems publish for combat.

/// <summary>Harm from the world (police bullet, traffic, fall, water).</summary>
public sealed record DamagePlayer(PlayerId Player, double Amount, DamageKind Kind) : IEvent;
public sealed record HealPlayer(PlayerId Player, double Amount) : IEvent;
public sealed record PlayerSwimming(PlayerId Player, bool Exhausted) : IEvent;
/// <summary>A swimmer is out of the water again, or down; whatever tiredness there was is over.</summary>
public sealed record PlayerLeftWater(PlayerId Player) : IEvent;
/// <summary>Somebody drops a weapon on the street (a road rager, a downed officer).</summary>
public sealed record DropWeaponRequest(string Weapon, WorldPos Where, bool Police) : IEvent;

// Events combat publishes.

public sealed record PlayerHurt(PlayerId Player, double Amount, DamageKind Kind, PlayerId? By, double DirX, double DirY, bool Blocked) : IEvent;
/// <summary>Down. ByPlayer is free of charge (constitution 6a); Free also covers missions.</summary>
public sealed record PlayerKnockedDown(PlayerId Player, DamageKind Kind, PlayerId? ByPlayer, bool Free) : IEvent;
/// <summary>Up again, healed. Whoever moves players puts them at Where (hospital, or on the spot after PvP).</summary>
public sealed record PlayerRevived(PlayerId Player, WorldPos Where, bool Move) : IEvent;
public sealed record CombatNotice(PlayerId Player, TextKey Text, PlayerId? Other = null, PlayerId? Target = null) : IEvent;
public sealed record WeaponChanged(PlayerId Player, string Weapon) : IEvent;
public sealed record WeaponFired(PlayerId Player, string Weapon, WorldPos From, double Aim) : IEvent;
public sealed record MeleeSwung(PlayerId Player, string Weapon, double Aim) : IEvent;
public enum HitSurface { Body, Block, Wall, Vehicle, Ground }
public sealed record WeaponHit(PlayerId Attacker, string Weapon, HitSurface Surface, WorldPos Where) : IEvent;
/// <summary>A walker was hit. Blood is drawn only for viewers with gore on.</summary>
public sealed record NpcHit(PlayerId Attacker, EntityId Target, double Damage, bool Lethal, DamageKind Kind, double DirX, double DirY) : IEvent;
/// <summary>A drop of the water pistol on a vehicle: enough of them put a fire out.</summary>
public sealed record VehicleDoused(PlayerId Player, EntityId Vehicle) : IEvent;

/// <param name="Where">Where a bullet hit, when known: it breaks the lamp there.</param>
public sealed record VehicleStruck(PlayerId Attacker, EntityId Vehicle, double Damage, WorldPos? Where = null) : IEvent;
/// <summary>A bullet through a street lamp.</summary>
public sealed record LampShot(long Key) : IEvent;
/// <summary>A carbide can or rocket leaves a hand: who does not run the fight draws its flight from this.</summary>
public sealed record Lobbed(PlayerId Attacker, double X, double Y, double VelX, double VelY, double VelUp, bool Rocket) : IEvent;
public sealed record Explosion(PlayerId Attacker, WorldPos Where, bool Carbid) : IEvent;
public sealed record WeaponDropped(int Drop, string Weapon, WorldPos Where, bool Police) : IEvent;
public sealed record WeaponPickedUp(PlayerId Player, int Drop, string Weapon) : IEvent;

/// <summary>Text keys used by code; the Dutch text is in text/combat.nl.json.</summary>
public static class CombatText
{
    public static readonly TextKey SlotEmpty = new("combat.slot.none"), Empty = new("combat.empty"), Downed = new("combat.downed"),
        Revived = new("combat.revived"), Exhausted = new("combat.exhausted"), HungerTip = new("combat.hunger.tip"),
        HungerFull = new("combat.hunger.full"), HungerPeckish = new("combat.hunger.peckish"), HungerStarving = new("combat.hunger.starving"),
        PassiveOn = new("combat.passive.on"), PassiveOff = new("combat.passive.off"), PassiveWait = new("combat.passive.wait"),
        DownedYou = new("combat.pvp.downedYou"), DownedOther = new("combat.pvp.downedOther"), Attempt = new("combat.pvp.attempt"),
        PickupHave = new("combat.pickup.have"), PickupFull = new("combat.pickup.full"), PickupDone = new("combat.pickup.done");
}

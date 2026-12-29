using Gde.Core;

namespace Gde.Interiors;

/// <summary>Back: in through the back door of a home.</summary>
public sealed record EnterBuilding(PlayerId Player, long Building, bool Back = false) : ICommand;
public sealed record LeaveBuilding(PlayerId Player) : ICommand;
public sealed record SetSneaking(PlayerId Player, bool Sneaking) : ICommand;
public sealed record SetDoorAccess(PlayerId Player, bool ShopsAlwaysOpen, bool AllDoorsOpen) : ICommand;
/// <summary>Flat is the level of an apartment in the building, 0 for the front door on the street.</summary>
public sealed record StartLockPick(PlayerId Player, long Building, int Flat = 0, bool Back = false) : ICommand;
/// <summary>Walking through a front door on a gallery of the building the player is in, and back.</summary>
public sealed record EnterFlat(PlayerId Player, int Flat) : ICommand;
public sealed record LeaveFlat(PlayerId Player) : ICommand;
/// <summary>The floor level somebody stands on: who is on another one is in another room.</summary>
public sealed record SetFloor(PlayerId Player, int Level) : ICommand;
public sealed record PressLockPick(PlayerId Player) : ICommand;
public sealed record KickDoor(PlayerId Player, long Building, int Flat = 0, bool Back = false) : ICommand;
public sealed record ShootLock(PlayerId Player, long Building, int Flat = 0, bool Back = false) : ICommand;
/// <summary>A blow or a shot at the resident of the home the player is in.</summary>
public sealed record StrikeResident(PlayerId Player, bool Shot) : ICommand;
public sealed record TalkOut(PlayerId Player) : ICommand;
public sealed record TakeLoot(PlayerId Player) : ICommand;
/// <summary>A coin down the hall: a resident who is up looks the other way for a moment.</summary>
public sealed record TossCoin(PlayerId Player) : ICommand;
/// <summary>Buying what the desk the player stands at sells.</summary>
public sealed record BuyAtCounter(PlayerId Player) : ICommand;
/// <summary>A lookout outside distracts the resident, or warns the others.</summary>
public sealed record LookoutSignal(PlayerId Player, bool Distract) : ICommand;

/// <summary>A short line for one player. Amount fills {0} in the text, when it has one.</summary>
public sealed record InteriorNotice(PlayerId Player, TextKey Text, long Amount = 0) : IEvent;
public sealed record BuildingEntered(PlayerId Player, long Building) : IEvent;
public sealed record BuildingLeft(PlayerId Player, long Building) : IEvent;
/// <summary>World state: everyone draws the door open.</summary>
public sealed record HomeBrokenOpen(long Building, PlayerId By, int Flat = 0) : IEvent;
/// <summary>Neighbours heard a kick or a shot.</summary>
public sealed record BurglaryNoise(PlayerId Player, WorldPos Where) : IEvent;
public sealed record ResidentChanged(long Building, ResidentState State, int Flat = 0) : IEvent;
public sealed record LootTaken(PlayerId Player, long Building, int Index, TextKey Item, int Value, bool Clean, int Flat = 0) : IEvent;
public sealed record LootSecured(PlayerId Player, int Pieces, long Amount) : IEvent;
public sealed record LootLost(PlayerId Player, long Amount) : IEvent;

/// <summary>What the interiors need to know of the rest of the game. Called every tick: must not allocate.</summary>
public interface IInteriorSurroundings
{
    /// <summary>The interior of a building, planned the same on every peer. Null when it has none.</summary>
    InteriorPlan? Plan(long building) => null;
    double Hour => 12;
    int Day => 1;
    int Stars(PlayerId player) => 0;
    bool Owns(PlayerId player, long building) => false;
    /// <summary>Outside the opening hours of a business (never a home).</summary>
    bool Closed(PlayerId player, InteriorPlan plan) => false;
    bool HasLoadedGun(PlayerId player) => false;
}

public static class InteriorText
{
    public static readonly TextKey
        Locked = new("interiors.locked"), OpenedPick = new("interiors.open.pick"), OpenedKick = new("interiors.open.kick"),
        OpenedShot = new("interiors.open.shot"), KickHeld = new("interiors.kick.held"), PickHit = new("interiors.pick.hit"),
        PickMiss = new("interiors.pick.miss"), PickBroken = new("interiors.pick.broken"), Woke = new("interiors.resident.woke"),
        Saw = new("interiors.resident.saw"), Calling = new("interiors.resident.calling"), Police = new("interiors.resident.police"),
        Bought = new("interiors.counter.bought"), Short = new("interiors.counter.short"),
        Down = new("interiors.resident.down"), ComeRound = new("interiors.resident.comeround"), TalkShort = new("interiors.talk.short"), TalkPlain = new("interiors.talk.plain"),
        TalkShy = new("interiors.talk.shy"), TalkApp = new("interiors.talk.app"), Agreed = new("interiors.talk.agreed"),
        Loot = new("interiors.loot.taken"), LootClean = new("interiors.loot.clean"), BagFull = new("interiors.loot.full"),
        Quota = new("interiors.loot.quota"), Empty = new("interiors.loot.empty"), Secured = new("interiors.loot.secured"),
        Lost = new("interiors.loot.lost"), Share = new("interiors.loot.share"),
        Tossed = new("interiors.coin.tossed"), TossUsed = new("interiors.coin.used"), WishPaid = new("interiors.wish.paid"), Wary = new("interiors.wary"), NeighboursFirst = new("interiors.neighbours.first"),
        NeighboursAgain = new("interiors.neighbours.again"), NeighboursApp = new("interiors.neighbours.app"),
        LookoutSent = new("interiors.lookout.sent"), LookoutNobody = new("interiors.lookout.nobody"),
        LookoutDistract = new("interiors.lookout.distract"), LookoutLate = new("interiors.lookout.late"),
        LookoutAwake = new("interiors.lookout.awake"), LookoutClear = new("interiors.lookout.clear");
}

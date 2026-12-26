using Gde.Core;

namespace Gde.Interiors;

/// <summary>
/// A home that can be entered. The world layer gives the same value for the same seed to everyone.
/// ResidentSpot is a free spot inside; Building, Floor and Number are only used for apartments.
/// </summary>
public readonly record struct Home(
    uint Seed, WorldPos Door, WorldPos ResidentSpot, bool Apartment = false, bool Empty = false, int Floor = 0, int Number = 0)
{
    public static Home InFlat(uint building, int floor, int number, WorldPos door, WorldPos residentSpot)
    {
        var seed = FlatRules.Seed(building, floor, number);
        return new Home(seed, door, residentSpot, true, FlatRules.IsEmpty(seed), floor, number);
    }
}

/// <summary>What the homes need to know about the rest of the game. Called every tick: implementations must not allocate.</summary>
public interface IInteriorSurroundings
{
    bool TryHome(uint seed, out Home home);
    /// <summary>Game clock, 0..24.</summary>
    double Hour => 12;
    int Day => 1;
    /// <summary>Owned or rented by any player, or a fixed place of the story: never burgled.</summary>
    bool IsProtected(uint seed) => false;
    /// <summary>Story, mission goal or "Alle deuren open" of this player.</summary>
    bool AlwaysOpen(uint seed, PlayerId player) => false;
    /// <summary>A firearm with ammunition in hand.</summary>
    bool HasGun(PlayerId player) => false;
    bool SightClear(WorldPos from, WorldPos to) => true;
    bool Wanted(PlayerId player) => false;
}

public sealed record KickDoorCommand(PlayerId Player, uint Seed) : ICommand;

/// <summary>Start picking, or press while picking.</summary>
public sealed record PickLockCommand(PlayerId Player, uint Seed) : ICommand;

public sealed record ShootLockCommand(PlayerId Player, uint Seed) : ICommand;

public sealed record RingBellCommand(PlayerId Player, uint Seed) : ICommand;

/// <summary>Stand still at a door and look: who seems to be in.</summary>
public sealed record InspectDoorCommand(PlayerId Player, uint Seed) : ICommand;

public sealed record EnterHomeCommand(PlayerId Player, uint Seed) : ICommand;

public sealed record LeaveHomeCommand(PlayerId Player) : ICommand;

public sealed record SneakCommand(PlayerId Player, bool Sneaking) : ICommand;

public sealed record TakeLootCommand(PlayerId Player, int Spot) : ICommand;

public sealed record TalkToResidentCommand(PlayerId Player) : ICommand;

/// <summary>Help another burglar from outside: distract the resident, or warn.</summary>
public sealed record LookoutCommand(PlayerId Player, bool Warn) : ICommand;

/// <summary>Published by combat when a resident is punched or shot.</summary>
public sealed record ResidentHit(uint Seed, PlayerId By) : IEvent;

/// <summary>Published by whoever arrests or respawns a player: the loot not yet brought home is gone.</summary>
public sealed record BurglarCaught(PlayerId Player) : IEvent;

/// <summary>A short line for one player's screen. Amount and Item fill {amount}, {count} and {item}.</summary>
public sealed record InteriorNotice(PlayerId Player, TextKey Text, long Amount = 0, TextKey Item = default, int Count = 0) : IEvent;

public sealed record HomeBrokenInto(PlayerId Player, uint Seed, EntryMethod Method) : IEvent;

public sealed record LootTaken(PlayerId Player, uint Seed, int Spot, int Value) : IEvent;

/// <summary>A kick or shot the neighbours heard: a disturbance for the police, not yet a burglary report.</summary>
public sealed record BurglaryNoise(PlayerId Player, WorldPos Where) : IEvent;

public sealed record ReputationHit(PlayerId Player, int Delta) : IEvent;

public static class InteriorText
{
    public static readonly TextKey
        PickOpen = new("interiors.pickOpen"), PickHit = new("interiors.pickHit"), PickMiss = new("interiors.pickMiss"),
        PickBroken = new("interiors.pickBroken"), KickMiss = new("interiors.kickMiss"), KickOpen = new("interiors.kickOpen"),
        ShotOpen = new("interiors.shotOpen"), Woke = new("interiors.woke"), Saw = new("interiors.saw"), Calls = new("interiors.calls"),
        TalkOffer = new("interiors.talkOffer"), TalkShort = new("interiors.talkShort"), Agreed = new("interiors.agreed"),
        Police = new("interiors.police"), Down = new("interiors.down"), Loot = new("interiors.loot"), LootClean = new("interiors.lootClean"),
        Empty = new("interiors.empty"), Wary = new("interiors.wary"), WaryHome = new("interiors.waryHome"), BagFull = new("interiors.bagFull"),
        BagSafe = new("interiors.bagSafe"), BagLost = new("interiors.bagLost"), FineReason = new("interiors.fine"),
        EarnReason = new("interiors.earn"), NeighboursFirst = new("interiors.neighbours.first"),
        NeighboursApp = new("interiors.neighbours.app"), NeighboursAgain = new("interiors.neighbours.again"),
        NothingToWatch = new("interiors.lookout.nothing"), NobodyNear = new("interiors.lookout.nobody"),
        Sent = new("interiors.lookout.sent"), Distracted = new("interiors.lookout.distracted"),
        TooLate = new("interiors.lookout.tooLate"), WarnAwake = new("interiors.lookout.awake"), WarnSafe = new("interiors.lookout.safe");

    public static TextKey Access(DoorAccess access) => new("interiors.access." + access);
}

/// <summary>The meter of one burglar, for the screen. Noticed, Sleep and CallLeft are 0..1.</summary>
public readonly record struct ResidentView(ResidentPhase Phase, double Noticed, double Sleep, double CallSeconds, double Alert);

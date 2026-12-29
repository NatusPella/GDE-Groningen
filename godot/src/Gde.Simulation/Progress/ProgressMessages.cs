using Gde.Core;

namespace Gde.Progress;

// The hooks for other systems, next to the existing StatRecorded: the recordUnique, unlockAchievement
// and recordMissionResult of the JavaScript game.

/// <summary>A player found something that is counted once: an animal, a fish species, a station.</summary>
public sealed record UniqueFound(PlayerId Player, string Set, string Value) : IEvent;

/// <summary>A player did something that is an achievement by itself.</summary>
public sealed record AchievementEarned(PlayerId Player, string Id) : IEvent;

/// <summary>
/// A finished run with a time or score. Missions use the record id "mission:N" (N = 1..8);
/// medal 0..3; mode is the difficulty the run was played on.
/// </summary>
public sealed record ResultRecorded(PlayerId Player, string Record, double Value, int Medal, bool LowerIsBetter, string Mode = "standaard") : IEvent;

public sealed record AchievementUnlocked(PlayerId Player, string Id) : IEvent;

/// <summary>Half or all of a category: the clothing piece that goes into this player's wardrobe.</summary>
public sealed record TallyReached(PlayerId Player, string Stat, int Total) : IEvent;

public sealed record MilestoneReached(PlayerId Player, string Category, bool Full, string Piece) : IEvent;

/// <summary>The player has looked at the achievements list.</summary>
public sealed record MarkAchievementsSeenCommand(PlayerId Player) : ICommand;

/// <summary>Vehicle of a player as progress counts it. Kind: auto, bus, fiets, fatbike, scooter, boot or politieauto.</summary>
public readonly record struct ProgressVehicle(string Kind, double Speed, bool Driver, bool Own);

/// <summary>
/// What progress needs to know about the world. The composition root answers it from the vehicle system
/// and the map; whatever is left at its default simply does not count.
/// </summary>
/// <summary>The aircraft a player is flying, as progress counts it.</summary>
public readonly record struct ProgressCraft(bool Helicopter, bool Own, bool OnGround, bool NearBalloon = false);

public interface IProgressSurroundings
{
    ProgressCraft? Craft(PlayerId player) => null;
    /// <summary>The kind of a train close enough to be seen, or null.</summary>
    string? TrainSeen(WorldPos position) => null;
    /// <summary>True while the player drives alongside a moving train, and faster than it.</summary>
    bool RacingTrain(PlayerId player) => false;
    bool AtClosedCrossing(WorldPos position) => false;
    bool Storm(WorldPos position) => false;
    string? Station(int station) => null;
    bool VillageStation(string station) => false;
    int Neighbourhoods => 0;
    ProgressVehicle? Vehicle(PlayerId player) => null;
    bool Swimming(PlayerId player) => false;
    /// <summary>The neighbourhood the position is inside, never merely the nearest.</summary>
    string? District(WorldPos position) => null;
    string? Landmark(WorldPos position) => null;
    /// <summary>The area id of a neighbourhood by the name it had in the old game, or null.</summary>
    string? DistrictNamed(string name) => null;
    bool InOmmeland(WorldPos position) => false;
    bool Thunder(WorldPos position) => false;
    double SunElevation => 0;
    double Hour => 0;
    /// <summary>"buurt", "wijk", "woonplaats", "gemeente" or "provincie".</summary>
    string? AreaLevel(string area) => null;
}

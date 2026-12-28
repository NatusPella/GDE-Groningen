using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Saving;

public enum HeroCharacter { Tammo, Tessa }

public sealed record ImportedVitals(double Health, double Armor, double ArmorBag);

/// <summary>Ammo null means unlimited.</summary>
public sealed record ImportedInventory(
    string Weapon,
    IReadOnlyDictionary<string, long?> Ammo,
    IReadOnlyDictionary<string, long> Food,
    IReadOnlyList<string> Furniture,
    IReadOnlyList<string> FurniturePending,
    IReadOnlyList<string> FurnitureBuilt);

/// <summary>Position null: the vehicle is in the garage or lost.</summary>
public sealed record ImportedVehicle(
    string Model,
    string Color,
    IReadOnlyList<string> Upgrades,
    bool Lost,
    bool InGarage,
    WorldPos? Position,
    double Heading,
    double? Health,
    bool Flat,
    JsonObject Raw);

public sealed record ImportedParcel(string Id, string Kind, double Hectares, long PricePaid, int Day, JsonObject Raw);

/// <summary>Buildings and business state stay in their encoded form until the property system reads them.</summary>
public sealed record ImportedProperty(
    IReadOnlyList<ImportedVehicle> Vehicles,
    IReadOnlyList<ImportedParcel> Parcels,
    JsonNode? Buildings,
    double Debt,
    IReadOnlyList<string> Outfits,
    string? HeroColor,
    IReadOnlyList<string> HeroUpgrades,
    int Stamps);

public sealed record ImportedProgress(
    IReadOnlyList<string> StepsDone,
    IReadOnlyList<string> StepsSkipped,
    IReadOnlyList<string> StepsWaived,
    IReadOnlyList<string> Advances,
    IReadOnlyList<string> Cards,
    IReadOnlyList<string> Flags,
    string? PickedStep,
    int MissionIndex,
    IReadOnlyList<int> MissionsCompleted,
    IReadOnlyList<int> MissionsSeen,
    int CalendarDay,
    IReadOnlyList<string> Landmarks,
    IReadOnlyList<string> Districts,
    IReadOnlyList<string> Events,
    bool Gated = false);

/// <summary>A best time or score; Best null means never finished. Medal 0 (none) to 3.</summary>
public sealed record ImportedRecord(double? Best, int Medal, int Runs);

/// <summary>Unlocked maps an achievement to its time of unlocking (1 when the export does not know it).</summary>
public sealed record ImportedAchievements(
    IReadOnlyDictionary<string, long> Unlocked,
    IReadOnlyDictionary<string, double> LifetimeStats,
    IReadOnlyDictionary<string, IReadOnlyList<string>> Sets,
    IReadOnlyDictionary<string, ImportedRecord> Missions,
    IReadOnlyDictionary<string, ImportedRecord> Challenges);

public sealed record ImportedGame
{
    public required string Name { get; init; }
    public required int SourceVersion { get; init; }
    public required DateTimeOffset? SavedAt { get; init; }
    public required double PlaySeconds { get; init; }
    public required long Money { get; init; }
    public required HeroCharacter Character { get; init; }
    public required WorldPos? Position { get; init; }
    public required ImportedVitals Vitals { get; init; }
    public required ImportedInventory Inventory { get; init; }
    public required ImportedProperty Property { get; init; }
    public required ImportedProgress Progress { get; init; }
    public required ImportedAchievements Achievements { get; init; }
    public required IReadOnlyDictionary<string, double> Stats { get; init; }

    /// <summary>Per-player progress that travels beside the save (career, fish book, farm, ...), by its JavaScript key.</summary>
    public required JsonObject Personal { get; init; }

    /// <summary>Save fields without a typed property, known or unknown; shops, meubels and prestaties are only partly typed, so they are here too.</summary>
    public required JsonObject Unmodelled { get; init; }

    public required IReadOnlyList<TextKey> Warnings { get; init; }
}

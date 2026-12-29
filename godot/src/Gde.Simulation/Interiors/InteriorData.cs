using System.Text.Json;

namespace Gde.Interiors;

public sealed record KindRule(double MinW, double MinD, double Ceil);

public sealed record VariantRule(double MinW, double MinD, double Ceil = 0, double MinEdge = 0, bool NarrowDoor = false);

public sealed record HallMin(double MinW, double MinD);

public sealed record KindTable(
    double OpenHomeShare, double MinCeiling, double ApartmentMinArea, double BigShedMinArea,
    Dictionary<string, KindRule> Kinds, Dictionary<string, VariantRule> Variants, HallMin UntypedHome,
    Dictionary<string, string> Types, HashSet<string> NotEnterable);

public sealed record ItemDef(double W, double D, double H, string Color, bool Solid = true, double Y0 = 0, bool Essential = false);

/// <summary>Place: counter, sidebar, back, front, left, right, corner, center, rows, pews, tables, rug.</summary>
public sealed record FurnitureRule(
    string Type, string Place, bool Run = false, int Count = 1, double Chance = 1, double MinW = 0, double MinD = 0, double MaxW = 0,
    bool Chairs = false, bool Centred = false, string? Staff = null, string? Use = null, string? IfNoRoom = null);

public sealed record NpcRule(string Role, int Count = 1, double Chance = 1);

public sealed record UseRule(string Id, string On);

public sealed record RoomRule(string Id, double Share, List<FurnitureRule> Furniture, double MinW = 0);

public sealed record BackRule(double MinD, double MinW, double Depth, List<RoomRule> Rooms);

public sealed record Palette(string Wall, string Floor, string Accent);

public sealed record PlanRule(Palette Palette, List<FurnitureRule> Furniture, BackRule? Back = null, List<NpcRule>? Npc = null, List<UseRule>? Use = null);

public sealed record PlanTable(Dictionary<string, ItemDef> Items, Dictionary<string, PlanRule> Plans);

public sealed record NoiseRules(double Lockpick, double Kick, double Shot, double Walk, double Sneak, double Strike);

public sealed record HomeRules(double Night, double Evening, double Day, double AsleepNight, double AsleepDay);

public sealed record PickRules(int Pins, int MaxMisses, double[] Zones, double[] Speeds);

public sealed record ResidentRules(double Sight, double Reaction, double Call, double Hearing, double Distracted);

public sealed record LootKind(string Id, int Min, int Max);

public sealed record TalkRules(int[] Fee, double LootShare, int Minimum, double Shy, double App, double ShyFee, double AppFee,
    int PlainReputation, int ShyReputation, int AppReputation);

public sealed record NeighbourRules(double Cell, double Memory, int Max, int Worst);

public sealed record LookoutRules(double Reach, double Wait, double Valid);

public sealed record BurglaryData(
    NoiseRules Noise, HomeRules Home, PickRules Pick, ResidentRules Resident, List<LootKind> Loot, int LootMax, int LootPerDay,
    double CleanFactor, int BagSize, double GetAway, double AlertCleanHours, double AlertLoudHours, TalkRules Talk,
    NeighbourRules Neighbours, LookoutRules Lookout, int WishBonus = 0);

/// <summary>Everything read from data-src/interiors.</summary>
public sealed record InteriorContent(KindTable Kinds, PlanTable Plans, BurglaryData Burglary)
{
    private static readonly JsonSerializerOptions Options = new() { PropertyNameCaseInsensitive = true };

    public static InteriorContent Load(string directory)
    {
        T Read<T>(string file) => JsonSerializer.Deserialize<T>(File.ReadAllText(Path.Combine(directory, file)), Options)
            ?? throw new InvalidDataException(file);
        return new InteriorContent(Read<KindTable>("kinds.json"), Read<PlanTable>("plans.json"), Read<BurglaryData>("burglary.json"));
    }
}

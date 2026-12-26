using Gde.Core;

namespace Gde.Interiors;

public enum EntryMethod { Lockpick, Kick, Shot }

public enum ResidentPhase { Away, Asleep, Awake, Calling, Called, Down, Settled }

[Flags]
public enum ResidentEvents { None = 0, Woke = 1, Saw = 2, Calls = 4, Police = 8 }

public enum NeighbourType { Ordinary, Shy, StreetApp }

public enum LootKind { PiggyBank, Watch, Laptop, Necklace, DrawerCash, Console, Camera, Jewellery }

public readonly record struct LootItem(LootKind Kind, int Value)
{
    public TextKey Name => new("interiors.loot." + Kind);
}

/// <summary>One resident as one burglar knows them (inbraakregels.js maakBewoner).</summary>
public struct Resident
{
    public ResidentPhase Phase;
    public bool Sleeper;
    public double Sleep, Noticed, CallLeft, Alert, Distracted;

    public static Resident At(uint seed, double hour)
    {
        var night = BurglaryRules.IsNight(hour);
        var home = InteriorHash.Hash01(seed, 1) < (night ? 0.9 : hour >= 17.5 ? 0.65 : 0.3);
        var asleep = home && InteriorHash.Hash01(seed, 2) < (night ? 0.75 : 0.05);
        return new Resident
        {
            Phase = !home ? ResidentPhase.Away : asleep ? ResidentPhase.Asleep : ResidentPhase.Awake,
            Sleeper = asleep,
            Sleep = asleep ? 0 : 1,
        };
    }

    public void Wake() => (Phase, Sleeper, Sleep) = (ResidentPhase.Awake, false, 1);

    /// <summary>Hit: no more phone call, unless it was already made.</summary>
    public void KnockDown()
    {
        if (Phase != ResidentPhase.Called) Phase = ResidentPhase.Down;
    }

    public readonly bool CanTalk => Phase == ResidentPhase.Calling || (Phase == ResidentPhase.Awake && Noticed > 0);

    /// <summary>One step: noise is a single bang this step, distance in m, sight means a free line in the same hall.</summary>
    public ResidentEvents Tick(double noise, double distance, bool sight, bool moving, bool sneaking, double delta)
    {
        if (Distracted > 0)
        {
            Distracted = Math.Max(0, Distracted - delta);
            Noticed = 0;
            sight = false;
        }
        if (Phase is ResidentPhase.Away or ResidentPhase.Down or ResidentPhase.Called or ResidentPhase.Settled) return ResidentEvents.None;
        distance = Math.Max(0, distance);
        var hearing = Math.Max(0, 1 - distance / BurglaryRules.HearingRange);
        var step = moving ? (sneaking ? BurglaryRules.SneakNoise : BurglaryRules.WalkNoise) : 0;
        if (Phase == ResidentPhase.Asleep)
        {
            Sleep += noise * hearing * 1.2 + step * hearing * delta * 3;
            if (Sleep < 1) return ResidentEvents.None;
            Phase = ResidentPhase.Awake;
            Alert = 3;
            return ResidentEvents.Woke;
        }
        if (noise + step * delta > 0.05 && hearing > 0) Alert = Math.Min(6, Alert + 3);
        Alert = Math.Max(0, Alert - delta);
        var sees = sight && distance <= BurglaryRules.SightRange * (sneaking && Alert <= 0 ? 0.7 : 1);
        if (Phase == ResidentPhase.Calling)
        {
            CallLeft -= delta;
            if (CallLeft > 0) return ResidentEvents.None;
            Phase = ResidentPhase.Called;
            return ResidentEvents.Police;
        }
        if (!sees)
        {
            Noticed = Math.Max(0, Noticed - delta * 0.5);
            return ResidentEvents.None;
        }
        var happened = Noticed == 0 ? ResidentEvents.Saw : ResidentEvents.None;
        Noticed += delta;
        if (Noticed >= BurglaryRules.ReactionSeconds)
        {
            Phase = ResidentPhase.Calling;
            CallLeft = BurglaryRules.CallSeconds;
            happened |= ResidentEvents.Calls;
        }
        return happened;
    }
}

/// <summary>The timing game on the lock: a marker moves over a bar, press while it is in the zone, three pins.</summary>
public struct Lockpick
{
    public const int Pins = 3, MaxMisses = 4;

    public bool Active;
    public uint Seed;
    public int Pin, Misses, Direction;
    public double Position;

    public static Lockpick Start(uint seed) => new() { Active = true, Seed = seed, Direction = 1, Position = 0.05 };

    public readonly bool Opened => Pin >= Pins;
    public readonly bool Broken => Misses >= MaxMisses;
    public readonly double ZoneCentre => 0.2 + 0.6 * InteriorHash.Hash01(Seed, 40 + Math.Min(Pin, Pins - 1));
    public readonly double ZoneWidth => Pin switch { 0 => 0.2, 1 => 0.14, _ => 0.09 };
    private readonly double Speed => Pin switch { 0 => 0.9, 1 => 1.25, _ => 1.6 };

    public void Tick(double delta)
    {
        if (Opened || Broken) return;
        Position += Direction * Speed * delta;
        if (Position >= 1) (Position, Direction) = (1, -1);
        else if (Position <= 0) (Position, Direction) = (0, 1);
    }

    /// <summary>True for a hit. A miss drops one pin.</summary>
    public bool Press()
    {
        if (Opened || Broken) return false;
        if (Math.Abs(Position - ZoneCentre) <= ZoneWidth / 2)
        {
            Pin++;
            return true;
        }
        Pin = Math.Max(0, Pin - 1);
        Misses++;
        return false;
    }
}

/// <summary>The numbers and pure rules of burglary (inbraakregels.js, inbraakgesprek.js, inbraakburen.js, inbraakuitkijk.js; ADR 0068).</summary>
public static class BurglaryRules
{
    public const double SightRange = 11, HearingRange = 18, ReactionSeconds = 1.1, CallSeconds = 4;
    public const double LockpickNoise = 0.12, KickNoise = 0.7, ShotNoise = 1, WalkNoise = 0.05, SneakNoise = 0.003, HitNoise = 0.5;

    public const double DoorReach = 2.4, PickAbandon = 3.2, ApartmentReach = 1.1, ApartmentAbandon = 1.7;
    public const double ShotRange = 4.5, ShotCone = 0.7, KickInterval = 0.9;
    public const double LeaveDistance = 20, ResidentSight = 14, LiveRange = 34;
    public const int MaxOpenHomes = 40;

    public static bool IsNight(double hour) => hour < 7 || hour >= 22.5;

    public static double KickChance(int attempt) => Math.Min(0.9, 0.3 + 0.2 * Math.Max(0, attempt));

    public static bool NeighboursHear(EntryMethod method, double roll) =>
        method == EntryMethod.Shot || (method == EntryMethod.Kick && roll < 0.3);

    // loot
    public const int MaxLoot = 5, LootPerDay = 12, BagSize = 5;
    public const double CleanFactor = 1.5, BagDistance = 40;

    private static readonly (int Min, int Max)[] LootRange = [(15, 40), (30, 80), (50, 120), (40, 110), (10, 45), (35, 90), (25, 70), (20, 60)];

    private static int Round(double value) => (int)Math.Floor(value + 0.5); // Math.round of the JavaScript game

    public static int LootCount(uint seed) => 3 + (int)Math.Floor(InteriorHash.Hash01(seed, 7) * (MaxLoot - 2));

    public static LootItem Loot(uint seed, int spot)
    {
        var kind = (int)Math.Floor(InteriorHash.Hash01(seed, 100 + spot) * LootRange.Length) % LootRange.Length;
        var (min, max) = LootRange[kind];
        return new LootItem((LootKind)kind, Round(min + InteriorHash.Hash01(seed, 200 + spot) * (max - min)));
    }

    public static int LootValue(int value, bool clean) => clean ? Round(Math.Max(0, value) * CleanFactor) : Math.Max(0, value);

    /// <summary>Nobody heard or saw you and you made no bang.</summary>
    public static bool IsCleanJob(bool loud, bool seen, ResidentPhase phase) =>
        !loud && !seen && phase is ResidentPhase.Asleep or ResidentPhase.Away;

    /// <summary>Game hours a home stays wary after a job.</summary>
    public static double WaryHours(bool loud, bool seen) => loud || seen ? 48 : 24;

    // talking your way out
    public const int MinFee = 20;

    public static NeighbourType TypeOf(uint seed)
    {
        var roll = InteriorHash.Hash01(seed, 920);
        return roll < 0.2 ? NeighbourType.Shy : roll < 0.2 + 0.15 ? NeighbourType.StreetApp : NeighbourType.Ordinary;
    }

    public static int Fee(uint seed, int takenValue = 0)
    {
        var fee = Round(30 + InteriorHash.Hash01(seed, 900) * 30) + Round(Math.Max(0, takenValue) * 0.5);
        var factor = TypeOf(seed) switch { NeighbourType.Shy => 0.6, NeighbourType.StreetApp => 1.5, _ => 1 };
        return Math.Max(MinFee, Round(fee * factor));
    }

    public static int TalkReputation(NeighbourType type) => type switch { NeighbourType.Shy => 0, NeighbourType.StreetApp => -2, _ => -1 };

    public static TextKey TalkLine(uint seed)
    {
        var (name, count) = TypeOf(seed) switch { NeighbourType.Shy => ("shy", 2), NeighbourType.StreetApp => ("app", 2), _ => ("ordinary", 5) };
        return new TextKey($"interiors.talk.{name}.{(int)Math.Floor(InteriorHash.Hash01(seed, 910) * count) % count}");
    }

    // neighbourhoods
    public const double NeighbourCell = 120, NeighbourMemory = 2400;
    public const int NeighbourMax = 24, WorstDent = -4;

    public static int NeighbourDent(int times, NeighbourType type) =>
        Math.Max(WorstDent, -times + (type == NeighbourType.StreetApp ? -1 : 0));

    // lookout
    public const double LookoutReach = 25, LookoutCooldown = 6, LookoutValid = 300, DistractSeconds = 5;

    // what the door gives away
    public const double LieChance = 1.0 / 6;

    /// <summary>A hint about who is in, wrong about one time in six (inbraakmeter.js deurSignaal).</summary>
    public static (TextKey Line, bool Honest) DoorSignal(uint seed, double hour, ResidentPhase phase, bool sleeper)
    {
        var real = phase == ResidentPhase.Away ? ResidentPhase.Away : sleeper ? ResidentPhase.Asleep : ResidentPhase.Awake;
        var lies = InteriorHash.Hash01(seed, 300) < LieChance;
        var shown = !lies ? real : real == ResidentPhase.Away ? ResidentPhase.Awake : ResidentPhase.Away;
        var night = IsNight(hour);
        var line = shown switch
        {
            ResidentPhase.Asleep => "interiors.signal.asleep",
            ResidentPhase.Awake => night ? "interiors.signal.awakeNight" : hour >= 17.5 ? "interiors.signal.awakeEvening" : "interiors.signal.awakeDay",
            _ => night ? "interiors.signal.awayNight" : "interiors.signal.awayDay",
        };
        return (new TextKey(line), !lies);
    }
}

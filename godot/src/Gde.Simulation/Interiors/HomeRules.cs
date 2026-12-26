using Gde.Core;

namespace Gde.Interiors;

/// <summary>Deterministic hashes of the JavaScript game, so a home has the same resident and loot in both.</summary>
public static class InteriorHash
{
    /// <summary>inbraakregels.js hash01: 0..1 from a home seed and a purpose number.</summary>
    public static double Hash01(uint seed, int k = 0)
    {
        unchecked
        {
            var h = ((seed ^ 0x9e3779b9u) * 0x85ebca6bu) ^ (((uint)k + 0x7f4a7c15u) * 0xc2b2ae35u);
            h ^= h >> 15;
            h *= 0x2c1b3c6du;
            h ^= h >> 12;
            h *= 0x297a2d39u;
            h ^= h >> 15;
            return h / 4294967296.0;
        }
    }

    /// <summary>First value of rng.js mulberry32(seed).</summary>
    public static double Mulberry(uint seed)
    {
        unchecked
        {
            var a = seed + 0x6D2B79F5u;
            var t = (a ^ (a >> 15)) * (a | 1u);
            t ^= t + (t ^ (t >> 7)) * (t | 61u);
            return (t ^ (t >> 14)) / 4294967296.0;
        }
    }

    /// <summary>interiorrules.js interiorSeed, from the centre of the building (b.sd).</summary>
    public static uint BuildingSeed(double x, double y)
    {
        var h = Math.Sin((x * 1.37 + 3.1) * 127.1 + (y * 0.91 - 7.7) * 311.7) * 43758.5453;
        return (uint)Math.Floor((h - Math.Floor(h)) * 4294967295.0);
    }
}

public enum HomeStyle { Row, Corner, Semi, Detached, Farm, House }

/// <summary>Which buildings are homes, how big their hall must be and whether the door is open (interiorkinds.js, interiorrules.js).</summary>
public static class HomeRules
{
    public const double MinHallWidth = 2.6, MinHallDepth = 3.2;
    public const double UntypedMinWidth = 3.4, UntypedMinDepth = 4.5;
    public const double FlatHallMinWidth = 4, FlatHallMinDepth = 6;
    public const double MinCeiling = 2.1, MaxCeiling = 2.9;
    public const double ApartmentComplexArea = 220; // m2
    public const double WarehouseArea = 700;        // m2: a low, big untyped building is a hall, not a home
    public const double OpenShare = 0.85;

    public static bool IsHomeType(string? type) => type is "house" or "detached" or "terrace" or "semidetached_house"
        or "bungalow" or "residential" or "apartments" or "dormitory" or "farm" or "villa" or "chalet";

    /// <summary>A building without a type is a home when it is low and not a big shed (interiorkinds.js untypedKind).</summary>
    public static bool IsUntypedHome(double height, double area, double ridgeHeight) =>
        height < 5 && !(area >= WarehouseArea && ridgeHeight <= 12);

    public static bool HallFits(string? type, double width, double depth)
    {
        var untyped = type is null or "yes";
        return width >= (untyped ? UntypedMinWidth : MinHallWidth) && depth >= (untyped ? UntypedMinDepth : MinHallDepth);
    }

    /// <summary>Ceiling of the ground floor, or 0 when too low to stand in.</summary>
    public static double Ceiling(double floorHeight)
    {
        var ceiling = Math.Min(MaxCeiling, (floorHeight > 0 ? floorHeight : 3) - 0.15);
        return ceiling < MinCeiling ? 0 : ceiling;
    }

    public static HomeStyle StyleOf(string? type, double hallWidth) => type switch
    {
        "apartments" or "dormitory" => HomeStyle.House,
        "terrace" => HomeStyle.Row,
        "semidetached_house" => HomeStyle.Semi,
        "detached" or "villa" or "bungalow" or "chalet" => HomeStyle.Detached,
        "farm" => HomeStyle.Farm,
        _ => !(hallWidth > 0) ? HomeStyle.House : hallWidth < 5 ? HomeStyle.Row : hallWidth < 6.2 ? HomeStyle.Corner
            : hallWidth >= 7.5 ? HomeStyle.Detached : HomeStyle.House,
    };

    /// <summary>An "open house" share of the homes of others; an owned or rented one is always open.</summary>
    public static bool IsOpen(uint seed, bool owned = false) => owned || (seed % 1000) / 1000.0 < OpenShare;

    public static TextKey LockedLine(uint seed) => new("interiors.locked." + seed % 4);
}

public enum DoorAccess { Own, Open, Inside, Empty, Night, Refused, RingFirst }

/// <summary>Apartment complexes: floors, doors and who lets you in (interiorflat.js).</summary>
public static class FlatRules
{
    public const int MinFloors = 3, MaxFloors = 16;
    public const double EmptyShare = 0.12;
    public const double MinArea = 40, MaxArea = 110;
    public const int FamilyNames = 22, BellLines = 5;

    /// <summary>Reachable floors, ground floor included; 1 means there is nothing to go up to.</summary>
    public static int FloorCount(int storeys)
    {
        var n = Math.Min(MaxFloors, storeys);
        return n >= MinFloors ? n : 1;
    }

    public static int Number(int floor, int door) => floor * 100 + door + 1;

    public static uint Seed(uint building, int floor, int number)
    {
        unchecked
        {
            return building ^ ((uint)(floor + 3) * 0x27d4eb2fu) ^ ((uint)number * 0x165667b1u);
        }
    }

    public static bool IsEmpty(uint apartmentSeed) => InteriorHash.Mulberry(apartmentSeed ^ 0x3c6ef372u) < EmptyShare;

    public static TextKey FamilyName(uint building, int floor, int door)
    {
        unchecked
        {
            var seed = building ^ ((uint)(floor + 1) * 0x9e3779b1u) ^ ((uint)(door + 7) * 0x85ebca6bu);
            return new TextKey("interiors.family." + (int)(InteriorHash.Mulberry(seed) * FamilyNames));
        }
    }

    public static TextKey BellLine(uint building, int number, int times)
    {
        unchecked
        {
            var seed = building ^ ((uint)number * 2654435761u) ^ (uint)times;
            return new TextKey("interiors.bell." + (int)(InteriorHash.Mulberry(seed) * BellLines));
        }
    }

    /// <summary>aptAccess: always covers story, mission goal and the accessibility setting that opens all doors.</summary>
    public static DoorAccess Access(uint apartmentSeed, double hour, bool own = false, bool always = false, bool rang = false)
    {
        if (own) return DoorAccess.Own;
        if (always) return DoorAccess.Open;
        if (IsEmpty(apartmentSeed)) return DoorAccess.Empty;
        if (!rang) return DoorAccess.RingFirst;
        if (hour < 8 || hour >= 22) return DoorAccess.Night;
        unchecked
        {
            var roll = InteriorHash.Mulberry(apartmentSeed ^ ((uint)((int)Math.Floor(hour) + 1) * 0x9e3779b1u));
            return roll < 0.6 ? DoorAccess.Inside : DoorAccess.Refused;
        }
    }

    public static bool Lets(DoorAccess access) => access is DoorAccess.Own or DoorAccess.Open or DoorAccess.Inside;

    /// <summary>The floor the lift goes to: the choice if valid, else one up, from the top back down.</summary>
    public static int LiftTarget(int current, int floors, int choice = -1)
    {
        var n = Math.Clamp(floors, 1, MaxFloors);
        if (n <= 1) return 0;
        if (choice >= 0 && choice < n) return choice;
        return (Math.Clamp(current, 0, n - 1) + 1) % n;
    }

    public static int StairTarget(int current) => Math.Max(0, current - 1);

    /// <summary>Floor area of one apartment: the hall shared by the doors of the floor.</summary>
    public static double Area(double hallWidth, double hallDepth, int doors)
    {
        var whole = hallWidth * hallDepth;
        var share = whole * 0.8 / Math.Max(1, Math.Min(doors, Math.Ceiling(whole / 85)));
        return Math.Min(whole, Math.Clamp(share, MinArea, MaxArea));
    }
}

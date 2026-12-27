namespace Gde.Trucking;

/// <summary>A truck of a player's own firm; tiers 0 to 3 of engine, brakes and sleeper cab.</summary>
public sealed class FleetTruck
{
    public required int Id { get; init; }
    public required string Model { get; init; }
    public int Engine, Brakes, Cab;
    public double Wear;

    public int Tier(string upgrade) => upgrade switch { "engine" => Engine, "brakes" => Brakes, "cab" => Cab, _ => 0 };
}

public sealed record HiredDriver(string Id, string Name, double Skill, double Cut);

/// <summary>A run a hired driver is on: the outcome is fixed at the start, the money comes when it is collected.</summary>
public sealed class HiredRun
{
    public required string Driver { get; init; }
    public required int Truck { get; init; }
    public required long Price { get; init; }
    public required double Duration { get; init; }
    public required double Deadline { get; init; }
    public required double Damage { get; init; }
    public double Left;
}

/// <summary>Trucks, upgrades, hired drivers and service of one player (game/js/vrachtbedrijf.js).</summary>
public sealed class Fleet
{
    public const int MaxTrucks = 6, MaxDrivers = 5, BuyRank = 3, HireRank = 5;
    public const double WearPerKm = 0.08;
    public static readonly string[] Models = ["bakwagen", "sjouwer"];
    public static readonly string[] Upgrades = ["engine", "brakes", "cab"];

    public readonly List<FleetTruck> Trucks = [];
    public readonly List<HiredDriver> Drivers = [];
    public readonly List<HiredRun> Runs = [];
    public int Sequence;

    public static long UpgradeCost(string upgrade, int tier) => (upgrade, tier) switch
    {
        ("engine", 1) => 900, ("engine", 2) => 2200, ("engine", 3) => 4800,
        ("brakes", 1) => 700, ("brakes", 2) => 1700, ("brakes", 3) => 3600,
        ("cab", 1) => 800, ("cab", 2) => 2000, ("cab", 3) => 4200,
        _ => 0,
    };

    public static int UpgradeRank(int tier) => tier + 2;

    public static double EngineFactor(int tier) => tier switch { 1 => 1.08, 2 => 1.16, 3 => 1.25, _ => 1 };
    public static double BrakeFactor(int tier) => 1 + 0.1 * tier;
    public static double RestFactor(int tier) => tier switch { 1 => 0.85, 2 => 0.7, 3 => 0.55, _ => 1 };

    public static long ServiceCost(FleetTruck truck) => (long)Math.Round(truck.Wear * 3);

    public FleetTruck? Truck(int id) => Trucks.Find(t => t.Id == id);
    public FleetTruck Add(string model)
    {
        var truck = new FleetTruck { Id = ++Sequence, Model = model };
        Trucks.Add(truck);
        return truck;
    }

    public bool Busy(string driver) => Runs.Exists(r => r.Driver == driver);
    public bool OnTheRoad(int truck) => Runs.Exists(r => r.Truck == truck);

    private static uint Hash(int n)
    {
        var h = unchecked((uint)n ^ 0x9e3779b9u) * 0x85ebca6bu;
        h = unchecked((h ^ (h >> 13)) * 0xc2b2ae35u);
        return h ^ (h >> 16);
    }

    private static int TextHash(string s)
    {
        var h = 5381;
        foreach (var c in s) h = unchecked(h * 33 + c);
        return h;
    }

    private static readonly string[] First = ["Henk", "Jelmer", "Marit", "Sjoerd", "Aukje", "Geert", "Wietske", "Bram", "Lieke", "Roel"];
    private static readonly string[] Nick = ["de Remmer", "Dieselvoet", "Rustig-aan", "Koffiekan", "Zonder-Kaart", "de Bochtenman", "Vijfde-Versnelling", "Diepgang"];

    /// <summary>Three candidates for a seed; the better the driver, the larger the cut.</summary>
    public static IReadOnlyList<HiredDriver> Candidates(int seed)
    {
        var list = new HiredDriver[3];
        for (var i = 0; i < list.Length; i++)
        {
            var h = Hash(unchecked(seed * 31 + i * 17 + 5));
            var skill = Math.Round((0.5 + h % 51 / 100.0) * 100) / 100;
            list[i] = new HiredDriver($"d{h % 100000}", $"{First[h % 10]} {Nick[(h >> 8) % 8]}", skill, Math.Round((0.18 + skill * 0.2) * 100) / 100);
        }
        return list;
    }

    /// <summary>A driver and a truck take an order. A worn truck may break down: late and damaged.</summary>
    public void Dispatch(HiredDriver driver, FleetTruck truck, string orderId, long price, double deadline, double km)
    {
        var roll = Hash(unchecked(TextHash(orderId) + TextHash(driver.Id))) % 1000 / 1000.0;
        var breakdown = Hash(unchecked(TextHash(orderId) + 77)) % 1000 / 1000.0 < Math.Clamp((truck.Wear - 50) / 100, 0, 0.5);
        var duration = Math.Round(deadline / (0.85 + driver.Skill * 0.35) * (breakdown ? 1.5 : 1));
        var clean = roll < 0.55 + driver.Skill * 0.4;
        Runs.Add(new HiredRun
        {
            Driver = driver.Id, Truck = truck.Id, Price = price, Duration = duration, Deadline = deadline, Left = duration,
            Damage = breakdown ? 20 : clean ? 0 : Math.Round(10 + (1 - driver.Skill) * 30),
        });
        truck.Wear = Math.Clamp(truck.Wear + km * WearPerKm, 0, 100);
    }
}

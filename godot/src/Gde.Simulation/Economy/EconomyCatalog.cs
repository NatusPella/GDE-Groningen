using System.Text.Json;

namespace Gde.Economy;

public sealed record ShopDef(string Id, string Name, string Label, string Tagline);
public sealed record VehicleDef(string Id, string Kind, string Shop, int Price, string Upgrades, string Name, string Desc, string? Unlock = null,
    bool Starter = false, int Replace = 0);
public sealed record UpgradeDef(string Class, string Id, int Price, Dictionary<string, double> Mult, string Name, string Desc);
public sealed record ItemDef(string Id, string Kind, string[] Shops, int Price, string Name, string Desc,
    bool Melee = false, int AmmoPrice = 0, int Ammo = 0, int Cap = 0, int Health = 0, int Armor = 0);

public sealed record GroupDef(string Id, string Name);
public sealed record TradeDef(string Id, string Group, string Name, string[] Titles, string? StartJob, string FirstJob);
public sealed record StatDef(string Id, string Trade, int Xp, int Count, int Premium, bool OnMedalOnly);
public sealed record CareerDef(int[] XpThresholds, double[] PayFactors, int UniqueXp, int MaxXp, int MaxUnique,
    int AllStartedBonus, string AllStartedName, int[] JobLevelRounds, string[] JobTitles,
    GroupDef[] Groups, TradeDef[] Trades, StatDef[] Stats, Dictionary<string, double> KmXp);

public sealed record JobDef(string Id, string Trade, string Name, string Role, string Help, bool PaysAboardOnly = false);

public sealed record FineRules(int ArrestPerStar, double ArrestShare, double HospitalShare, int HospitalMax, int PaintBase, int PaintPerStar);
public sealed record PawnRules(int PerDay, Dictionary<string, int> Resale);
public sealed record GarageRules(int DeliverMin, int DeliverMax, int DeliverNearMetres, int DeliverFarMetres, double ReplaceShare,
    int ReplaceMin, int HeliFerry, double SellMin, double SellMax, double ScrapShare, int FlatCar, int FlatTwoWheel, double MasterDiscount);
public sealed record JobRules(double PayMultiplier, double LevelBonus, double StreakBonus, int StreakMax, double StackMax,
    double GroupPerPlayer, double GroupMax, int InviteSeconds, int RoundXp, int FlawlessXp);
public sealed record HouseRules(Dictionary<string, int> Prices, double MaxDiscount);
public sealed record ParcelRules(Dictionary<string, int> PerHectare, int MinPrice, Dictionary<string, double> District,
    Dictionary<string, double> Soil, Dictionary<string, double> Access, int ScaleCap, double SellShare, double LeaseRate, int PassiveCapPerDay);
public sealed record Rules(int StartMoney, FineRules Fines, PawnRules Pawn, GarageRules Garage, JobRules Jobs, int FoodStashMax,
    HouseRules Houses, ParcelRules Parcels);

public sealed record FieldDef(string Id, string Kind, double Ha, double Soil);
public sealed record CropDef(string Id, string Name, string Field, int Seed, int GrowHours, int Kg, double PricePerKg);
public sealed record MachineDef(string Id, string Name, string[] Tasks, int Hire, int Buy);
public sealed record FarmDef(FieldDef StartField, double ReferenceHa, double RentExponent, int ManureCost, double ManureBonus,
    double RotationBonus, double ExhaustionMax, CropDef[] Crops, MachineDef[] Machines);

/// <summary>All prices and rules, read from data-src/economy and validated as a whole. Read-only while playing.</summary>
public sealed class EconomyCatalog
{
    private static readonly JsonSerializerOptions Options = new()
    {
        PropertyNameCaseInsensitive = true,
        RespectNullableAnnotations = true,
        RespectRequiredConstructorParameters = true,
        UnmappedMemberHandling = System.Text.Json.Serialization.JsonUnmappedMemberHandling.Disallow,
    };

    public required Rules Rules { get; init; }
    public required CareerDef Career { get; init; }
    public required FarmDef Farm { get; init; }
    public required IReadOnlyDictionary<string, ShopDef> Shops { get; init; }
    public required IReadOnlyDictionary<string, VehicleDef> Vehicles { get; init; }
    public required IReadOnlyDictionary<string, ItemDef> Items { get; init; }
    public required IReadOnlyList<UpgradeDef> Upgrades { get; init; }
    public required IReadOnlyDictionary<string, JobDef> Jobs { get; init; }
    public required IReadOnlyDictionary<string, TradeDef> Trades { get; init; }

    public static EconomyCatalog Load(string directory) => Parse(file => File.ReadAllText(Path.Combine(directory, file)));

    public static EconomyCatalog Parse(Func<string, string> read)
    {
        T Get<T>(string file)
        {
            // optional record parameters (bool, int with default) may be left out of the data
            try { return JsonSerializer.Deserialize<T>(read(file), Options) ?? throw new InvalidDataException($"{file}: empty"); }
            catch (JsonException e) { throw new InvalidDataException($"{file}: {e.Message}", e); }
        }

        var career = Get<CareerDef>("career.json");
        var catalog = new EconomyCatalog
        {
            Rules = Get<Rules>("rules.json"),
            Career = career,
            Farm = Get<FarmDef>("farm.json"),
            Shops = Index(Get<ShopDef[]>("shops.json"), s => s.Id, "shops.json"),
            Vehicles = Index(Get<VehicleDef[]>("vehicles.json"), v => v.Id, "vehicles.json"),
            Items = Index(Get<ItemDef[]>("items.json"), i => i.Id, "items.json"),
            Upgrades = Get<UpgradeDef[]>("upgrades.json"),
            Jobs = Index(Get<JobDef[]>("jobs.json"), j => j.Id, "jobs.json"),
            Trades = Index(career.Trades, t => t.Id, "career.json"),
        };
        catalog.Validate();
        return catalog;
    }

    private static Dictionary<string, T> Index<T>(T[] list, Func<T, string> id, string file)
    {
        var map = new Dictionary<string, T>(StringComparer.Ordinal);
        foreach (var item in list)
            if (!map.TryAdd(id(item), item)) throw new InvalidDataException($"{file}: duplicate id {id(item)}");
        return map;
    }

    private void Validate()
    {
        static void Need(bool ok, string what)
        {
            if (!ok) throw new InvalidDataException(what);
        }

        foreach (var v in Vehicles.Values)
        {
            // one every player starts with is sold nowhere and costs nothing
            Need(v.Starter || Shops.ContainsKey(v.Shop), $"vehicle {v.Id}: unknown shop {v.Shop}");
            Need(v.Starter ? v.Price == 0 && v.Unlock is null : v.Price > 0 ^ v.Unlock is not null, $"vehicle {v.Id}: needs either a price or an unlock");
            Need(Upgrades.Any(u => u.Class == v.Upgrades), $"vehicle {v.Id}: unknown upgrade class {v.Upgrades}");
        }
        foreach (var i in Items.Values)
        {
            Need(i.Price > 0, $"item {i.Id}: price");
            Need(i.Kind is "weapon" or "food" or "armor", $"item {i.Id}: unknown kind {i.Kind}");
            Need(i.Shops.Length > 0 && i.Shops.All(Shops.ContainsKey), $"item {i.Id}: unknown shop");
            Need(i.Kind != "weapon" || i.Melee || (i.Ammo > 0 && i.Cap >= i.Ammo && i.AmmoPrice > 0), $"weapon {i.Id}: ammunition");
        }
        foreach (var u in Upgrades) Need(u.Price > 0, $"upgrade {u.Id}: price");
        Need(Upgrades.DistinctBy(u => (u.Class, u.Id)).Count() == Upgrades.Count, "upgrades: duplicate id");
        Need(Career.XpThresholds.Length == Career.PayFactors.Length && Career.XpThresholds.SequenceEqual(Career.XpThresholds.Order()), "career: thresholds");
        foreach (var t in Career.Trades)
        {
            Need(Career.Groups.Any(g => g.Id == t.Group), $"trade {t.Id}: unknown group");
            Need(t.Titles.Length == Career.XpThresholds.Length, $"trade {t.Id}: one title per level");
        }
        foreach (var s in Career.Stats) Need(Trades.ContainsKey(s.Trade), $"stat {s.Id}: unknown trade");
        foreach (var j in Jobs.Values) Need(Trades.ContainsKey(j.Trade), $"job {j.Id}: unknown trade");
        foreach (var c in Farm.Crops) Need(c is { GrowHours: > 0, Kg: > 0, PricePerKg: > 0 }, $"crop {c.Id}");
        foreach (var task in Enum.GetValues<FarmTask>().Where(t => t != FarmTask.Harvest))
            Need(Farm.Machines.Any(m => m.Tasks.Contains(task.ToString().ToLowerInvariant())), $"farm: no machine for {task}");
        Need(Trades.ContainsKey("landbouw"), "career: trade landbouw");
    }

    /// <summary>Every text key the data refers to, to check against the text table.</summary>
    public IEnumerable<string> TextKeys()
    {
        foreach (var s in Shops.Values) { yield return s.Name; yield return s.Label; yield return s.Tagline; }
        foreach (var v in Vehicles.Values) { yield return v.Name; yield return v.Desc; }
        foreach (var i in Items.Values) { yield return i.Name; yield return i.Desc; }
        foreach (var u in Upgrades) { yield return u.Name; yield return u.Desc; }
        foreach (var j in Jobs.Values) { yield return j.Name; yield return j.Role; yield return j.Help; }
        foreach (var g in Career.Groups) yield return g.Name;
        foreach (var t in Career.Trades) { yield return t.Name; yield return t.FirstJob; foreach (var x in t.Titles) yield return x; }
        foreach (var x in Career.JobTitles) yield return x;
        yield return Career.AllStartedName;
        foreach (var c in Farm.Crops) yield return c.Name;
        foreach (var m in Farm.Machines) yield return m.Name;
    }
}

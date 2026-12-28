using System.Text.Json;

namespace Gde.Business;

public sealed record DailyRules(int PassiveCapPerDay, int OwnWagonCapPerDay);
public sealed record TierRule(int Min, string Name);
public sealed record ReputationRules(int Neutral, double StepMax, double ShopDiscountMax, double JobBonusMax, double JobMalusMax,
    double HeatMax, int DriftDaysMax, double Job, double Star, double Arrest, TierRule[] Tiers);
public sealed record LoanRules(string Lender, int Max, int Min, double RatePerDay);
public sealed record GeneralRules(DailyRules Daily, ReputationRules Reputation, LoanRules Loan);

public sealed record ShopType(string Id, double Factor, double PriceOptimum, double Terrace, string Name, string Product);
public sealed record OsmKinds(string[] Home, string[] Outbuilding, string[] Shop, string[] Office, string[] Hotel, string[] Cafe,
    string[] Restaurant, string[] Industry, string[] Monument);
public sealed record PremisesRules(int HomePerM2, int ShopPerM2, int IndustryPerM2, int OutbuildingPerM2, int OutbuildingMin, int OutbuildingMax,
    double MonumentFactor, double ShopRate, double IndustryRate, Dictionary<string, double> RentRates, double TaxRate, int TaxProgressionCap,
    double OpexRate, double MoveChance, int VacancyDays, double DecayShop, double DecayRent, double DecayIndustry, double RenovationRate,
    int RenovationMin, int OpenFrom, double SellShare, int ScaleCap, OsmKinds Osm, ShopType[] Types);

public sealed record StaffRules(int Max, int DefaultHours, int SkillPar, int SqmPerWorker, int WageBase, double WagePerSkill, int Candidates,
    int SkillMin, int SkillRange, string[] Names);

public sealed record ChainRules(string Name, int BaseCost, double CostGrowth, int MaxOutlets, double BaseIncomePerMinute, double Knee, double Cap,
    int MaxLevel, double LevelBoost, int UpgradeBase, double UpgradeGrowth, double NetworkBonus, int CapMinutes, double SellBack, double UseRadius, string[] Levels);

public sealed record WagonTier(string Id, int Capacity, int Slots, int Opex, int Price, string Name);
public sealed record WagonUpgrade(string Id, int Price, string Name, string Desc);
public sealed record MenuItem(string Id, double Price, double Cost, double Heart, Dictionary<string, double> Goods, string Name,
    string? Needs = null, string? Recipe = null);
public sealed record SpotDef(string Id, double Lat, double Lon, double Foot, double Weekday, double Weekend, string Profile, double Competition,
    string Name, string? Event = null, string Cluster = "stad");
public sealed record WagonRules(int Price, double ItemsPerCustomer, double SauceTicket, double BothRecipes, int StockMax, int RestockFee,
    int FleetPrice, double FleetStep, int MaxFleet, double FleetRefund, int MoveFee, double ShareCut, double Unattended, double Logistics,
    int WageBase, double WagePerSkill, int FarmStockMax, double FarmCreditPerKg, int BaseDemand, int PermitBase, int PermitDays,
    double PermitRenew, double PermitScaleStep, int MatchPeriod, double Decay, string[] Menu, Dictionary<string, string> Recipes,
    WagonTier[] Tiers, WagonUpgrade[] Upgrades, MenuItem[] Items, Dictionary<string, double[]> Profiles, SpotDef[] Spots);

public sealed record SpeciesDef(string Id, double PerHectare, int FixedCount, double FeedKg, bool Grazes, double PerDay, double ProductPrice,
    int AnimalPrice, string Name);
public sealed record HerdRules(SpeciesDef[] Species, double PastureKgPerHaDay, double GrazeFeedPrice, double GrainFeedPrice, double SickFactor,
    int SickDays, double SickChance, double UnmilkedFactor, double SellFactor, int VetBase, int VetPerAnimal, int VetMin, double MinHectare, string Milker);

/// <summary>All numbers of the businesses, read from data-src/business. Read-only while playing.</summary>
public sealed class BusinessCatalog
{
    private static readonly JsonSerializerOptions Options = new()
    {
        PropertyNameCaseInsensitive = true,
        RespectNullableAnnotations = true,
        RespectRequiredConstructorParameters = true,
        UnmappedMemberHandling = System.Text.Json.Serialization.JsonUnmappedMemberHandling.Disallow,
    };

    public required GeneralRules Rules { get; init; }
    public required PremisesRules Premises { get; init; }
    public required StaffRules Staff { get; init; }
    public required ChainRules Chain { get; init; }
    public required WagonRules Wagon { get; init; }
    public required HerdRules Herds { get; init; }
    public required CateringRules Catering { get; init; }

    public static BusinessCatalog Load(string directory)
    {
        T Get<T>(string file)
        {
            try
            {
                return JsonSerializer.Deserialize<T>(File.ReadAllText(Path.Combine(directory, file)), Options)
                    ?? throw new InvalidDataException($"{file}: empty");
            }
            catch (JsonException e) { throw new InvalidDataException($"{file}: {e.Message}", e); }
        }

        var catalog = new BusinessCatalog
        {
            Rules = Get<GeneralRules>("rules.json"),
            Premises = Get<PremisesRules>("premises.json"),
            Staff = Get<StaffRules>("staff.json"),
            Chain = Get<ChainRules>("chain.json"),
            Wagon = Get<WagonRules>("wagon.json"),
            Herds = Get<HerdRules>("herds.json"),
            Catering = Get<CateringRules>("catering.json"),
        };
        catalog.Validate();
        return catalog;
    }

    private void Validate()
    {
        static void Need(bool ok, string what)
        {
            if (!ok) throw new InvalidDataException(what);
        }

        Need(Chain.Levels.Length == Chain.MaxLevel + 1, "chain: one name per level");
        Need(Premises.Types.Any(t => t.Id == "winkel"), "premises: generic shop type");
        foreach (var p in Wagon.Profiles.Values) Need(p.Length == 24, "wagon: profile of 24 hours");
        foreach (var s in Wagon.Spots) Need(Wagon.Profiles.ContainsKey(s.Profile) && s.Foot > 0, $"spot {s.Id}");
        foreach (var i in Wagon.Menu) Need(Wagon.Items.Any(x => x.Id == i), $"menu: unknown item {i}");
        foreach (var r in Wagon.Recipes.Values) Need(Wagon.Items.Any(x => x.Id == r), $"recipe: unknown item {r}");
        Need(Staff.Names.Length > 0, "staff: names");
    }

    /// <summary>Every text key the data refers to.</summary>
    public IEnumerable<string> TextKeys()
    {
        foreach (var t in Rules.Reputation.Tiers) yield return t.Name;
        yield return Rules.Loan.Lender;
        foreach (var t in Premises.Types) { yield return t.Name; yield return t.Product; }
        yield return Chain.Name;
        foreach (var l in Chain.Levels) yield return l;
        foreach (var t in Wagon.Tiers) yield return t.Name;
        foreach (var u in Wagon.Upgrades) { yield return u.Name; yield return u.Desc; }
        foreach (var i in Wagon.Items) yield return i.Name;
        foreach (var s in Wagon.Spots) yield return s.Name;
        foreach (var s in Herds.Species) yield return s.Name;
    }
}

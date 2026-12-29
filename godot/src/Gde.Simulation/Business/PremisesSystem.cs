using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Economy;

namespace Gde.Business;

/// <summary>A building from the world data. Shop is the kind of shop spot inside, when there is one.</summary>
public sealed record BuildingDef(long Id, string OsmType, double M2, double Height, string Town, int TownHouses, string? Shop = null, bool Landmark = false,
    double X = double.NaN, double Y = double.NaN);

public enum PremisesClass { Shop, Rent, Industry }

public sealed record StaffMember(string Id, string Name, int Skill);

/// <summary>An owned building. Type is a shop type id, or woning, bijgebouw, industrie or beheer.</summary>
public sealed class Premises
{
    public long Id { get; internal init; }
    public PremisesClass Class { get; internal init; }
    public string Type { get; internal init; } = "";
    public double M2 { get; internal init; }
    public string Town { get; internal init; } = "";
    public int TownHouses { get; internal init; }
    public long Paid { get; internal init; }
    public long Base { get; internal init; }
    public double Condition { get; internal set; } = 100;
    public double Price { get; internal set; } = 1;
    public double Stock { get; internal set; } = 1;
    public int Hours { get; internal set; } = 10;
    public int VacantUntil { get; internal set; }
    internal readonly List<StaffMember> Employees = [];
    public IReadOnlyList<StaffMember> Staff => Employees;
}

/// <summary>What one building did on one day.</summary>
public sealed record PremisesDay(long Building, long Revenue, long Wages, long Tax, long Costs, long Waste, TextKey Reason)
{
    public long Net => Revenue - Wages - Tax - Costs - Waste;
}

/// <summary>
/// Buildings per player: shops with staff and three knobs, houses and sheds for rent, industrial space.
/// A building owned by a connected player is not for sale to the others.
/// </summary>
public sealed class PremisesSystem(BusinessCatalog catalog, IWallet wallet) : ISystem
{
    private sealed class Portfolio
    {
        public readonly List<Premises> Owned = [];
        public readonly List<PremisesDay> LastDay = [];
        /// <summary>Owned in an old game but not yet seen in this world: they wait for their tile.</summary>
        public readonly Dictionary<long, (long Paid, double Condition)> Waiting = [];
        public int Day = 1;
    }

    private readonly Dictionary<PlayerId, Portfolio> _portfolios = [];
    private readonly Dictionary<long, BuildingDef> _buildings = [];
    private readonly PremisesRules _rules = catalog.Premises;
    private readonly StaffRules _staff = catalog.Staff;

    public string Key => "business.premises";

    /// <summary>Buildings of the world that are known without their tile (the property index).</summary>
    public Func<long, BuildingDef?>? Source { get; set; }

    /// <summary>Why this player cannot buy a building that the kind alone allows: a mission spot, a police station, the own home.</summary>
    public Func<PlayerId, BuildingDef, TextKey?>? Forbidden { get; set; }

    /// <summary>What the outside world does to a shop's takings: a festival, a strike, how happy its customers are.</summary>
    public Func<PlayerId, Premises, double>? RevenueScale { get; set; }
    /// <summary>The level of a player on what a building costs.</summary>
    public Func<PlayerId, double>? PriceScale { get; set; }

    /// <summary>What the customers of a shop see, each from 0 (bad) to 1: the queue, the shelves, the price and the upkeep.</summary>
    public (double Queue, double Shelves, double Price, double Upkeep) Mood(Premises p) =>
        (StaffFactor(p), 0.3 + 0.7 * Math.Clamp(p.Stock, 0, 1) - 0.3 * Math.Max(0, p.Stock - 1.1),
            Math.Clamp(1 - 1.6 * Math.Pow(p.Price - TypeOf(p.Type).PriceOptimum, 2), 0.2, 1), 0.6 + 0.4 * Math.Clamp(p.Condition, 0, 100) / 100);

    private BuildingDef? Building(long id)
    {
        _buildings.TryGetValue(id, out var tile);
        if (Source?.Invoke(id) is not { } indexed) return tile;
        return tile is null ? indexed : indexed with { Shop = tile.Shop };
    }

    /// <summary>The reason the building is not for sale to this player, or null.</summary>
    public TextKey? Excluded(PlayerId player, long building) => Building(building) is { } b
        ? NotForSale.ByType(b.OsmType, b.Landmark) ?? Forbidden?.Invoke(player, b)
        : null;

    public void AddBuilding(BuildingDef building)
    {
        _buildings[building.Id] = building;
        foreach (var (player, portfolio) in _portfolios)
            if (portfolio.Waiting.Count > 0 && portfolio.Waiting.Remove(building.Id, out var w)) Own(player, building, w.Paid, w.Condition);
    }

    /// <summary>A building of an old game. Its price and size follow from the world, so it may have to wait for it.</summary>
    public void Import(PlayerId player, long building, long paid, double condition)
    {
        if (Find(player, building) is not null) return;
        // what was bought in the old game stays owned, also when it is no longer for sale
        if (Building(building) is { } known) Own(player, known, paid, condition);
        else Get(player).Waiting[building] = (paid, condition);
    }

    private void Own(PlayerId player, BuildingDef b, long paid, double condition)
    {
        if (Find(player, b.Id) is not null) return;
        var p = New(b, paid > 0 ? Math.Min(paid, EconomyMath.MaxMoney) : BasePrice(b));
        p.Condition = Math.Clamp(condition, 0, 100);
        Get(player).Owned.Add(p);
    }

    private Premises New(BuildingDef b, long paid)
    {
        var (cls, type) = Classify(b);
        var p = new Premises
        {
            Id = b.Id, Class = cls, Type = type, M2 = type == "woning" ? LivingArea(b) : b.M2,
            Town = b.Town, TownHouses = b.TownHouses, Paid = paid, Base = BasePrice(b), Hours = _staff.DefaultHours,
        };
        // the clerk who already stood behind the counter stays
        if (cls == PremisesClass.Shop) p.Employees.Add(Person($"k{b.Id}", b.Id, 0));
        return p;
    }

    private Portfolio Get(PlayerId player)
    {
        if (!_portfolios.TryGetValue(player, out var p)) _portfolios[player] = p = new Portfolio();
        return p;
    }

    public IReadOnlyList<Premises> Owned(PlayerId player) => _portfolios.TryGetValue(player, out var p) ? p.Owned : [];
    public IReadOnlyList<PremisesDay> LastDay(PlayerId player) => _portfolios.TryGetValue(player, out var p) ? p.LastDay : [];

    public Premises? Find(PlayerId player, long building)
    {
        foreach (var x in Owned(player))
            if (x.Id == building) return x;
        return null;
    }

    public (PremisesClass Class, string Type) Classify(BuildingDef b)
    {
        var osm = _rules.Osm;
        var t = b.OsmType;
        if (b.Shop is { } shop && _rules.Types.Any(x => x.Id == shop)) return (PremisesClass.Shop, shop);
        if (b.Landmark || osm.Monument.Contains(t)) return (PremisesClass.Rent, "beheer");
        if (osm.Shop.Contains(t)) return (PremisesClass.Shop, "winkel");
        if (osm.Office.Contains(t)) return (PremisesClass.Shop, "kantoor");
        if (osm.Hotel.Contains(t)) return (PremisesClass.Shop, "hotel");
        if (osm.Cafe.Contains(t)) return (PremisesClass.Shop, "cafe");
        if (osm.Restaurant.Contains(t)) return (PremisesClass.Shop, "restaurant");
        if (osm.Industry.Contains(t)) return (PremisesClass.Industry, "industrie");
        return (PremisesClass.Rent, osm.Outbuilding.Contains(t) ? "bijgebouw" : "woning");
    }

    private static int Floors(BuildingDef b) => Math.Clamp((int)EconomyMath.Round(b.Height / 3), 1, 8);
    private static double LivingArea(BuildingDef b) => Math.Max(1, EconomyMath.Round(b.M2 * Floors(b)));
    private static long Round50(double x) => EconomyMath.Round(x / 50) * 50;
    private ShopType TypeOf(string id) => _rules.Types.FirstOrDefault(t => t.Id == id) ?? _rules.Types.First(t => t.Id == "winkel");

    private long BasePrice(BuildingDef b)
    {
        if (!(b.M2 > 0)) return 0;
        var (cls, type) = Classify(b);
        var townFactor = 0.9 + 0.4 * Math.Clamp((b.TownHouses - 1000) / 4000.0, 0, 1);
        return type switch
        {
            "woning" => Round50(LivingArea(b) * _rules.HomePerM2 * townFactor),
            "bijgebouw" => Round50(Math.Clamp(b.M2 * _rules.OutbuildingPerM2, _rules.OutbuildingMin, _rules.OutbuildingMax)),
            "beheer" => Round50(LivingArea(b) * _rules.HomePerM2 * _rules.MonumentFactor),
            _ when cls == PremisesClass.Industry => Round50(b.M2 * _rules.IndustryPerM2),
            _ => Round50(b.M2 * _rules.ShopPerM2 * TypeOf(type).Factor),
        };
    }

    /// <summary>Price for this player now: the more you own, the dearer the next. 0 when unknown or not for sale.</summary>
    public long PriceFor(PlayerId player, long building) => Building(building) is { } b && Excluded(player, building) is null
        ? Round50(BasePrice(b) * (1 + Math.Min(Owned(player).Count, _rules.ScaleCap) / 100.0) * Math.Clamp(PriceScale?.Invoke(player) ?? 1, 0.75, 1.25))
        : 0;

    public long SellValue(Premises p) => EconomyMath.Round5(p.Paid * _rules.SellShare);

    public long RenovationCost(Premises p) => p.Condition >= 100 ? 0
        : Math.Max(_rules.RenovationMin, EconomyMath.Round5(p.Paid * _rules.RenovationRate * (100 - p.Condition) / 100));

    public int Wage(int skill, int hours) =>
        (int)EconomyMath.Round5((_staff.WageBase + _staff.WagePerSkill * skill) * hours / _staff.DefaultHours);

    private StaffMember Person(string id, long seed, int index) => new(id,
        _staff.Names[(int)(BusinessMath.Unit("name", seed, index) * _staff.Names.Length)],
        (int)EconomyMath.Round(_staff.SkillMin + BusinessMath.Unit("skill", seed, index) * _staff.SkillRange));

    /// <summary>People this player got to know who would work for them, by id and the text key of their name.</summary>
    public Func<PlayerId, IEnumerable<(string Id, string Name)>>? Acquainted { get; set; }

    /// <summary>The id of an applicant from <see cref="Acquainted"/> starts with this: the name is then a text key.</summary>
    public const string AcquaintedId = "side.";

    /// <summary>The applicants for a shop today.</summary>
    public IReadOnlyList<StaffMember> Candidates(PlayerId player, long building)
    {
        var day = _portfolios.TryGetValue(player, out var p) ? p.Day : 1;
        var all = Enumerable.Range(0, _staff.Candidates).Select(i => Person($"s{building}d{day}-{i}", building * 100003 + day, i)).ToList();
        // one acquaintance a day, taking turns, among those who work nowhere yet
        var known = (Acquainted?.Invoke(player) ?? []).Where(k => p?.Owned.Any(o => o.Staff.Any(s => s.Id == AcquaintedId + k.Id)) != true).ToList();
        if (known.Count == 0) return all;
        var (id, name) = known[(int)((building + day) % known.Count)];
        all.Add(Person(AcquaintedId + id, building * 100003 + day, _staff.Candidates) with { Name = name });
        return all;
    }

    private bool OwnedByOther(PlayerId player, long building, SimContext context)
    {
        foreach (var other in context.Players)
            if (other.Connected && other.Id != player && Find(other.Id, building) is not null) return true;
        return false;
    }

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case BuyBuildingCommand c: Buy(c, context); break;
            case SellBuildingCommand c:
                if (Require(c.Player, c.Building, context) is { } sold)
                {
                    wallet.Earn(c.Player, SellValue(sold), Texts.Premises, context);
                    Get(c.Player).Owned.Remove(sold);
                    context.Publish(new PropertyTraded(c.Player, c.Building.ToString(), SellValue(sold), true));
                }
                break;
            case RenovateBuildingCommand c:
                if (Require(c.Player, c.Building, context) is not { } old) break;
                var cost = RenovationCost(old);
                if (cost == 0) Refuse(c.Player, Texts.InOrder, context);
                else if (!wallet.TrySpend(c.Player, cost, Texts.Premises, context)) Refuse(c.Player, Economy.Texts.NoMoney, context);
                else old.Condition = 100;
                break;
            case SetShopKnobCommand c:
                if (RequireShop(c.Player, c.Building, context) is not { } shop || !double.IsFinite(c.Value)) break;
                if (c.Knob == ShopKnob.Price) shop.Price = Math.Round(Math.Clamp(c.Value, 0.6, 1.6), 2);
                else if (c.Knob == ShopKnob.Stock) shop.Stock = Math.Round(Math.Clamp(c.Value, 0, 1.5), 2);
                else shop.Hours = (int)Math.Clamp(Math.Round(c.Value), 0, 16);
                break;
            case HireStaffCommand c: Hire(c, context); break;
            case FireStaffCommand c: Fire(c, context); break;
        }
    }

    // Hire and Fire are apart from Handle: their lambdas would otherwise allocate for every command of the game
    private void Hire(HireStaffCommand c, SimContext context)
    {
        if (RequireShop(c.Player, c.Building, context) is not { } hiring) return;
        var candidate = Candidates(c.Player, c.Building).FirstOrDefault(x => x.Id == c.Candidate);
        if (candidate is null) Refuse(c.Player, Economy.Texts.Unknown, context);
        else if (hiring.Employees.Any(x => x.Id == candidate.Id)) Refuse(c.Player, Texts.Staffed, context);
        else if (hiring.Employees.Count >= _staff.Max) Refuse(c.Player, Economy.Texts.Full, context);
        else hiring.Employees.Add(candidate);
    }

    private void Fire(FireStaffCommand c, SimContext context)
    {
        if (RequireShop(c.Player, c.Building, context) is { } firing && firing.Employees.RemoveAll(x => x.Id == c.Staff) == 0)
            Refuse(c.Player, Texts.NotStaff, context);
    }

    private static void Refuse(PlayerId player, TextKey why, SimContext context) => context.Publish(new Refused(player, why));

    private Premises? Require(PlayerId player, long building, SimContext context)
    {
        var p = Find(player, building);
        if (p is null) Refuse(player, Economy.Texts.NotOwned, context);
        return p;
    }

    private Premises? RequireShop(PlayerId player, long building, SimContext context)
    {
        var p = Require(player, building, context);
        if (p is null || p.Class == PremisesClass.Shop) return p;
        Refuse(player, Texts.NotShop, context);
        return null;
    }

    /// <summary>The story gate.</summary>
    public Func<PlayerId, TextKey?>? Locked { get; set; }

    private void Buy(BuyBuildingCommand c, SimContext context)
    {
        var price = PriceFor(c.Player, c.Building);
        if (Locked?.Invoke(c.Player) is { } later) Refuse(c.Player, later, context);
        else if (Excluded(c.Player, c.Building) is { } why) Refuse(c.Player, why, context);
        else if (price <= 0) Refuse(c.Player, Economy.Texts.Unknown, context);
        else if (Find(c.Player, c.Building) is not null) Refuse(c.Player, Economy.Texts.Owned, context);
        else if (OwnedByOther(c.Player, c.Building, context)) Refuse(c.Player, Economy.Texts.Claimed, context);
        else if (!wallet.TrySpend(c.Player, price, Texts.Premises, context)) Refuse(c.Player, Economy.Texts.NoMoney, context);
        else
        {
            Get(c.Player).Owned.Add(New(Building(c.Building)!, price));
            context.Publish(new PropertyTraded(c.Player, c.Building.ToString(), price, false));
        }
    }

    /// <summary>Settles one day for all buildings of a player and returns the net takings.</summary>
    internal long SettleDay(PlayerId player, SimContext context)
    {
        if (!_portfolios.TryGetValue(player, out var portfolio)) return 0;
        portfolio.LastDay.Clear();
        var day = portfolio.Day++;
        long net = 0;
        for (var i = 0; i < portfolio.Owned.Count; i++)
        {
            var p = portfolio.Owned[i];
            var same = 0;
            for (var j = 0; j < i; j++)
                if (portfolio.Owned[j].Town == p.Town && portfolio.Owned[j].Type == p.Type) same++;
            var report = Step(p, day, portfolio.Owned.Count, same);
            if (p.Class == PremisesClass.Shop && RevenueScale is { } scale)
                report = report with { Revenue = EconomyMath.Round(report.Revenue * scale(player, p)) };
            portfolio.LastDay.Add(report);
            net += report.Net;
        }
        return net;
    }

    private long Tax(double basis, int owned) => EconomyMath.Round(basis * _rules.TaxRate *
        (1 + Math.Min(owned, _rules.TaxProgressionCap) / (double)_rules.TaxProgressionCap));

    private PremisesDay Step(Premises p, int day, int owned, int sameType)
    {
        var maintenance = 0.6 + 0.4 * Math.Clamp(p.Condition, 0, 100) / 100;
        var tax = Tax(p.Base, owned);
        var condition = p.Condition;
        var decay = p.Class == PremisesClass.Shop ? _rules.DecayShop : p.Class == PremisesClass.Rent ? _rules.DecayRent : _rules.DecayIndustry;
        p.Condition = Math.Max(0, Math.Round(condition - decay, 2));

        if (p.Class == PremisesClass.Rent)
        {
            var moved = false;
            if (p.Type == "woning")
            {
                if (p.VacantUntil <= day && BusinessMath.Unit("moves", p.Id, day) < _rules.MoveChance)
                {
                    p.VacantUntil = day + _rules.VacancyDays;
                    moved = true;
                }
                if (p.VacantUntil > day) return new PremisesDay(p.Id, 0, 0, tax, 0, 0, moved ? Texts.Moved : Texts.Vacant);
            }
            var rent = EconomyMath.Round(p.Base * _rules.RentRates.GetValueOrDefault(p.Type) * maintenance);
            return new PremisesDay(p.Id, rent, 0, tax, 0, 0, maintenance < 0.8 ? Texts.Neglected : Texts.Rented);
        }

        var costs = EconomyMath.Round(p.Base * _rules.OpexRate);
        if (p.Class == PremisesClass.Industry)
            return new PremisesDay(p.Id, EconomyMath.Round(p.Base * _rules.IndustryRate * maintenance), 0, tax, costs, 0,
                maintenance < 0.8 ? Texts.Neglected : Texts.Industry);
        if (p.Hours <= 0) return new PremisesDay(p.Id, 0, 0, tax, 0, 0, Texts.Closed);

        var type = TypeOf(p.Type);
        var demand = 0.9 + 0.2 * BusinessMath.Unit("demand", p.Id, day);
        var stockShare = p.Stock / demand;
        var customers = Math.Clamp(0.5 + 0.15 * Math.Log2(Math.Max(50, p.TownHouses) / 50.0), 0.5, 1.4);
        var price = Math.Clamp(1 - 1.6 * Math.Pow(p.Price - type.PriceOptimum, 2), 0.2, 1);
        var stock = stockShare < 1 ? 0.3 + 0.7 * Math.Max(0, stockShare) : Math.Max(0.7, 1 - 0.3 * (stockShare - 1));
        var staff = StaffFactor(p);
        var saturation = 1.0 / (1 + sameType);
        var hours = Math.Clamp(0.55 + 0.045 * p.Hours, 0, 1.15);
        var luck = 0.95 + 0.1 * BusinessMath.Unit("day", p.Id, day);
        var baseRevenue = EconomyMath.Round(p.M2 * _rules.ShopPerM2 * type.Factor * _rules.ShopRate);
        var revenue = EconomyMath.Round(baseRevenue * customers * price * stock * staff * saturation * hours * maintenance * luck * type.Terrace);
        var wages = 0L;
        foreach (var s in p.Employees) wages += Wage(s.Skill, p.Hours);
        var waste = stockShare > 1 ? EconomyMath.Round(baseRevenue * 0.25 * (stockShare - 1)) : 0;

        // the weakest factor below 0.9 is the reason; stock and staff first, the player can fix those at once
        var worst = 0.9;
        var reason = waste > 0 ? Texts.Waste : price >= 0.95 && stock >= 0.95 ? Texts.Good : Texts.Normal;
        void Weak(double value, TextKey why)
        {
            if (value < worst) (worst, reason) = (value, why);
        }
        Weak(stock, Texts.SoldOut);
        Weak(staff, Texts.ShortStaffed);
        Weak(price, p.Price > type.PriceOptimum ? Texts.Expensive : Texts.Cheap);
        Weak(saturation, Texts.Saturated);
        Weak(maintenance, Texts.Neglected);
        Weak(hours, Texts.ShortHours);
        return new PremisesDay(p.Id, revenue, wages, tax, costs, waste, reason);
    }

    public double StaffFactor(Premises p)
    {
        var capacity = 0.0;
        foreach (var s in p.Employees) capacity += s.Skill / (double)_staff.SkillPar;
        var r = capacity / Math.Clamp((int)Math.Ceiling(p.M2 / _staff.SqmPerWorker), 1, 6);
        return 0.25 + 0.75 * Math.Min(r, 1) + (r > 1 ? 0.1 * (Math.Min(r, 1.5) - 1) : 0);
    }

    public void Tick(SimContext context) { }

    public JsonNode Save() => SaveJson.Players(_portfolios, portfolio => new JsonObject
    {
        ["day"] = portfolio.Day,
        ["owned"] = new JsonArray(portfolio.Owned.Select(p => (JsonNode)new JsonObject
        {
            ["id"] = p.Id, ["class"] = (int)p.Class, ["type"] = p.Type, ["m2"] = p.M2, ["town"] = p.Town, ["houses"] = p.TownHouses,
            ["paid"] = p.Paid, ["base"] = p.Base, ["condition"] = p.Condition, ["price"] = p.Price, ["stock"] = p.Stock,
            ["hours"] = p.Hours, ["vacant"] = p.VacantUntil,
            ["staff"] = new JsonArray(p.Employees.Select(s => (JsonNode)new JsonObject { ["id"] = s.Id, ["name"] = s.Name, ["skill"] = s.Skill }).ToArray()),
        }).ToArray()),
    });

    public void Load(JsonNode data) => SaveJson.Players(SaveJson.Reparse(data), _portfolios, o =>
    {
        var portfolio = new Portfolio { Day = Math.Max(1, SaveJson.Int(o["day"], 1)) };
        foreach (var n in (o["owned"] as JsonArray ?? []).OfType<JsonObject>())
        {
            var p = new Premises
            {
                Id = SaveJson.Long(n["id"]), Class = (PremisesClass)Math.Clamp(SaveJson.Int(n["class"]), 0, 2),
                Type = SaveJson.String(n["type"]) ?? "woning", M2 = Math.Max(0, SaveJson.Double(n["m2"])),
                Town = SaveJson.String(n["town"]) ?? "", TownHouses = SaveJson.Int(n["houses"]),
                Paid = Math.Clamp(SaveJson.Long(n["paid"]), 0, EconomyMath.MaxMoney), Base = Math.Clamp(SaveJson.Long(n["base"]), 0, EconomyMath.MaxMoney),
                Condition = Math.Clamp(SaveJson.Double(n["condition"], 100), 0, 100), Price = Math.Clamp(SaveJson.Double(n["price"], 1), 0.6, 1.6),
                Stock = Math.Clamp(SaveJson.Double(n["stock"], 1), 0, 1.5), Hours = Math.Clamp(SaveJson.Int(n["hours"], 10), 0, 16),
                VacantUntil = SaveJson.Int(n["vacant"]),
            };
            foreach (var s in (n["staff"] as JsonArray ?? []).OfType<JsonObject>().Take(_staff.Max))
                p.Employees.Add(new StaffMember(SaveJson.String(s["id"]) ?? "", SaveJson.String(s["name"]) ?? "", Math.Clamp(SaveJson.Int(s["skill"]), 0, 100)));
            portfolio.Owned.Add(p);
        }
        return portfolio;
    });
}

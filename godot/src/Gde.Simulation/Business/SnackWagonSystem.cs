using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Economy;

namespace Gde.Business;

/// <summary>One wagon. Id 0 is the own wagon; fleet wagons have an employee.</summary>
public sealed class Wagon
{
    public int Id { get; internal init; }
    public string? Spot { get; internal set; }
    public int Tier { get; internal set; }
    public bool OnShare { get; internal set; }
    public StaffMember? Employee { get; internal set; }
    /// <summary>Percent on top of the wage, promised to keep a seller Jelle wanted.</summary>
    public int WageUp { get; internal set; }
    public long Paid { get; internal init; }
}

public sealed class Permit
{
    public int Until { get; internal set; }
    public long Paid { get; internal init; }
}

public sealed record WagonDay(int Wagon, string Spot, int Demand, int Sold, long Revenue, long Goods, long Opex, long Wage)
{
    public long Net => Revenue - Goods - Opex - Wage;
}

/// <summary>The snack wagon of one player.</summary>
public sealed partial class SnackBusiness
{
    public Wagon? Own { get; internal set; }
    public int Day { get; internal set; } = 1;
    public int From { get; internal set; } = 11;
    public int Hours { get; internal set; } = 10;
    public double PriceLevel { get; internal set; } = 1;
    public int StockDays { get; internal set; }
    /// <summary>The extra share of takings of the coming day from the baking round, at most 0.12.</summary>
    public double Bake { get; internal set; }
    public double Condition { get; internal set; } = 100;
    internal readonly List<string> Menu = [];
    internal readonly List<Wagon> Fleet = [];
    internal readonly HashSet<string> Upgrades = new(StringComparer.Ordinal);
    internal readonly HashSet<string> Recipes = new(StringComparer.Ordinal);
    internal readonly Dictionary<string, Permit> Permits = new(StringComparer.Ordinal);
    internal readonly Dictionary<string, double> FarmStock = new(StringComparer.Ordinal);
    internal readonly HashSet<string> Deliveries = new(StringComparer.Ordinal);
    internal readonly List<WagonDay> LastDay = [];
    internal readonly List<CateringOrder> Orders = [];
    internal readonly HashSet<string> DoneOrders = new(StringComparer.Ordinal);
    public IReadOnlyList<CateringOrder> Parties => Orders;
    public long Sold { get; internal set; }
    /// <summary>1..6, only rises.</summary>
    public int Rank { get; internal set; } = 1;
    internal readonly HashSet<string> TakenOver = new(StringComparer.Ordinal);
    /// <summary>Pitches taken over from the rival; rank 6 asks for one.</summary>
    public int Takeovers => TakenOver.Count;
    public IReadOnlyList<string> Offered => Menu;
    public IReadOnlyList<Wagon> FleetWagons => Fleet;
    public IReadOnlySet<string> Bought => Upgrades;
    public IReadOnlyDictionary<string, Permit> Spots => Permits;
    public IReadOnlyDictionary<string, double> Goods => FarmStock;
    public IReadOnlyList<WagonDay> Yesterday => LastDay;
}

/// <summary>
/// Pitches, menu, stock and staffed wagons per player. A spot held by a connected player is not for sale to the
/// others. The name of the wagon is the player's reputation.
/// </summary>
public sealed partial class SnackWagonSystem(BusinessCatalog catalog, IWallet wallet, ReputationSystem reputation) : ISystem
{
    private readonly Dictionary<PlayerId, SnackBusiness> _all = [];
    private readonly WagonRules _rules = catalog.Wagon;
    private readonly Dictionary<string, SpotDef> _spots = catalog.Wagon.Spots.ToDictionary(s => s.Id, StringComparer.Ordinal);
    private readonly Dictionary<string, MenuItem> _items = catalog.Wagon.Items.ToDictionary(i => i.Id, StringComparer.Ordinal);
    private bool _fair;

    public string Key => "business.wagon";

    public SnackBusiness? Of(PlayerId player) => _all.GetValueOrDefault(player);

    /// <summary>How many kilos of the own harvest the own wagon can still take; 0 without a wagon or for goods it does not cook.</summary>
    public int FarmRoom(PlayerId player, string good) =>
        Of(player) is { Own: not null } b && Sells(good) ? (int)Math.Max(0, _rules.FarmStockMax - b.FarmStock.GetValueOrDefault(good)) : 0;

    private SnackBusiness Get(PlayerId player)
    {
        if (!_all.TryGetValue(player, out var b))
        {
            _all[player] = b = new SnackBusiness();
            b.Menu.AddRange(_rules.Menu);
        }
        return b;
    }

    private static bool Held(SnackBusiness b, string spot) => b.Permits.TryGetValue(spot, out var p) && p.Until >= b.Day;
    private int HeldCount(SnackBusiness b) => b.Permits.Count(p => p.Value.Until >= b.Day);

    private long PermitCost(string spot, int held) => !_spots.TryGetValue(spot, out var s) ? 0 : EconomyMath.Round(
        _rules.PermitBase * Math.Pow(s.Foot, 1.6) * (1 + Math.Min(Math.Clamp(held, 0, 40) * _rules.PermitScaleStep, 2)) / 50) * 50;

    public long PermitPrice(PlayerId player, string spot) => PermitCost(spot, Of(player) is { } b ? HeldCount(b) : 0);

    public long FleetPrice(PlayerId player) =>
        EconomyMath.Round(_rules.FleetPrice * (1 + _rules.FleetStep * (Of(player)?.Fleet.Count ?? 0)) / 50) * 50;

    public bool Unlocked(PlayerId player, string item) => _items.TryGetValue(item, out var i) &&
        (i.Needs is null || Of(player)?.Upgrades.Contains(i.Needs) == true) &&
        (i.Recipe is null || Of(player)?.Recipes.Contains(i.Recipe) == true);

    private static Wagon? WagonOf(SnackBusiness b, int id) => id == 0 ? b.Own : b.Fleet.FirstOrDefault(w => w.Id == id);

    private static bool Occupied(SnackBusiness b, string spot, int except) =>
        (except != 0 && b.Own?.Spot == spot) || b.Fleet.Any(w => w.Spot == spot && w.Id != except);

    /// <summary>The story gate.</summary>
    public Func<PlayerId, TextKey?>? Locked { get; set; }

    private static void Refuse(PlayerId player, TextKey why, SimContext context) => context.Publish(new Refused(player, why));

    private bool Pay(PlayerId player, long amount, TextKey reason, SimContext context)
    {
        if (wallet.TrySpend(player, amount, reason, context)) return true;
        Refuse(player, Economy.Texts.NoMoney, context);
        return false;
    }

    public void Handle(ICommand command, SimContext context)
    {
        var player = command.Player;
        switch (command)
        {
            case BakeRoundCommand c when Of(player) is { } baker: baker.Bake = Math.Max(baker.Bake, Math.Clamp(c.Score, 0, 100) * 0.0012); break;
            case HelpNeighbourhoodCommand c: HelpNeighbourhood(c, context); break;
            case AnswerRivalCommand c: Answer(player, c.Choice, context); break;
            case BuyWagonCommand:
                if (Locked?.Invoke(player) is { } later) Refuse(player, later, context);
                else if (Of(player)?.Own is not null) Refuse(player, Economy.Texts.Owned, context);
                else if (Pay(player, _rules.Price, Texts.Wagon, context)) Get(player).Own = new Wagon { Paid = _rules.Price };
                break;
            case BuyPermitCommand c: BuyPermit(player, c.Spot, context); break;
            case BidForSpotCommand c: BidForSpot(player, c.Spot, context); break;
            case PlaceWagonCommand c: Place(player, c, context); break;
            case SetWagonHoursCommand c:
                var hours = Get(player);
                (hours.From, hours.Hours) = (Math.Clamp(c.From, 0, 23), Math.Clamp(c.Hours, 4, 14));
                break;
            case SetWagonPriceCommand c when double.IsFinite(c.Level):
                Get(player).PriceLevel = Math.Round(Math.Clamp(c.Level, 0.7, 1.4) * 20) / 20;
                break;
            case ToggleMenuItemCommand c:
                var menu = Get(player);
                if (!_items.ContainsKey(c.Item)) Refuse(player, Economy.Texts.Unknown, context);
                else if (menu.Menu.Contains(c.Item))
                {
                    if (menu.Menu.Count > 1) menu.Menu.Remove(c.Item);
                    else Refuse(player, Texts.MenuEmpty, context);
                }
                else if (!Unlocked(player, c.Item)) Refuse(player, Texts.Locked, context);
                else if (menu.Menu.Count >= _rules.Tiers[menu.Own?.Tier ?? 0].Slots) Refuse(player, Texts.MenuSlots, context);
                else menu.Menu.Add(c.Item);
                break;
            case RestockWagonCommand:
                if (Of(player) is not { Own: not null } stocked) Refuse(player, Texts.NoWagon, context);
                else if (stocked.StockDays >= _rules.StockMax) Refuse(player, Texts.StockFull, context);
                else if (Pay(player, _rules.RestockFee, Texts.Wagon, context)) stocked.StockDays = _rules.StockMax;
                break;
            case BuyWagonUpgradeCommand c: Upgrade(player, c.Upgrade, context); break;
            case EnlargeWagonCommand c:
                if (Of(player) is not { } owner || WagonOf(owner, c.Wagon) is not { } big) Refuse(player, Texts.NoWagon, context);
                else if (big.Tier + 1 >= _rules.Tiers.Length) Refuse(player, Texts.MaxLevel, context);
                else if (Pay(player, _rules.Tiers[big.Tier + 1].Price, Texts.Wagon, context)) big.Tier++;
                break;
            case BuyFleetWagonCommand c: BuyFleet(player, c, context); break;
            case SellFleetWagonCommand c: SellFleet(player, c.Wagon, context); break;
            case SetFleetPayCommand c: SetFleetPay(player, c, context); break;
            case AcceptCateringCommand c: Accept(player, c.Offer, context); break;
            case DeliverCateringCommand c: Deliver(player, c.Order, context); break;
        }
        Ratchet(player, context);
    }

    // these are apart from Handle: their lambdas would otherwise allocate for every command of the game
    private void Upgrade(PlayerId player, string id, SimContext context)
    {
        var upgrade = _rules.Upgrades.FirstOrDefault(u => u.Id == id);
        if (upgrade is null) Refuse(player, Economy.Texts.Unknown, context);
        else if (Of(player)?.Upgrades.Contains(upgrade.Id) == true) Refuse(player, Economy.Texts.Owned, context);
        else if (Pay(player, upgrade.Price, Texts.Wagon, context)) Get(player).Upgrades.Add(upgrade.Id);
    }

    private void SellFleet(PlayerId player, int wagon, SimContext context)
    {
        if (Of(player) is not { } seller || seller.Fleet.FirstOrDefault(w => w.Id == wagon) is not { } sold) Refuse(player, Economy.Texts.NotOwned, context);
        else
        {
            seller.Fleet.Remove(sold);
            wallet.Earn(player, EconomyMath.Round5(sold.Paid * _rules.FleetRefund), Texts.Wagon, context);
        }
    }

    private void SetFleetPay(PlayerId player, SetFleetPayCommand c, SimContext context)
    {
        if (Of(player)?.Fleet.FirstOrDefault(w => w.Id == c.Wagon) is { } paid) paid.OnShare = c.OnShare;
        else Refuse(player, Economy.Texts.NotOwned, context);
    }

    private void BuyPermit(PlayerId player, string spot, SimContext context)
    {
        if (!_spots.ContainsKey(spot)) Refuse(player, Economy.Texts.Unknown, context);
        else if (Of(player) is { } own && Held(own, spot)) Refuse(player, Economy.Texts.Owned, context);
        else if (context.Players.Any(o => o.Connected && o.Id != player && Of(o.Id) is { } theirs && Held(theirs, spot)))
            Refuse(player, Economy.Texts.Claimed, context);
        else if (RivalHolds(player, spot)) Refuse(player, Texts.RivalSpot, context);
        else
        {
            var cost = PermitPrice(player, spot);
            if (!Pay(player, cost, Texts.Permit, context)) return;
            var b = Get(player);
            b.Permits[spot] = new Permit { Until = b.Day + _rules.PermitDays - 1, Paid = cost };
        }
    }

    private void Place(PlayerId player, PlaceWagonCommand c, SimContext context)
    {
        if (Of(player) is not { } b || WagonOf(b, c.Wagon) is not { } wagon) Refuse(player, Texts.NoWagon, context);
        else if (c.Spot is null) wagon.Spot = null;
        else if (!Held(b, c.Spot)) Refuse(player, Texts.NoPermit, context);
        else if (Occupied(b, c.Spot, c.Wagon)) Refuse(player, Economy.Texts.Claimed, context);
        // moving a staffed wagon costs money, driving your own does not
        else if (c.Wagon == 0 || wagon.Spot == c.Spot || Pay(player, _rules.MoveFee, Texts.Wagon, context)) wagon.Spot = c.Spot;
    }

    private void BuyFleet(PlayerId player, BuyFleetWagonCommand c, SimContext context)
    {
        if (Of(player) is not { } b || !Held(b, c.Spot)) Refuse(player, Texts.NoPermit, context);
        else if (Occupied(b, c.Spot, -1)) Refuse(player, Economy.Texts.Claimed, context);
        else if (b.Fleet.Count >= _rules.MaxFleet) Refuse(player, Economy.Texts.Full, context);
        else
        {
            var price = FleetPrice(player);
            if (!Pay(player, price, Texts.Wagon, context)) return;
            var id = 1;
            while (b.Fleet.Any(w => w.Id == id)) id++;
            var seed = BusinessMath.Text(c.Spot) + b.Day;
            var staff = catalog.Staff;
            b.Fleet.Add(new Wagon
            {
                Id = id, Spot = c.Spot, OnShare = c.OnShare, Paid = price,
                Employee = new StaffMember($"w{id}d{b.Day}", staff.Names[(int)(BusinessMath.Unit("name", seed, id) * staff.Names.Length)],
                    (int)EconomyMath.Round(staff.SkillMin + BusinessMath.Unit("skill", seed, id) * staff.SkillRange)),
            });
        }
    }

    private double OpeningShare(string profile, int from, int hours)
    {
        var p = _rules.Profiles[profile];
        double part = 0, total = 0;
        for (var i = 0; i < 24; i++) total += p[i];
        for (var i = 0; i < hours; i++) part += p[(from + i) % 24];
        return part / total;
    }

    private int BestFrom(string profile, int hours) =>
        Enumerable.Range(0, 24).OrderByDescending(f => OpeningShare(profile, f, hours)).ThenBy(f => f).First();

    private WagonDay Run(PlayerId player, SnackBusiness b, Wagon w, List<string> menu, int from, int hours, double level)
    {
        var spot = _spots[w.Spot!];
        var own = w.Id == 0;
        var tier = _rules.Tiers[w.Tier];
        var day = b.Day;
        // day 1 is a Friday
        var weekend = day % 7 is 2 or 3;
        var happening = spot.Event switch
        {
            "fair" => _fair ? 3.2 : 0.3,
            "match" => day % _rules.MatchPeriod == 2 ? 1.0 : 0.55,
            _ => 1.0,
        };
        var passing = _rules.BaseDemand * spot.Foot * (weekend ? spot.Weekend : spot.Weekday) * happening *
            OpeningShare(spot.Profile, from, hours) * (0.94 + 0.12 * BusinessMath.Unit(spot.Id, day));

        double price = 0, cost = 0, heart = 0;
        var hearts = 0;
        foreach (var id in menu)
        {
            var item = _items[id];
            price += item.Price;
            cost += item.Cost;
            if (item.Heart > 0) (heart, hearts) = (heart + item.Heart, hearts + 1);
        }
        if (hearts >= 2) heart += _rules.BothRecipes;
        var sauces = b.Upgrades.Contains("sauzen");
        var ticket = price / menu.Count * _rules.ItemsPerCustomer + (sauces ? _rules.SauceTicket : 0);
        var goodsEach = cost / menu.Count * _rules.ItemsPerCustomer * (b.Upgrades.Contains("koeling") ? 1.02 : 1.08);

        var opex = tier.Opex;
        var mods = b.Mods.Where(m => m.Wagon == w.Id && m.Until >= day).ToList();
        // a day without sales: half the costs go on
        if (mods.Any(m => m.Kind == "dicht")) return new WagonDay(w.Id, spot.Id, 0, 0, 0, 0, opex / 2, 0);
        var war = WarAt(b, spot, level);
        var name = NameOf(b, reputation.Score(player));
        var competition = 1 - spot.Competition * (1 - name / 100 / 3) - NearRival(player, spot);
        var want = passing * competition * (0.8 + 0.4 * name / 100) * Math.Clamp(1 - 1.3 * (war.Price - 1), 0.4, 1.35) * war.Demand * mods.Where(m => m.Kind == "omzet").Aggregate(1.0, (a, m) => a * m.Mult) *
            (1 + Math.Min(0.12, 0.02 * Math.Max(0, menu.Count - 4))) * (1 + heart) * (sauces ? 1.06 : 1) * GoodwillFactor(b, spot.Id) *
            (own ? 0.6 + 0.4 * b.Condition / 100 : (0.7 + 0.3 * w.Employee!.Skill / 100.0) * _rules.Unattended);
        var capacity = tier.Capacity * (b.Upgrades.Contains("pan") ? 1.15 : 1) * Math.Clamp(hours / 10.0, 0.4, 1.4);
        var stocked = !own || b.StockDays >= 1;
        var sold = Math.Min(want, capacity);
        if (!stocked) sold = Math.Min(sold, capacity * 0.15);
        var customers = (int)EconomyMath.Round(sold);
        var revenue = EconomyMath.Round(customers * ticket * war.Price * (own ? 1 + b.Bake : 1));
        var goods = EconomyMath.Round(customers * goodsEach * (own ? stocked ? 1 : 1.5 : _rules.Logistics));
        if (own) goods -= UseFarmStock(b, menu, customers, goods);
        long wage = 0;
        if (!own)
            wage = w.OnShare ? EconomyMath.Round(Math.Max(0, revenue - goods - tier.Opex) * _rules.ShareCut)
                : EconomyMath.Round(EconomyMath.Round5(_rules.WageBase + _rules.WagePerSkill * w.Employee!.Skill) * hours / 10.0 * (1 + w.WageUp / 100.0));
        return new WagonDay(w.Id, spot.Id, (int)EconomyMath.Round(want), customers, revenue, goods, tier.Opex, wage);
    }

    // goods from your own farm are used first and save on buying; returns the saving
    private long UseFarmStock(SnackBusiness b, List<string> menu, int customers, long goods)
    {
        var each = customers * _rules.ItemsPerCustomer / menu.Count;
        var need = new SortedDictionary<string, double>(StringComparer.Ordinal);
        foreach (var id in menu)
            foreach (var (good, kg) in _items[id].Goods)
                need[good] = need.GetValueOrDefault(good) + each * kg;
        var used = 0.0;
        foreach (var (good, kg) in need)
        {
            var take = Math.Min(kg, b.FarmStock.GetValueOrDefault(good));
            if (take <= 0) continue;
            used += take;
            if (b.FarmStock[good] - take >= 0.5) b.FarmStock[good] -= take;
            else b.FarmStock.Remove(good);
        }
        return Math.Min(goods, EconomyMath.Round(used * _rules.FarmCreditPerKg));
    }

    /// <summary>One day: permits, then every wagon. Returns own takings (before its cap), fleet takings and permit fees.</summary>
    internal (long Own, long Fleet, long Fees) SettleDay(PlayerId player, SimContext context)
    {
        if (!_all.TryGetValue(player, out var b)) return default;
        b.Day++;
        b.LastDay.Clear();
        // a missed party costs nothing
        b.Orders.RemoveAll(o => o.Until < b.Day);

        long fees = 0;
        var money = wallet.Balance(player);
        foreach (var (spot, permit) in b.Permits.OrderBy(p => p.Key, StringComparer.Ordinal).ToList())
        {
            if (permit.Until >= b.Day) continue;
            var cost = EconomyMath.Round5(PermitCost(spot, b.Permits.Count - 1) * _rules.PermitRenew);
            if (money - fees >= cost)
            {
                fees += cost;
                permit.Until = b.Day + _rules.PermitDays - 1;
                context.Publish(new BusinessNotice(player, Texts.Renewed));
                continue;
            }
            b.Permits.Remove(spot);
            if (b.Own?.Spot == spot) b.Own.Spot = null;
            foreach (var w in b.Fleet)
                if (w.Spot == spot) w.Spot = null;
            context.Publish(new BusinessNotice(player, Texts.Lapsed));
        }

        RivalDay(player, b, context);

        long own = 0, fleet = 0;
        int served = 0, wanted = 0;
        var empty = false;
        if (b.Own is { Spot: not null } mine)
        {
            var report = Run(player, b, mine, b.Menu, b.From, b.Hours, b.PriceLevel);
            b.LastDay.Add(report);
            own = report.Net;
            b.Bake = 0;
            b.Condition = Math.Max(0, b.Condition - _rules.Decay);
            // a closed wagon uses no stock
            if (b.Mods.Any(m => m.Kind == "dicht" && m.Wagon == 0 && m.Until >= b.Day)) { }
            else if (b.StockDays >= 1) b.StockDays--;
            else empty = true;
            (served, wanted) = (report.Sold, report.Demand);
        }
        foreach (var w in b.Fleet)
        {
            if (w.Spot is null) continue;
            var from = BestFrom(_spots[w.Spot].Profile, 10);
            var report = Run(player, b, w, FleetMenu(b, w.Tier), from, 10, 1);
            b.LastDay.Add(report);
            fleet += report.Net;
            (served, wanted) = (served + report.Sold, wanted + report.Demand);
        }
        if (b.LastDay.Count > 0)
        {
            var ownRuns = b.Own?.Spot is not null;
            var delta = (empty ? -2.5 : wanted == 0 || served >= 0.85 * wanted ? 0.8 : 0.3)
                + (ownRuns && b.PriceLevel > 1.25 ? -0.5 : 0) + (ownRuns && b.PriceLevel < 0.9 ? 0.3 : 0);
            reputation.Adjust(player, delta, context);
        }
        SettleGoodwill(b);
        if (empty) context.Publish(new BusinessNotice(player, Texts.EmptyWagon));
        b.Sold += served;
        Ratchet(player, context);
        return (own, fleet, fees);
    }

    // staffed wagons sell the basics, the cold products when there is cooling, the story recipes first
    private List<string> FleetMenu(SnackBusiness b, int tier)
    {
        var menu = _rules.Recipes.Where(r => b.Recipes.Contains(r.Key)).Select(r => r.Value).Concat(_rules.Menu);
        if (b.Upgrades.Contains("koeling")) menu = menu.Concat(["burger", "milkshake"]);
        return menu.Take(_rules.Tiers[tier].Slots).ToList();
    }

    public void Tick(SimContext context) { }

    public void On(IEvent happened, SimContext context)
    {
        switch (happened)
        {
            case FairChanged f: _fair = f.Open; break;
            case WagonGranted g:
                Get(g.Player).Own ??= new Wagon();
                break;
            case RecipeLearned r when _rules.Recipes.TryGetValue(r.Recipe, out var item):
                var b = Get(r.Player);
                if (b.Recipes.Add(r.Recipe) && !b.Menu.Contains(item) && b.Menu.Count < _rules.Tiers[b.Own?.Tier ?? 0].Slots) b.Menu.Add(item);
                break;
            // the same delivery never counts twice
            case FarmGoodsDelivered d when d.Kg > 0 && Sells(d.Good):
                var to = Get(d.Player);
                if (to.Deliveries.Add(d.Delivery))
                    to.FarmStock[d.Good] = Math.Min(_rules.FarmStockMax, to.FarmStock.GetValueOrDefault(d.Good) + d.Kg);
                break;
        }
    }

    private bool Sells(string good) => _rules.Items.Any(i => i.Goods.ContainsKey(good));

    private static JsonObject Write(Wagon w) => new()
    {
        ["id"] = w.Id, ["spot"] = w.Spot, ["tier"] = w.Tier, ["share"] = w.OnShare, ["paid"] = w.Paid,
        ["up"] = w.WageUp, ["staff"] = w.Employee is { } s ? new JsonObject { ["id"] = s.Id, ["name"] = s.Name, ["skill"] = s.Skill } : null,
    };

    private Wagon Read(JsonNode n) => new()
    {
        Id = SaveJson.Int(n["id"]), Spot = SaveJson.String(n["spot"]) is { } s && _spots.ContainsKey(s) ? s : null,
        Tier = Math.Clamp(SaveJson.Int(n["tier"]), 0, _rules.Tiers.Length - 1), OnShare = SaveJson.Bool(n["share"]),
        Paid = Math.Clamp(SaveJson.Long(n["paid"]), 0, EconomyMath.MaxMoney), WageUp = Math.Clamp(SaveJson.Int(n["up"]), 0, 100),
        Employee = n["staff"] is JsonObject e
            ? new StaffMember(SaveJson.String(e["id"]) ?? "", SaveJson.String(e["name"]) ?? "", Math.Clamp(SaveJson.Int(e["skill"]), 0, 100)) : null,
    };

    public JsonNode Save()
    {
        var players = SaveJson.Players(_all, b =>
        {
            var permits = new JsonObject();
            foreach (var (spot, p) in b.Permits.OrderBy(x => x.Key, StringComparer.Ordinal)) permits[spot] = new JsonObject { ["until"] = p.Until, ["paid"] = p.Paid };
            var stock = new JsonObject();
            foreach (var (good, kg) in b.FarmStock.OrderBy(x => x.Key, StringComparer.Ordinal)) stock[good] = kg;
            return new JsonObject
            {
                ["own"] = b.Own is null ? null : Write(b.Own), ["day"] = b.Day, ["from"] = b.From, ["hours"] = b.Hours, ["price"] = b.PriceLevel,
                ["stockDays"] = b.StockDays, ["condition"] = b.Condition, ["menu"] = new JsonArray(b.Menu.Select(m => (JsonNode)JsonValue.Create(m)!).ToArray()),
                ["fleet"] = new JsonArray(b.Fleet.Select(w => (JsonNode)Write(w)).ToArray()), ["upgrades"] = SaveJson.Strings(b.Upgrades),
                ["recipes"] = SaveJson.Strings(b.Recipes), ["permits"] = permits, ["goods"] = stock, ["deliveries"] = SaveJson.Strings(b.Deliveries),
                ["sold"] = b.Sold, ["bake"] = b.Bake, ["rank"] = b.Rank, ["parties"] = WriteOrders(b), ["takenOver"] = SaveJson.Strings(b.TakenOver),
                ["goodwill"] = WriteGoodwill(b), ["rival"] = WriteRival(b),
            };
        });
        return new JsonObject { ["fair"] = _fair, ["players"] = players };
    }

    public void Load(JsonNode data)
    {
        var root = SaveJson.Reparse(data);
        _fair = SaveJson.Bool(root["fair"]);
        SaveJson.Players(root["players"], _all, o =>
        {
            var b = new SnackBusiness
            {
                Own = o["own"] is JsonObject own ? Read(own) : null, Day = Math.Max(1, SaveJson.Int(o["day"], 1)),
                From = Math.Clamp(SaveJson.Int(o["from"], 11), 0, 23), Hours = Math.Clamp(SaveJson.Int(o["hours"], 10), 4, 14),
                PriceLevel = Math.Clamp(SaveJson.Double(o["price"], 1), 0.7, 1.4), StockDays = Math.Clamp(SaveJson.Int(o["stockDays"]), 0, _rules.StockMax),
                Condition = Math.Clamp(SaveJson.Double(o["condition"], 100), 0, 100),
            };
            b.Menu.AddRange(SaveJson.Strings(o["menu"]).Where(_items.ContainsKey).Distinct());
            if (b.Menu.Count == 0) b.Menu.AddRange(_rules.Menu);
            b.Fleet.AddRange((o["fleet"] as JsonArray ?? []).OfType<JsonObject>().Take(_rules.MaxFleet).Select(Read).Where(w => w.Employee is not null));
            b.Upgrades.UnionWith(SaveJson.Strings(o["upgrades"]));
            b.Recipes.UnionWith(SaveJson.Strings(o["recipes"]));
            b.Deliveries.UnionWith(SaveJson.Strings(o["deliveries"]));
            b.TakenOver.UnionWith(SaveJson.Strings(o["takenOver"]).Where(RivalOpening.Contains));
            ReadGoodwill(b, o["goodwill"]);
            ReadRival(b, o["rival"]);
            foreach (var (spot, p) in o["permits"] as JsonObject ?? [])
                if (_spots.ContainsKey(spot) && p is not null)
                    b.Permits[spot] = new Permit { Until = SaveJson.Int(p["until"]), Paid = Math.Max(0, SaveJson.Long(p["paid"])) };
            foreach (var (good, kg) in o["goods"] as JsonObject ?? [])
                b.FarmStock[good] = Math.Clamp(SaveJson.Double(kg), 0, _rules.FarmStockMax);
            b.Sold = Math.Max(0, SaveJson.Long(o["sold"]));
            b.Bake = Math.Clamp(SaveJson.Double(o["bake"]), 0, 0.12);
            b.Rank = Math.Clamp(SaveJson.Int(o["rank"], 1), 1, MaxRank);
            ReadOrders(b, o["parties"]);
            return b;
        });
    }
}

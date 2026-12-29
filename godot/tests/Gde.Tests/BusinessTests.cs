using System.Text.Json;
using System.Text.Json.Nodes;
using Gde.Business;
using Gde.Core;
using Gde.Economy;
using Texts = Gde.Business.Texts;

namespace Gde.Tests;

public static class BusinessTests
{
    private static readonly PlayerId One = new(1), Two = new(2);
    private const long Shop = 100, House = 101, Barn = 102;

    private sealed class World
    {
        public readonly Simulation Sim = new(seed: 5);
        public readonly EconomyModule Economy;
        public readonly BusinessModule Business;
        public readonly List<IEvent> Events = [];

        public World(params PlayerId[] players)
        {
            var data = Path.Combine(RulesSource.Godot, "data-src");
            Economy = EconomyModule.AddTo(Sim, EconomyCatalog.Load(Path.Combine(data, "economy")));
            Business = BusinessModule.AddTo(Sim, BusinessCatalog.Load(Path.Combine(data, "business")), Economy.Wallet, new EconomyLand(Economy.Property));
            Business.Premises.AddBuilding(new BuildingDef(Shop, "retail", 100, 3, "Winsum", 3000, "bakker"));
            Business.Premises.AddBuilding(new BuildingDef(House, "house", 80, 6, "Winsum", 3000));
            Business.Premises.AddBuilding(new BuildingDef(Barn, "barn", 40, 4, "Winsum", 3000));
            Business.Chain.AddBar(new SnackBarDef("a", new WorldPos(0, 0)));
            Business.Chain.AddBar(new SnackBarDef("b", new WorldPos(100, 0)));
            Economy.Property.AddParcel(new ParcelDef("meadow", "w", 4, "weg", "overig"));
            foreach (var p in players) Sim.Join(p, "p" + p.Value);
            Step();
        }

        public long Money(PlayerId p) => Economy.Wallet.Balance(p);

        public void Step()
        {
            Events.Clear();
            for (var i = 0; i < 2; i++)
            {
                Sim.Step();
                Events.AddRange(Sim.LastEvents);
            }
        }

        public void Do(ICommand command)
        {
            Sim.Enqueue(command);
            Step();
        }

        public void Happen(IEvent happened)
        {
            Sim.Publish(happened);
            Step();
        }

        public void Give(PlayerId p, long amount) => Happen(new SharedReward([p], amount, Gde.Economy.Texts.Sale));

        public void Day()
        {
            var takings = new List<IEvent>();
            for (var i = 0; i < EconomyMath.DayTicks; i++)
            {
                Sim.Step();
                takings.AddRange(Sim.LastEvents);
            }
            Events.Clear();
            Events.AddRange(takings);
        }

        public bool Refused(TextKey why) => Events.OfType<Gde.Economy.Refused>().Any(r => r.Why == why);

        public World Reload()
        {
            var next = new World();
            next.Sim.Load(JsonNode.Parse(Sim.Save().ToJsonString())!.AsObject());
            foreach (var p in next.Sim.Players.ToArray()) next.Sim.Join(p.Id, p.Name);
            next.Step();
            return next;
        }
    }

    [Test]
    public static void EveryTextKeyHasDutchText()
    {
        var texts = JsonSerializer.Deserialize<Dictionary<string, string>>(File.ReadAllText(Path.Combine(RulesSource.Godot, "text", "business.nl.json")))!;
        var inCode = typeof(Texts).GetFields().Select(f => ((TextKey)f.GetValue(null)!).Id);
        var missing = new World().Business.Catalog.TextKeys().Concat(inCode).Where(k => !texts.ContainsKey(k)).ToList();
        Check.That(missing.Count == 0, "missing text: " + string.Join(", ", missing));
    }

    [Test]
    public static void ReputationGivesDiscountAndWageFactor()
    {
        var w = new World(One);
        var rep = w.Business.Reputation;
        w.Happen(new ReputationDeed(One, 50));
        Check.Equal(55.0, rep.Score(One), "one deed is capped");
        for (var i = 0; i < 9; i++) w.Happen(new ReputationDeed(One, 5));
        Check.Equal(0.9, rep.ShopFactor(One));
        Check.Equal(90L, rep.DiscountedPrice(One, 100));
        Check.Equal(1.15, rep.JobFactor(One));
        var before = w.Money(One);
        w.Happen(new ItemBought(One, "x", 200));
        Check.Equal(before + 20, w.Money(One), "discount paid back");
        w.Happen(new JobPaid(One, 1, 100));
        Check.Equal(before + 20, w.Money(One), "the factor is part of the wage, not paid afterwards");

        w.Happen(new WantedChanged(One, 2));
        w.Happen(new WantedChanged(One, 1));
        Check.Equal(98.0, rep.Score(One), "only a rise counts");
        for (var i = 0; i < 25; i++) w.Happen(new ReputationDeed(One, -5));
        Check.Equal(1.5, rep.HeatFactor(One));
        Check.Equal(0.9, rep.JobFactor(One));
        Check.Equal(50.0, rep.Score(Two), "per player");
        w.Happen(new JobPaid(Two, 1, 100));
        Check.Equal(50.5, rep.Score(Two), "half a point per paid round");
    }

    [Test]
    public static void Issue1621ASideFigureOneKnowsAppliesForWork()
    {
        var w = new World(One, Two);
        var premises = w.Business.Premises;
        premises.Acquainted = player => player == One ? [("jelle", "sidestory.jelle.name")] : [];
        var extra = premises.Candidates(One, Shop).Single(c => c.Id == "side.jelle");
        Check.Equal("sidestory.jelle.name", extra.Name);
        Check.That(premises.Candidates(Two, Shop).All(c => !c.Id.StartsWith("side.")), "per player");
    }

    [Test]
    public static void BuildingsHaveStaffKnobsAndDailyTakings()
    {
        var w = new World(One, Two);
        var premises = w.Business.Premises;
        w.Do(new BuyBuildingCommand(One, Shop));
        Check.That(w.Refused(Gde.Economy.Texts.NoMoney), "too expensive");
        w.Give(One, 1_000_000);
        w.Do(new BuyBuildingCommand(One, Shop));
        w.Do(new BuyBuildingCommand(One, House));
        w.Do(new BuyBuildingCommand(Two, Shop));
        Check.That(w.Refused(Gde.Economy.Texts.Claimed), "claimed by another player");
        var shop = premises.Find(One, Shop)!;
        Check.Equal(1, shop.Staff.Count, "the clerk stays");
        var candidate = premises.Candidates(One, Shop)[0];
        w.Do(new HireStaffCommand(One, Shop, candidate.Id));
        Check.Equal(2, shop.Staff.Count);
        w.Do(new FireStaffCommand(One, Shop, candidate.Id));
        w.Do(new SetShopKnobCommand(One, Shop, ShopKnob.Price, 9));
        Check.Equal(1.6, shop.Price);
        w.Do(new SetShopKnobCommand(One, House, ShopKnob.Price, 1));
        Check.That(w.Refused(Texts.NotShop), "a house has no knobs");
        w.Do(new SetShopKnobCommand(One, Shop, ShopKnob.Price, 1.05));

        var before = w.Money(One);
        w.Day();
        var report = w.Business.Daily.LastReport(One)!;
        Check.That(report.Net > 0 && report.Net <= 400, "capped takings " + report.Net);
        Check.Equal(before + report.Net, w.Money(One));
        Check.Equal(2, premises.LastDay(One).Count);
        Check.That(shop.Condition < 100, "wear");
        w.Do(new RenovateBuildingCommand(One, Shop));
        Check.Equal(100.0, shop.Condition);

        var loaded = w.Reload();
        Check.Equal(w.Money(One), loaded.Money(One));
        Check.Equal(shop.Paid, loaded.Business.Premises.Find(One, Shop)!.Paid);
        Check.Equal(1, loaded.Business.Premises.Find(One, Shop)!.Staff.Count);
        Check.Equal(report, loaded.Business.Daily.LastReport(One));
        before = loaded.Money(One);
        loaded.Do(new SellBuildingCommand(One, Shop));
        Check.Equal(before + premises.SellValue(shop), loaded.Money(One));
    }

    [Test]
    public static void SnackChainFillsTillsAtTheCounter()
    {
        var w = new World(One);
        w.Give(One, 100_000);
        var chain = w.Business.Chain;
        w.Do(new BuySnackBarCommand(One, "b"));
        Check.That(w.Refused(Texts.TooFar), "too far");
        w.Do(new BuySnackBarCommand(One, "a"));
        Check.Equal(1680L, chain.NextPrice(One));
        for (var i = 0; i < 30 * 60; i++) w.Sim.Step();
        Check.That(Math.Abs(chain.Find(One, "a")!.Till - 4) < 0.2, "a minute of income");
        for (var i = 0; i < 30 * 60 * 20; i++) w.Sim.Step();
        Check.Equal(48.0, chain.Find(One, "a")!.Till, "till cap");
        Check.Equal(0L, Check.Allocated(() => chain.Tick(new SimContext(w.Sim))) - Check.Allocated(() => _ = new SimContext(w.Sim)), "no allocations per tick");
        var loaded = w.Reload();
        var before = loaded.Money(One);
        loaded.Do(new CollectTillCommand(One, "a"));
        Check.Equal(before + 48, loaded.Money(One));
        loaded.Do(new UpgradeSnackBarCommand(One, "a"));
        Check.Equal(1, loaded.Business.Chain.Find(One, "a")!.Level);
        loaded.Do(new SellSnackBarCommand(One, "a"));
        Check.Equal(0, loaded.Business.Chain.Owned(One).Count);
    }

    [Test]
    public static void HelpingTheNeighbourhoodMakesRegulars()
    {
        var w = new World(One);
        w.Give(One, 100000);
        w.Happen(new WagonGranted(One));
        w.Do(new BuyPermitCommand(One, "park"));
        w.Do(new PlaceWagonCommand(One, 0, "park"));
        var before = w.Money(One);
        w.Do(new HelpNeighbourhoodCommand(One, "park", "buurthuis"));
        w.Do(new HelpNeighbourhoodCommand(One, "park", "buurthuis"));
        Check.Equal(250L, before - w.Money(One), "once per rest period");
        Check.Equal(8.0, w.Business.Wagons.Of(One)!.LoyalAt("park"));
        w.Do(new RestockWagonCommand(One));
        w.Day();
        var live = w.Business.Wagons.Of(One)!;
        Check.That(live.Satisfaction != 60 && live.Goodwill is > 0 and < 6, "the day counts: satisfaction moves, goodwill fades");
        var loaded = w.Reload().Business.Wagons.Of(One)!;
        Check.Equal((live.LoyalAt("park"), live.Goodwill, live.Satisfaction), (loaded.LoyalAt("park"), loaded.Goodwill, loaded.Satisfaction), "from the save");
    }

    [Test]
    public static void JelleTricksNeedAnswersAndAlliesWinDisputes()
    {
        var texts = new[] { "business", "businessui" }.SelectMany(n => JsonSerializer.Deserialize<Dictionary<string, string>>(
            File.ReadAllText(Path.Combine(RulesSource.Godot, "text", n + ".nl.json")))!).ToDictionary(p => p.Key, p => p.Value);
        foreach (var kind in new[] { "storing", "pech", "recensie", "oorlog", "overkoop", "vergunning", "bod" })
        {
            foreach (var (id, _) in SnackWagonSystem.ChoicesOf(kind))
                Check.That(texts.ContainsKey("businessui.rival." + id), "choice " + id);
            if (kind == "bod") continue;
            for (var i = 1; i <= 2; i++) Check.That(texts.ContainsKey($"business.rival.quote.{kind}.{i}"), "quote " + kind);
            for (var act = 1; act <= 5; act++) Check.That(texts.ContainsKey($"business.rival.crew.{act}.{kind}"), "crew " + act + kind);
        }

        var w = new World(One, Two);
        var wagons = w.Business.Wagons;
        w.Give(One, 200_000);
        w.Do(new BuyWagonCommand(One));
        w.Do(new BuyPermitCommand(One, "park"));
        w.Do(new PlaceWagonCommand(One, 0, "park"));
        w.Do(new RestockWagonCommand(One));
        var trick = false;
        var bid = false;
        for (var day = 0; day < 90; day++)
        {
            w.Day();
            var move = wagons.Of(One)!.Move;
            if (move is null) continue;
            trick |= move.Kind != "bod";
            bid |= move.Kind == "bod";
            if (move.Kind == "vergunning") w.Do(new AnswerRivalCommand(One, "beroep"));
            else w.Do(new AnswerRivalCommand(One, SnackWagonSystem.ChoicesOf(move.Kind)[^1].Id));
            Check.That(wagons.Of(One)!.Move is null, "answered " + move.Kind);
            if (wagons.Of(One)!.StockDays < 2) w.Do(new RestockWagonCommand(One));
        }
        Check.That(trick && bid, $"a trick {trick} and a bid {bid} in ninety days");
        Check.That(wagons.RivalCount(One) > 4, "Us Mem grows");
        Check.That(wagons.Of(Two) is null && wagons.RivalCount(Two) == 4, "every player an own Us Mem");

        w.Do(new AnswerRivalCommand(One, "bondgenoten"));
        Check.Equal(0, wagons.Allies(One).Count, "no allies yet");
        for (var i = 0; i < 3; i++)
            w.Do(new HelpNeighbourhoodCommand(One, "park", new[] { "buurthuis", "schoonmaak", "avond" }[i]));
        if (wagons.Of(One)!.Spots.ContainsKey("park")) Check.That(wagons.Allies(One).Contains("stad"), "three helps make an ally");

        var alone = SnackWagonSystem.Judge(20, 20, 0, false, 50, 60, false, 5, "park");
        var helped = SnackWagonSystem.Judge(20, 20, 3, true, 50, 60, false, 5, "park");
        Check.That(!alone.Win && helped.Win, $"allies turn the dispute ({alone.Yours:0} and {helped.Yours:0} against {alone.His:0})");

        var live = wagons.Of(One)!;
        var loaded = w.Reload().Business.Wagons;
        Check.Equal((wagons.RivalCount(One), live.RivalRep, live.DisputesWon, live.Move?.Kind), (loaded.RivalCount(One), loaded.Of(One)!.RivalRep, loaded.Of(One)!.DisputesWon, loaded.Of(One)!.Move?.Kind), "from the save");
    }

    [Test]
    public static void SnackWagonSellsAndStaffedWagonsEarn()
    {
        var w = new World(One, Two);
        var wagons = w.Business.Wagons;
        w.Give(One, 200_000);
        w.Give(Two, 200_000);
        w.Happen(new WagonGranted(One));
        w.Do(new PlaceWagonCommand(One, 0, "markt"));
        Check.That(w.Refused(Texts.NoPermit), "permit first");
        w.Do(new BuyPermitCommand(One, "markt"));
        Check.That(w.Refused(Texts.RivalSpot), "Us Mem has the best pitches");
        w.Do(new BidForSpotCommand(One, "markt"));
        Check.Equal(1, wagons.Of(One)!.Takeovers, "taken over");
        w.Do(new BidForSpotCommand(Two, "markt"));
        Check.That(w.Refused(Gde.Economy.Texts.Claimed), "spot taken");
        w.Do(new BidForSpotCommand(One, "station"));
        w.Do(new PlaceWagonCommand(One, 0, "markt"));
        w.Do(new ToggleMenuItemCommand(One, "burger"));
        Check.That(w.Refused(Texts.Locked), "needs cooling");
        w.Happen(new RecipeLearned(One, "oma"));
        w.Do(new ToggleMenuItemCommand(One, "bamischijf"));
        w.Do(new ToggleMenuItemCommand(One, "trijntje"));
        w.Do(new RestockWagonCommand(One));
        w.Do(new BuyFleetWagonCommand(One, "station", false));
        w.Happen(new FarmGoodsDelivered(One, "d1", "aardappelen", 100));
        w.Happen(new FarmGoodsDelivered(One, "d1", "aardappelen", 100));
        var business = wagons.Of(One)!;
        Check.Equal(100.0, business.Goods["aardappelen"], "one delivery counts once");

        w.Day();
        var report = w.Business.Daily.LastReport(One)!;
        Check.That(report.OwnWagon > 0 && report.OwnWagon <= 1800, "own wagon " + report.OwnWagon);
        Check.Equal(2, business.Yesterday.Count);
        Check.Equal(4, business.StockDays);
        Check.That(business.Goods.GetValueOrDefault("aardappelen") < 100, "farm goods used");

        var loaded = w.Reload().Business.Wagons.Of(One)!;
        Check.Equal(1, loaded.FleetWagons.Count);
        Check.Equal("markt", loaded.Own!.Spot);
        Check.Equal(business.Offered.Count, loaded.Offered.Count);
        Check.Equal(2, loaded.Spots.Count);

        for (var day = 0; day < 45; day++) w.Day();
        Check.That(business.Spots["markt"].Until >= business.Day, "permit renewed");
    }

    [Test]
    public static void HerdsLiveOnOwnMeadows()
    {
        var w = new World(One);
        w.Do(new BuyHerdCommand(One, "meadow", "schapen"));
        Check.That(w.Refused(Texts.NoLand), "land first");
        w.Give(One, 200_000);
        w.Do(new BuyParcelCommand(One, "meadow"));
        var before = w.Money(One);
        w.Do(new BuyHerdCommand(One, "meadow", "schapen"));
        Check.Equal(40, w.Business.Herds.Find(One, "meadow")!.Count);
        Check.Equal(before - 7200, w.Money(One));
        w.Day();
        Check.That(w.Business.Daily.LastReport(One)!.Herds > 0, "wool sold");
        Check.Equal(40, w.Reload().Business.Herds.Find(One, "meadow")!.Count);
        w.Do(new SellParcelCommand(One, "meadow"));
        w.Day();
        Check.That(w.Business.Herds.Find(One, "meadow") is null, "herd goes with the land");
    }

    [Test]
    public static void LoansGrowWithInterestAndPauseWhenAway()
    {
        var w = new World(One);
        var loans = w.Business.Loans;
        w.Do(new BorrowCommand(One, 50));
        Check.That(w.Refused(Texts.LoanMin), "minimum");
        w.Do(new BorrowCommand(One, 10_000));
        w.Do(new BorrowCommand(One, 20_000));
        Check.That(w.Refused(Texts.LoanMax), "maximum");
        w.Day();
        Check.Equal(10_008L, loans.Debt(One));
        w.Sim.Leave(One);
        w.Day();
        Check.Equal(10_008L, loans.Debt(One), "no interest while away");
        w.Sim.Join(One, "p1");
        var loaded = w.Reload();
        Check.Equal(10_008L, loaded.Business.Loans.Debt(One));
        loaded.Do(new RepayCommand(One, 100_000));
        Check.Equal(Math.Max(0, 10_008 - w.Money(One)), loaded.Business.Loans.Debt(One));
    }
}

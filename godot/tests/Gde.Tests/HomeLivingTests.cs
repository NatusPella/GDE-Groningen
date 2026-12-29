using System.Text.Json;
using System.Text.Json.Nodes;
using Gde.Combat;
using Gde.Core;
using Gde.Economy;
using Gde.Environment;

namespace Gde.Tests;

public static class HomeLivingTests
{
    private static readonly PlayerId One = new(1), Two = new(2);

    private static string Root()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null && !File.Exists(Path.Combine(dir.FullName, "Directory.Build.props"))) dir = dir.Parent;
        return dir?.FullName ?? throw new InvalidOperationException("godot root not found");
    }

    private static string Data(string name) => Path.Combine(Root(), "data-src", name);

    private sealed class World
    {
        public readonly Simulation Sim = new(seed: 5);
        public readonly EconomyModule Economy;
        public readonly HomeCatalog Homes = HomeCatalog.Load(Data("home"));
        public readonly HousingSystem Housing;
        public readonly HomeLifeSystem Life;
        public readonly LeisureSystem Leisure;
        public readonly LookSystem Looks;
        public readonly SitSystem Sitting = new();
        public readonly List<IEvent> Events = [];
        public double Health = 100, Armor;
        public readonly List<string> Delivered = [];

        public World()
        {
            Economy = EconomyModule.AddTo(Sim, EconomyCatalog.Load(Data("economy")));
            Housing = new HousingSystem(Homes, Economy.Wallet)
            {
                OfferOfBuilding = id => HomeOffers.For(id, "house", 90, 6, "Paddepoel", 0, 0),
            };
            Life = new HomeLifeSystem(Homes, Economy.Home, Economy.Garage, Economy.Catalog) { Health = _ => Health, Armor = _ => Armor };
            Leisure = new LeisureSystem(Homes, Economy.Wallet, Economy.Shop)
            {
                Armor = _ => Armor,
                Deliver = (spec, _) => { Delivered.Add(spec); return new EntityId(Delivered.Count); },
            };
            Looks = new LookSystem(LookCatalog.Load(Data("vehicles")), Economy.Catalog, Economy.Wallet, Economy.Garage);
            Sitting.Health = _ => Health;
            foreach (var system in new ISystem[] { Housing, Life, Leisure, Looks, Sitting }) Sim.Add(system);
            Sim.Join(One, "een");
            Sim.Join(Two, "twee");
            Step();
        }

        public void Step(int ticks = 3)
        {
            Events.Clear();
            for (var i = 0; i < ticks; i++)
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

        public void Give(PlayerId player, long amount)
        {
            Sim.Publish(new SharedReward([player], amount, Texts.Sale));
            Step();
        }

        public long Money(PlayerId p) => Economy.Wallet.Balance(p);
        public bool Refused(TextKey why) => Events.OfType<Refused>().Any(r => r.Why == why);

        public World Reload()
        {
            var next = new World();
            next.Sim.Load(JsonNode.Parse(Sim.Save().ToJsonString())!.AsObject());
            foreach (var player in next.Sim.Players.ToArray()) next.Sim.Join(player.Id, player.Name);
            next.Step();
            return next;
        }
    }

    [Test]
    public static void EveryStartHomeHasItsOwnPlanWithRoomForTheFurniture()
    {
        var homes = HomeCatalog.Load(Data("home"));
        var seen = new HashSet<string>();
        foreach (var start in homes.StartHomes)
        {
            var plan = homes.Plans[start.Id];
            Check.That(seen.Add(JsonSerializer.Serialize(plan.Walls)), "same plan twice: " + start.Id);
            Check.That(homes.Palettes.ContainsKey(start.Palette), "palette " + start.Palette);
            var walk = new RoomWalk(plan.W, plan.D, plan.Walls, []);
            foreach (var piece in HomeSystem.Furniture)
                foreach (var spot in piece.Spots)
                    foreach (var box in HomeSystem.Boxes(spot))
                        foreach (var w in plan.Walls)
                        {
                            var crosses = w[0] == w[2]
                                ? w[0] > box.X0 + 0.11 && w[0] < box.X1 - 0.11 && Math.Min(w[1], w[3]) < box.Z1 - 0.11 && Math.Max(w[1], w[3]) > box.Z0 + 0.11
                                : w[1] > box.Z0 + 0.11 && w[1] < box.Z1 - 0.11 && Math.Min(w[0], w[2]) < box.X1 - 0.11 && Math.Max(w[0], w[2]) > box.X0 + 0.11;
                            Check.That(!crosses, $"{start.Id}: wall through spot {spot}");
                        }
            var (x, z) = walk.Entrance(5.9, 2.6);
            Check.That(walk.Free(x, z), "no way in: " + start.Id);
        }
        foreach (var story in homes.StoryHomes)
            Check.That(story.Plan is null || homes.Plans.ContainsKey(story.Plan), "plan of " + story.Id);
        Check.Equal(18, homes.Garage.Bays.Length, "bays");
    }

    [Test]
    public static void OffersAreTheSameEveryTimeAndOnlyForDwellings()
    {
        Check.That(HomeOffers.For(1, "church", 90, 6, "", 0, 0) is null, "a church is not for sale");
        var a = HomeOffers.For(123456, "house", 120, 6, "Binnenstad", 1, 2)!;
        Check.Equal(a, HomeOffers.For(123456, "house", 120, 6, "Binnenstad", 1, 2)!);
        Check.That(a.Price >= 2000 && a.RentPerDay > 0 && a.Rooms is >= 1 and <= 8, "figures");
    }

    [Test]
    public static void RentingAndBuyingAreOwnContracts()
    {
        var w = new World();
        w.Give(One, 500000);
        var rent = Enumerable.Range(1, 200).Select(i => i.ToString()).First(k => w.Housing.Offer(k)!.ForRent);
        var sale = Enumerable.Range(1, 200).Select(i => i.ToString()).First(k => !w.Housing.Offer(k)!.ForRent);
        var before = w.Money(One);
        w.Do(new RentHomeCommand(One, rent));
        w.Do(new BuyListedHomeCommand(One, sale));
        Check.Equal(before - w.Housing.Offer(rent)!.RentPerDay - w.Housing.Offer(sale)!.Price, w.Money(One));
        Check.Equal(rent, w.Housing.MainHome(One), "first main");
        Check.Equal(0, w.Housing.Of(Two).Count);
        w.Do(new MoveIntoCommand(Two, rent));
        Check.That(w.Refused(Texts.NotOwned), "another's home");
        w.Do(new SellListedHomeCommand(One, rent));
        Check.That(w.Refused(Texts.NotOwned), "a rented home is not sold");

        var again = w.Reload();
        Check.Equal(2, again.Housing.Of(One).Count);
        before = again.Money(One);
        again.Do(new CancelRentCommand(One, rent));
        Check.Equal(sale, again.Housing.MainHome(One), "main after cancel");
        again.Do(new SellListedHomeCommand(One, sale));
        Check.Equal(before + HousingSystem.SaleValue(w.Housing.Of(One)[sale]), again.Money(One));
    }

    [Test]
    public static void AnApartmentOfTheTowerIsRentedAtTheLift()
    {
        var w = new World();
        w.Give(One, 500);
        w.Do(new RentHomeCommand(One, "tower:502"));
        Check.That(w.Housing.Of(One).Count == 0, "far from the tower");
        w.Sim.Find(One)!.Position = new WorldPos(Tower.LobbyX, Tower.LobbyY);
        w.Do(new RentHomeCommand(One, "tower:502"));
        Check.Equal("tower:502", w.Housing.MainHome(One));
        Check.Equal(0, w.Housing.Of(Two).Count);
        Check.Equal(1, w.Reload().Housing.Of(One).Count);
    }

    [Test]
    public static void UnpaidRentOnlyEndsTheContract()
    {
        var w = new World();
        var money = w.Money(One);
        w.Do(new RentHomeCommand(One, "start:toren"));
        Check.Equal(money - 40, w.Money(One));
        var days = (int)(w.Money(One) / 40) + 1;
        for (var i = 0; i < days + 1; i++) w.Sim.Step();
        for (var i = 0; i < (days + 1) * EconomyMath.DayTicks && w.Housing.Of(One).Count > 0; i++) w.Sim.Step();
        Check.Equal(0, w.Housing.Of(One).Count);
        Check.That(w.Money(One) >= 0 && w.Money(One) < 40, "no debt");
    }

    [Test]
    public static void TheGarageGivesBaysAndTheRestWaitsInTheLift()
    {
        var w = new World();
        w.Give(One, 1_000_000);
        var cars = w.Economy.Catalog.Vehicles.Values.Where(v => v.Kind == "car" && v.Unlock is null && !v.Starter).OrderBy(v => v.Id, StringComparer.Ordinal).ToList();
        foreach (var car in cars) w.Do(new BuyCommand(One, car.Shop, car.Id));
        var garage = w.Life.Garage(One);
        Check.Equal(cars.Count, garage.Count);
        Check.Equal(Math.Min(18, cars.Count), garage.Count(a => a.Place == BayPlace.Bay));
        Check.Equal(0, w.Life.Garage(Two).Count);
        var last = cars[^1].Id;
        w.Do(new BringForwardCommand(One, last));
        Check.Equal(1, w.Life.Garage(One).First(a => a.Vehicle == last).Number);
        Check.Equal(1, w.Reload().Life.Garage(One).First(a => a.Vehicle == last).Number);
    }

    [Test]
    public static void TheFridgeHealsAndTheBedGivesArmour()
    {
        var w = new World { Health = 100 };
        w.Do(new EatEierbalCommand(One));
        Check.That(w.Refused(new TextKey("living.no.healthy")), "nothing to heal");
        w.Health = 40;
        w.Do(new EatEierbalCommand(One));
        Check.That(w.Events.OfType<HealPlayer>().Single().Amount == 60, "heals to full");
        w.Do(new EatEierbalCommand(One));
        Check.That(w.Refused(new TextKey("living.no.full")), "once in 45 seconds");
        w.Armor = 20;
        w.Sim.Publish(new TimeSkipped(SkipKind.Sleep, 1, 23, 2, 7));
        w.Step();
        Check.Equal(2, w.Events.OfType<ArmorBought>().Count(a => a.Points == 30));
        w.Armor = 90;
        w.Sim.Publish(new TimeSkipped(SkipKind.Sleep, 2, 23, 3, 7));
        w.Step();
        Check.Equal(0, w.Events.OfType<ArmorBought>().Count());
    }

    [Test]
    public static void TheTobacconistGamblesAndStamps()
    {
        var w = new World();
        w.Give(One, 10000);
        var money = w.Money(One);
        w.Do(new GambleCommand(One, GambleGame.Lottery));
        Check.Equal(money - 25 + w.Events.OfType<Gambled>().Single().Prize, w.Money(One));
        Check.Equal(0, w.Leisure.Stamps(One));
        for (var i = 0; i < 10; i++) w.Do(new BuyReadingCommand(One, ReadItem.Paper));
        w.Do(new BuyReadingCommand(One, ReadItem.AreaMap));
        Check.Equal(10, w.Leisure.Stamps(One));
        Check.Equal(3200.0, w.Events.OfType<AreaMapBought>().Single().Radius);
        money = w.Money(One);
        w.Do(new RedeemStampsCommand(One));
        Check.Equal(money + 10, w.Money(One));
        Check.Equal(0, w.Leisure.Stamps(Two));
        // the odds never pay out more than they take
        foreach (var (table, price) in new[] { (w.Homes.Scratch, 5.0), (w.Homes.Lottery, 25.0), (w.Homes.Pigeon, 2.0) })
            Check.That(table.Sum(r => r[0] * r[1]) < price, "a game that prints money");
    }

    [Test]
    public static void LogicFixBargainsTackleBoatsAndTractor()
    {
        var w = new World();
        w.Give(One, 10000);
        w.Do(new BuyBargainCommand(One, Bargain.Pistol));
        Check.Equal(12, w.Economy.Shop.Ammo(One, "pistol"));
        w.Do(new BuyTackleCommand(One, TackleKind.Rod, "voer"));
        w.Do(new BuyTackleCommand(One, TackleKind.Rod, "werp"));
        Check.That(w.Refused(Texts.Owned), "never back to a simpler rod");
        w.Do(new BuyTackleCommand(One, TackleKind.Line, ""));
        w.Do(new BuyTackleCommand(One, TackleKind.Bait, "worm"));
        w.Leisure.UseBait(One);
        Check.Equal(9, w.Leisure.TackleOf(One).Bites);
        Check.Equal((0.85, 0.8), w.Leisure.Fishing(One));
        Check.Equal(9, w.Reload().Leisure.TackleOf(One).Bites);

        Check.Equal(8, LeisureSystem.Boats.Count);
        w.Do(new RentBoatCommand(One, "speed"));
        Check.Equal("speedboot", w.Delivered.Single());

        w.Do(new HireTractorCommand(One));
        w.Do(new HireTractorCommand(One));
        w.Do(new HireTractorCommand(One));
        w.Do(new HireTractorCommand(One));
        Check.That(w.Refused(Texts.Full), "three days at most");
        Check.Equal(2, w.Delivered.Count);
        Check.That(w.Reload().Leisure.TractorSecondsLeft(One, w.Sim.TickCount) > 0, "LogicFix: the hire is gone after a load");
        for (var i = 0; i < 3 * EconomyMath.DayTicks + 60; i++) w.Sim.Step();
        Check.Equal(0.0, w.Leisure.TractorSecondsLeft(One, w.Sim.TickCount));
        w.Do(new ReturnTractorCommand(One));
        Check.That(w.Refused(Texts.NoTask), "the hire is over");
    }

    [Test]
    public static void ACafeServesOnceAMinute()
    {
        var w = new World();
        var money = w.Money(One);
        w.Do(new OrderDrinkCommand(One));
        var served = w.Events.OfType<DrinkServed>().Single();
        Check.That(served.Cost is >= 12 and <= 35 && money - served.Cost == w.Money(One), "price");
        w.Do(new OrderDrinkCommand(One));
        Check.That(w.Refused(new TextKey("living.no.justHad")), "cooldown");
    }

    [Test]
    public static void TheLookIsPaidPerChangeAndKeptInPresets()
    {
        var w = new World();
        w.Give(One, 100000);
        var car = w.Economy.Catalog.Vehicles.Values.First(v => v.Kind == "car" && v.Unlock is null && !v.Starter && LookCatalog.KindOf(v) == "auto");
        w.Do(new SetLookCommand(One, car.Id, "spoiler", "wing"));
        Check.That(w.Refused(Texts.Unknown), "not without owning it");
        w.Do(new BuyCommand(One, car.Shop, car.Id));
        var money = w.Money(One);
        w.Do(new SetLookCommand(One, car.Id, "spoiler", "wing"));
        Check.Equal(money - 60, w.Money(One));
        w.Do(new SaveLookPresetCommand(One, car.Id, 0));
        w.Do(new SetLookCommand(One, car.Id, "spoiler", "gt"));
        Check.Equal(money - 60 - 55, w.Money(One));
        w.Do(new SetLookCommand(One, car.Id, "spoiler", "none"));
        Check.Equal(0, w.Looks.Of(One, car.Id).Count);
        w.Do(new ApplyLookPresetCommand(One, car.Id, 0));
        Check.Equal("wing", w.Looks.Of(One, car.Id)["spoiler"]);
        Check.Equal("wing", w.Reload().Looks.Of(One, car.Id)["spoiler"]);
        // the wing and the glow together reach two stars, paid once
        var glow = w.Looks.Catalog.Colors["glow"][0];
        w.Do(new SetLookCommand(One, car.Id, "glow", glow));
        Check.That(w.Events.OfType<LookStarsEarned>().Single() is { Stars: 2, Reward: 25 }, "two stars");
        w.Do(new SetLookCommand(One, car.Id, "glow", ""));
        w.Do(new SetLookCommand(One, car.Id, "glow", glow));
        Check.That(!w.Events.OfType<LookStarsEarned>().Any(), "not again");
        Check.That(!w.Reload().Events.OfType<LookStarsEarned>().Any(), "not on loading");
        w.Do(new SetLookCommand(One, car.Id, "glow", "#123456"));
        Check.That(w.Refused(Texts.Unknown), "not from the palette");
    }

    [Test]
    public static void SittingRestsAndOneSeatHoldsOnePlayer()
    {
        var w = new World { Health = 30 };
        w.Sim.Find(One)!.Position = new WorldPos(10, 10);
        w.Sim.Find(Two)!.Position = new WorldPos(10.5, 10);
        w.Do(new SitCommand(One, 40, 10));
        Check.That(!w.Sitting.IsSitting(One), "too far");
        w.Do(new SitCommand(One, 10, 10));
        Check.That(w.Sitting.IsSitting(One), "sits");
        w.Do(new SitCommand(Two, 10.2, 10));
        Check.That(w.Refused(new TextKey("living.no.seatTaken")), "taken");
        w.Step(31);
        Check.That(w.Events.OfType<HealPlayer>().Any(h => h.Player == One && h.Amount == 1), "rest heals");
        w.Sim.Find(One)!.Position = new WorldPos(20, 10);
        w.Step(31);
        Check.That(!w.Sitting.IsSitting(One), "gone is standing");
    }

    [Test]
    public static void IdleSystemsDoNotAllocate()
    {
        var w = new World();
        w.Do(new RentHomeCommand(One, "start:toren"));
        w.Step(60);
        var idle = new SimContext(w.Sim);
        Check.Equal(0L, Check.Allocated(() =>
        {
            for (var i = 0; i < 31; i++)
            {
                w.Housing.Tick(idle);
                w.Leisure.Tick(idle);
                w.Life.Tick(idle);
                w.Looks.Tick(idle);
            }
        }));
    }
}

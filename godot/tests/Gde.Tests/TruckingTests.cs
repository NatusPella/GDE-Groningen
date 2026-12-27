using Gde.Core;
using Gde.Economy;
using Gde.Trucking;
using Gde.Vehicles;

namespace Gde.Tests;

public static class TruckingTests
{
    private static readonly PlayerId One = new(1), Two = new(2);

    private static string Root()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null && !File.Exists(Path.Combine(dir.FullName, "Directory.Build.props"))) dir = dir.Parent;
        return dir!.FullName;
    }

    private sealed class Game
    {
        public readonly Simulation Sim = new(seed: 5);
        public readonly EconomyModule Economy;
        public readonly VehicleSystem Vehicles;
        public readonly FreightSystem Freight;
        public readonly List<IEvent> Events = [];

        public Game()
        {
            Economy = EconomyModule.AddTo(Sim, EconomyCatalog.Load(Path.Combine(Root(), "data-src", "economy")));
            var catalog = VehicleCatalog.Parse(File.ReadAllText(Path.Combine(Root(), "data-src", "vehicles", "vehicles.json")));
            Vehicles = new VehicleSystem(catalog, new EmptyVehicleWorld(), Economy.Wallet);
            var places = TruckPlaces.All.Select(p => new FreightPlace(new TextKey("trucking.place." + p.Id), p.World.X, p.World.Y)).ToArray();
            Freight = new FreightSystem(Economy.Career, Economy.Wallet, Vehicles, places, [(new FreightPlace(new TextKey("stop"), 5000, 5000), true)]);
            Sim.Add(Vehicles);
            Sim.Add(Freight);
            Sim.Join(One, "een");
            Sim.Join(Two, "twee");
            Step();
        }

        public void Step(int ticks = 2)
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

        public long Money(PlayerId p) => Economy.Wallet.Balance(p);

        public void Rank(PlayerId p, int rank)
        {
            while (Freight.Rank(p) < rank) Economy.Career.Add(p, FreightSystem.Trade, new SimContext(Sim), xp: 50);
            Sim.Publish(new SharedReward([p], 100000, Texts.Sale));
            Step();
        }

        public Vehicle TruckFor(PlayerId p, double x, double y)
        {
            var truck = Vehicles.Spawn(FreightSystem.LoanTruck, x, y);
            Do(new MoveCommand(p, truck.Position, 0));
            Do(new EnterVehicle(p, truck.Id));
            return Vehicles.Find(truck.Id)!;
        }
    }

    [Test]
    public static void TheExchangePricesSettlesAndConvertsPlaces()
    {
        Check.Equal(430L, Exchange.Price(5, 0, "normal", 0));
        Check.Equal(new Statement(0, 0, 0, 80, 1080), Exchange.Settle(1000, 50, 100, 0));
        Check.Equal(new Statement(1, 40, 300, 0, 660), Exchange.Settle(1000, 130, 100, 50));
        Check.Equal(600L, Exchange.Settle(1000, 10000, 100, 0).LateCut, "never more than sixty percent");
        var (x, y) = TruckPlaces.ToWorld(53.2194, 6.5665);
        Check.That(Math.Abs(x) < 300 && Math.Abs(y) < 300, $"the centre of the city is near the origin, not {x}, {y}");
        Check.That(TruckPlaces.Stops.All(s => TruckPlaces.All.Any(p => p.Id == s.Place)), "a stop stands at a known place");
        var texts = RulesSource.Texts().Select(t => t.Key).ToHashSet();
        foreach (var key in TruckPlaces.All.Select(p => "trucking.place." + p.Id).Concat(Exchange.Cargoes.Select(c => "trucking.cargo." + c.Id)))
            Check.That(texts.Contains(key), key);
    }

    [Test]
    public static void TheBoardGrowsWithTheRankAndIsOwnPerPlayer()
    {
        var game = new Game();
        var first = game.Freight.Board(One);
        Check.Equal(Exchange.BoardSize, first.Count);
        Check.That(first.All(o => o.Km < 14 && o.MinRank <= 1), "a starter gets short runs of rank one");
        Check.That(first.Select(o => o.Id).Intersect(game.Freight.Board(Two).Select(o => o.Id)).Count() == 0, "each player an own board");
        game.Rank(One, 5);
        var later = game.Freight.Board(One);
        Check.That(later.Any(o => o.Km >= 45), "national hauls from rank five");
        Check.That(game.Freight.Board(Two).All(o => o.Km < 14), "the other player keeps their rank");
    }

    [Test]
    public static void TheTachographAsksForABreakAndABedStartsTheDay()
    {
        var t = new Tachograph();
        var seen = TachoEvents.None;
        for (var i = 0; i < 1300; i++) seen |= t.Tick(1, 10, RestSpot.None);
        Check.Equal(TachoEvents.Warn | TachoEvents.Forced, seen);
        Check.Equal(Tachograph.FineOver, t.Inspect());
        Check.That(t.Fatigue > 0.85, "tired");
        for (var i = 0; i < 200; i++) Check.Equal(TachoEvents.None, t.Tick(1, 0, RestSpot.None), "the road is no rest spot");
        var bay = TachoEvents.None;
        for (var i = 0; i < 46; i++) bay |= t.Tick(1, 0, RestSpot.Bay);
        Check.Equal(TachoEvents.Break, bay);
        Check.That(t.Day > 1000 && t.Drive == 0, "a short break keeps the day");
        for (var i = 0; i < 91; i++) t.Tick(1, 0, RestSpot.Bed);
        Check.Equal(0.0, t.Day);
    }

    [Test]
    public static void TheOwnFirmBuysUpgradesAndItsDriversEarn()
    {
        var game = new Game();
        game.Do(new BuyFleetTruckCommand(One, "sjouwer"));
        Check.Equal(0, game.Freight.Career(One).Fleet.Trucks.Count, "not before rank three");
        game.Rank(One, 5);
        var money = game.Money(One);
        game.Do(new BuyFleetTruckCommand(One, "sjouwer"));
        var truck = game.Freight.Career(One).Fleet.Trucks.Single();
        game.Do(new UpgradeFleetTruckCommand(One, truck.Id, "cab"));
        Check.Equal(money - 2800 - 800, game.Money(One));
        Check.Equal(1, truck.Cab);
        game.Do(new HireDriverCommand(One, 0));
        var driver = game.Freight.Career(One).Fleet.Drivers.Single();
        game.Do(new DispatchDriverCommand(One, driver.Id, truck.Id, 0));
        var run = game.Freight.Career(One).Fleet.Runs.Single();
        Check.That(truck.Wear > 0, "the truck wore");
        game.Do(new FireDriverCommand(One, driver.Id));
        Check.Equal(1, game.Freight.Career(One).Fleet.Drivers.Count, "not while away");

        var saved = game.Freight.Save();
        var other = new Game();
        other.Freight.Load(System.Text.Json.Nodes.JsonNode.Parse(saved.ToJsonString())!);
        Check.Equal(saved.ToJsonString(), other.Freight.Save().ToJsonString(), "kept through a save");

        money = game.Money(One);
        game.Do(new CollectDriverRunsCommand(One));
        Check.Equal(money, game.Money(One), "not back yet");
        run.Left = 0.01;
        game.Step();
        game.Do(new CollectDriverRunsCommand(One));
        Check.That(game.Money(One) > money, "the driver brought money");
        Check.Equal(0, game.Freight.Career(One).Fleet.Runs.Count);
        Check.Equal(0, game.Freight.Career(Two).Fleet.Trucks.Count, "the firm is one player's own");
    }

    [Test]
    public static void AConvoyIsJoinedPaysWhoRidesAlongAndSurvivesItsLead()
    {
        var game = new Game();
        game.Do(new StartConvoyCommand(One));
        game.Do(new JoinConvoyCommand(Two, One));
        Check.Equal(2, game.Freight.ConvoyOf(Two)!.Members.Count);
        game.Do(new AcceptFreightCommand(One, 0));
        game.Do(new AcceptFreightCommand(Two, 0));
        var mine = game.TruckFor(One, FreightSystem.DepotX, FreightSystem.DepotY);
        var yours = game.TruckFor(Two, FreightSystem.DepotX + 8, FreightSystem.DepotY);
        for (var i = 0; i < 3000 && game.Freight.Run(Two)!.Phase == FreightPhase.Loading; i++)
        {
            (mine.Speed, yours.Speed) = (0, 0);
            game.Freight.Tick(new SimContext(game.Sim));
        }
        for (var i = 0; i < 2000; i++)
        {
            (mine.X, mine.Y, yours.X, yours.Y) = (9000, 9000, 9010, 9000);
            (mine.Speed, yours.Speed) = (10, 11);
            game.Freight.Tick(new SimContext(game.Sim));
        }
        var convoy = game.Freight.ConvoyOf(One)!;
        Check.That(convoy.Closed && convoy.Member(Two)!.Together > Convoy.MinTogether, "they drove together");
        Check.Equal(12L, Convoy.Bonus(100, 60, 60));
        game.Sim.Leave(One);
        game.Step();
        Check.Equal(Two, game.Freight.ConvoyOf(Two)!.Lead, "the next one leads");

        var run = game.Freight.Run(Two)!;
        var before = game.Money(Two);
        for (var i = 0; i < 3000 && game.Freight.Run(Two) is not null; i++)
        {
            (yours.X, yours.Y) = game.Freight.Target(run);
            yours.Speed = 0;
            game.Freight.Tick(new SimContext(game.Sim));
        }
        game.Step();
        Check.That(game.Money(Two) > before, "paid");
        Check.That(game.Events.OfType<FreightDelivered>().Single().Bonus > 0, "with a convoy bonus");
    }

    [Test]
    public static void ARunIsHandedOverOnlyCloseByAndTheSharesNeverExceedThePrice()
    {
        var game = new Game();
        game.Do(new AcceptFreightCommand(One, 0));
        var price = game.Freight.Run(One)!.Offer.Pay;
        var mine = game.TruckFor(One, FreightSystem.DepotX, FreightSystem.DepotY);
        var yours = game.TruckFor(Two, FreightSystem.DepotX + 200, FreightSystem.DepotY);
        game.Do(new HandOverFreightCommand(One, Two));
        Check.That(game.Freight.Run(Two) is null, "too far");
        (yours.X, yours.Y) = (mine.X + 6, mine.Y);
        var money = game.Money(One);
        game.Do(new HandOverFreightCommand(One, Two));
        Check.That(game.Freight.Run(One) is null && game.Freight.Run(Two) is { Leg: 1 }, "handed over");
        Check.Equal(price, game.Money(One) - money + game.Freight.Run(Two)!.PriceLeft);
    }
}

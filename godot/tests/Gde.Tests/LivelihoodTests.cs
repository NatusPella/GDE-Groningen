using Gde.Core;
using Gde.Economy;
using Gde.Vehicles;

namespace Gde.Tests;

public static class LivelihoodTests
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
        public readonly List<IEvent> Events = [];

        public Game()
        {
            Economy = EconomyModule.AddTo(Sim, EconomyCatalog.Load(Path.Combine(Root(), "data-src", "economy")));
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
        public void Give(PlayerId p, long amount)
        {
            Sim.Publish(new SharedReward([p], amount, Texts.Sale));
            Step();
        }
    }

    [Test]
    public static void HomesOpenWithTheStoryAndFurnitureNeverOverlaps()
    {
        var game = new Game();
        game.Give(One, 2000);
        game.Do(new ChooseHomeCommand(One, HomeSystem.Farm));
        Check.Equal(HomeSystem.Flat, game.Economy.Home.Active(One), "locked");
        game.Economy.Home.StepDone = (p, step) => p == One && step == "A1";
        game.Do(new ChooseHomeCommand(One, HomeSystem.Farm));
        Check.Equal(HomeSystem.Farm, game.Economy.Home.Active(One));
        Check.Equal(HomeSystem.Flat, game.Economy.Home.Active(Two), "per player");

        var before = game.Money(One);
        game.Do(new BuyFurnitureCommand(One, "lamp"));
        game.Do(new BuyFurnitureCommand(One, "plant"));
        Check.Equal(before - 24, game.Money(One));
        var lamp = game.Economy.Home.SpotOf(One, "lamp")!;
        game.Do(new PlaceFurnitureCommand(One, "plant", lamp));
        Check.That(game.Economy.Home.SpotOf(One, "plant") != lamp, "two pieces on one spot");

        var save = game.Sim.Save();
        var other = new Game();
        other.Sim.Load(save);
        other.Economy.Home.StepDone = (_, _) => true;
        Check.Equal(lamp, other.Economy.Home.SpotOf(One, "lamp"));
        Check.Equal(HomeSystem.Farm, other.Economy.Home.Active(One));
    }

    [Test]
    public static void TradeMovesGoodsAndMoneyOnce()
    {
        var game = new Game();
        game.Give(One, 100);
        game.Give(Two, 100);
        var food = game.Economy.Catalog.Items.Values.First(i => i.Kind == "food" && i.Price <= 50);
        game.Do(new BuyCommand(One, food.Shops[0], food.Id, TakeAway: true));
        game.Do(new OfferTradeCommand(One, Two, TradeSystem.FoodPrefix + food.Id, 1, 7));
        var offer = game.Economy.Trade.Offers.Single();
        game.Do(new AcceptTradeCommand(One, offer.Id));
        Check.Equal(1, game.Economy.Trade.Offers.Count, "the seller cannot take their own offer");
        var (seller, buyer) = (game.Money(One), game.Money(Two));
        game.Do(new AcceptTradeCommand(Two, offer.Id));
        game.Do(new AcceptTradeCommand(Two, offer.Id));
        Check.Equal(seller + 7, game.Money(One));
        Check.Equal(buyer - 7, game.Money(Two));
        Check.Equal(0, game.Economy.Shop.Food(One, food.Id));
        Check.Equal(1, game.Economy.Shop.Food(Two, food.Id));

        game.Do(new OfferTradeCommand(Two, One, TradeSystem.FoodPrefix + food.Id, 1, 1));
        game.Sim.Leave(Two);
        game.Step();
        Check.Equal(0, game.Economy.Trade.Offers.Count, "leaving takes the offer along");
    }

    [Test]
    public static void DrivingTheFieldFinishesThePaidTask()
    {
        var game = new Game();
        game.Give(One, 1000);
        var catalog = VehicleCatalog.Parse(File.ReadAllText(Path.Combine(Root(), "data-src", "vehicles", "vehicles.json")));
        var vehicles = new VehicleSystem(catalog, new EmptyVehicleWorld(), game.Economy.Wallet);
        var field = game.Economy.Catalog.Farm.StartField;
        var spot = new FieldSpot(0, 0, field.Ha);
        var drive = new FarmDriveSystem(game.Economy.Farm, vehicles, id => id == field.Id ? spot : null);
        game.Sim.Add(vehicles);
        game.Sim.Add(drive);
        game.Do(new StartFarmTaskCommand(One, field.Id, FarmTask.Plough));
        var tractor = vehicles.Vehicles.Single(v => v.Spec.Id == FarmDriveSystem.Tractor);
        game.Do(new MoveCommand(One, tractor.Position, 0));
        game.Do(new EnterVehicle(One, tractor.Id));
        tractor = vehicles.Find(tractor.Id)!;
        var work = drive.Of(One)!;
        // with the lift up nothing happens
        (tractor.X, tractor.Y, tractor.Speed) = (0, 0, 5);
        drive.Tick(new SimContext(game.Sim));
        Check.Equal(0, work.Count);
        game.Do(new ToggleImplement(One, false));
        Check.That(tractor.Lowered && !tractor.Pto, "lift down");
        for (var row = 0; row < work.Rows; row++)
        for (var i = 0; i < FarmDriveSystem.Along; i++)
        {
            (tractor.X, tractor.Y) = (-spot.Side / 2 + (i + 0.5) * spot.Side / FarmDriveSystem.Along, -spot.Side / 2 + (row + 0.5) * spot.Side / work.Rows);
            tractor.Speed = 5;
            drive.Tick(new SimContext(game.Sim));
        }
        game.Step();
        Check.Equal(FieldPhase.Ploughed, game.Economy.Farm.Phase(One, field.Id, game.Sim.TickCount));
    }

    [Test]
    public static void ImplementBreaksWhenDrivenFlatOutAndIsRepairedStandingStill()
    {
        var game = new Game();
        game.Give(One, 1000);
        var catalog = VehicleCatalog.Parse(File.ReadAllText(Path.Combine(Root(), "data-src", "vehicles", "vehicles.json")));
        var vehicles = new VehicleSystem(catalog, new EmptyVehicleWorld(), game.Economy.Wallet);
        var field = game.Economy.Catalog.Farm.StartField;
        var drive = new FarmDriveSystem(game.Economy.Farm, vehicles, id => id == field.Id ? new FieldSpot(0, 0, field.Ha) : null);
        game.Sim.Add(vehicles);
        game.Sim.Add(drive);
        game.Do(new StartFarmTaskCommand(One, field.Id, FarmTask.Plough));
        var tractor = vehicles.Vehicles.Single(v => v.Spec.Id == FarmDriveSystem.Tractor);
        game.Do(new MoveCommand(One, tractor.Position, 0));
        game.Do(new EnterVehicle(One, tractor.Id));
        game.Do(new ToggleImplement(One, false));
        tractor = vehicles.Find(tractor.Id)!;
        for (var i = 0; i < 30 * (FarmDriveSystem.BreakSeconds + 1); i++)
        {
            tractor.Speed = FarmDriveSystem.BreakSpeed + 0.5;
            drive.Tick(new SimContext(game.Sim));
        }
        Check.That(tractor.ImplementBroken && tractor.Work == 1 + (int)FarmTask.Plough, "broke flat out, the plough stays on");
        tractor.Lowered = false;
        for (var i = 0; i < 30 * (FarmDriveSystem.RepairSeconds + 1); i++)
        {
            tractor.Speed = 0;
            drive.Tick(new SimContext(game.Sim));
        }
        Check.That(!tractor.ImplementBroken, "repaired standing still with the lift up");
    }

    [Test]
    public static void AFreightRunLoadsDrivesAndPays()
    {
        var game = new Game();
        var catalog = VehicleCatalog.Parse(File.ReadAllText(Path.Combine(Root(), "data-src", "vehicles", "vehicles.json")));
        var vehicles = new VehicleSystem(catalog, new EmptyVehicleWorld(), game.Economy.Wallet);
        var places = new[] { new FreightPlace(new TextKey("a"), 100, 3000), new FreightPlace(new TextKey("b"), 2000, 900) };
        var freight = new FreightSystem(game.Economy.Career, game.Economy.Wallet, vehicles, places);
        game.Sim.Add(vehicles);
        game.Sim.Add(freight);
        Check.That(freight.Board(One).SequenceEqual(freight.Board(One)), "the board stands still");
        game.Do(new AcceptFreightCommand(One, 0));
        var run = freight.Run(One)!;
        var truck = vehicles.Vehicles.Single(v => v.Spec.Family == VehicleFamily.Truck);
        game.Do(new MoveCommand(One, truck.Position, 0));
        game.Do(new EnterVehicle(One, truck.Id));
        truck = vehicles.Find(truck.Id)!;
        var before = game.Money(One);
        for (var guard = 0; guard < 3000 && freight.Run(One) is not null; guard++)
        {
            (truck.X, truck.Y) = freight.Target(run);
            truck.Speed = 0;
            freight.Tick(new SimContext(game.Sim));
        }
        game.Step();
        Check.That(freight.Run(One) is null, "delivered");
        Check.Equal(1, freight.Delivered(One));
        Check.That(game.Money(One) > before, "paid");
        Check.Equal(0L, FreightSystem.Bonus(100, 10, 60), "too short together");
        Check.Equal(12L, FreightSystem.Bonus(100, 60, 60), "all the way together");
    }

    [Test]
    public static void CareerFilmsShowOncePerPlayer()
    {
        var game = new Game();
        game.Sim.Publish(new CareerLevelUp(One, "landbouw", 2, new TextKey("x")));
        game.Step();
        Check.Equal("rank:landbouw:2", game.Economy.Moments.Next(One));
        Check.Equal(null, game.Economy.Moments.Next(Two));
        game.Do(new SeenMomentCommand(One, "rank:landbouw:2"));
        game.Sim.Publish(new CareerLevelUp(One, "landbouw", 2, new TextKey("x")));
        game.Step();
        Check.Equal(null, game.Economy.Moments.Next(One));
    }

    [Test]
    public static void EveryCareerFilmHasItsLines()
    {
        var moments = System.Text.Json.JsonSerializer.Deserialize<Dictionary<string, string[]>>(File.ReadAllText(Path.Combine(Root(), "data-src", "economy", "moments.json")))!;
        var texts = RulesSource.Texts().Select(t => t.Key).ToHashSet();
        foreach (var trade in CareerMomentSystem.Staged)
            Check.That(moments.ContainsKey("debut." + trade) && moments.ContainsKey("rank." + trade), trade);
        foreach (var (id, speakers) in moments)
            for (var i = 0; i < speakers.Length; i++)
                Check.That(texts.Contains($"eco.career.{id}.{i}") && texts.Contains(speakers[i]), $"{id} line {i}");
    }
}

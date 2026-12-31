using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Environment;
using Gde.Transit;
using Gde.World;

namespace Gde.Tests;

public static class TransitRailTests
{
    private sealed class Clock : IClock
    {
        public int Day { get; set; } = Enumerable.Range(1, 7).First(d => TrainTimetable.TypeOfDay(d) == DayType.Weekday);
        public double DaySeconds { get; set; }
        public double Hour => DayClock.ToHour(DaySeconds);
    }

    private sealed class Wallet : IWallet
    {
        public long Money = 20;
        public long Balance(PlayerId player) => Money;
        public void Earn(PlayerId player, long amount, TextKey reason, SimContext context) => Money += amount;
        public bool TrySpend(PlayerId player, long amount, TextKey reason, SimContext context)
        {
            if (amount > Money) return false;
            Money -= amount;
            return true;
        }
    }

    private const int Noon = 43200;
    private static readonly PlayerId One = new(1), Two = new(2);

    // A --- 2 km --- crossing --- 2 km --- B, one train leaving A at noon
    private static TrainPlan Straight()
    {
        var rails = new RailData();
        rails.Pieces.Add(new RailPiece([new Point(-100, 0), new Point(2000, 0)], false));
        rails.Pieces.Add(new RailPiece([new Point(2000, 0), new Point(4100, 0)], false));
        rails.Stations["A"] = new Point(0, 0);
        rails.Stations["B"] = new Point(4000, 0);
        rails.Crossings.Add(new CrossingSite(2000, 1, 0, [new CrossingRoad(2000, 1, Math.PI / 2, 6, "normal", false, -2, 2)]));
        var timetable = TrainTimetable.Parse("""
            {"v":1,"stations":[{"naam":"A","code":"a"},{"naam":"B","code":"b"}],"bestemmingen":["B"],"lijnen":["Stoptrein B"],
             "rit":{"werk":{"0":[[NOON,"1","1",0,0,NOON,2]],"1":[[LATER,"1","1",0,0,LATER,1]]},"za":{},"zo":{}}}
            """.Replace("NOON", $"{Noon}").Replace("LATER", $"{Noon + 600}"));
        return TrainPlan.Build(rails, timetable, """{"portals":{},"outside":{},"origins":{},"junctions":[]}""");
    }

    [Test]
    public static void LoweredArmsAreSolidAndOneDrivenOffStaysOff()
    {
        var plan = Straight();
        ((List<CrossingSite>)plan.Crossings)[0] = new CrossingSite(2000, 0, 0, [new CrossingRoad(2000, 0, Math.PI / 2, 6, "normal", false, -3, 3)]);
        var sim = new Simulation();
        var trains = new TrainSystem(plan, new Clock(), new Wallet()) { HoldClosed = true };
        sim.Add(trains);
        var found = new Gde.Vehicles.Obstacle[8];
        var arms = new int[8];
        Check.Equal(0, trains.Booms(2000, -6, 6, found, arms), "open arms stop nobody");
        for (var i = 0; i < 12 / Simulation.TickSeconds; i++) sim.Step();
        var lowered = trains.Booms(2000, 0, 12, found, arms);
        Check.Equal(2, lowered, "an arm on each approach");
        trains.SnapBoom(arms[0]);
        Check.Equal(1, trains.Booms(2000, 0, 12, found, arms), "the one driven off is gone");
    }

    private sealed class Game
    {
        public readonly Simulation Sim = new();
        public readonly Clock Clock = new();
        public readonly Wallet Wallet = new();
        public readonly TrainPlan Plan = Straight();
        public readonly TrainSystem Trains;
        public readonly List<IEvent> Events = [];

        public Game()
        {
            Trains = new TrainSystem(Plan, Clock, Wallet);
            Sim.Add(Trains);
            Sim.Join(One, "een").Position = new WorldPos(0, 3);
            Clock.DaySeconds = TrainPlan.RealSeconds(Noon) - 5;
        }

        public Player Player => Sim.Find(One)!;

        public void Run(double seconds, bool clock = true)
        {
            for (var i = 0; i < Math.Max(1, (int)Math.Round(seconds / Simulation.TickSeconds)); i++)
            {
                Sim.Step();
                Events.AddRange(Sim.LastEvents);
                if (clock) Clock.DaySeconds += Simulation.TickSeconds;
            }
        }

        public void Board(PlayerId player, int destination = 1)
        {
            Sim.Enqueue(new BoardTrainCommand(player, new TrainId(DayType.Weekday, 0, 0), destination));
            Run(Simulation.TickSeconds);
        }
    }

    // the free line runs beside the timetabled track of Straight, so both cross the road at x = 2000
    private static FreeLine Open() => new("Stoptrein vrij", new Route([(0.0, 0.0), (4000.0, 0.0)]), [("A", 0), ("B", 4000)]);

    // a second of the day at which free train 0 does what is asked, away from the timetabled one at noon
    private static double When(Func<AmbientState, bool> doing)
    {
        var line = new AmbientLine("Stoptrein vrij", [0, 4000]);
        for (var t = 0.0; t < DayClock.DaySeconds; t += 0.25)
            if (Math.Abs(t - TrainPlan.RealSeconds(Noon)) > 90 && doing(line.At(0, t))) return t;
        throw new InvalidOperationException("the free train never does that");
    }

    private static (Game Game, TrainView Train) Roaming(Func<AmbientState, bool> doing)
    {
        var game = new Game();
        game.Trains.Roam([Open()]);
        game.Clock.DaySeconds = When(doing);
        var state = new AmbientLine("Stoptrein vrij", [0, 4000]).At(0, game.Clock.DaySeconds);
        game.Player.Position = new WorldPos(state.Along, 30);
        game.Run(Simulation.TickSeconds, clock: false);
        var train = game.Trains.Trains.ToArray().Single(t => t.Free && t.Id.Call == 0);
        return (game, train);
    }

    [Test]
    public static void AFreeTrainIsThereForWhoIsNearAndClosesTheCrossing()
    {
        var (game, train) = Roaming(s => s is { Speed: > 15, Direction: 1 } && s.Along is > 1850 and < 1900);
        Check.That(game.Trains.BoardableNear(train.Position) is null, "nobody rides along");
        game.Run(TrainSystem.BoomDelay + TrainSystem.BoomDown);
        Check.That(game.Trains.Crossing(0).StopTraffic, "open for a free train");
        Check.That(((Gde.Traffic.ILevelCrossings)game.Trains).Closed(0), "the traffic drives on");
        game.Player.Position = new WorldPos(9000, 9000);
        game.Run(Simulation.TickSeconds);
        Check.That(!game.Trains.Trains.ToArray().Any(t => t.Free), "there with nobody near");
    }

    [Test]
    public static void ALoweredBoomIsAWall()
    {
        var (game, _) = Roaming(s => s is { Speed: > 15, Direction: 1 } && s.Along is > 1700 and < 1750);
        game.Run(TrainSystem.BoomDelay + TrainSystem.BoomDown + 1);
        Span<Gde.Vehicles.Obstacle> found = stackalloc Gde.Vehicles.Obstacle[8];
        Span<int> arms = stackalloc int[8];
        var count = game.Trains.Booms(2000, -5, 8, found, arms);
        Check.That(count > 0, "no boom in the way");
    }

    [Test]
    public static void AStandingFreeTrainCanBeTakenAndStaysTakenAfterALoad()
    {
        var (game, train) = Roaming(s => s is { Speed: 0, HaltLeft: > 20 } && s.Along < 1);
        game.Player.Position = train.Leg.Path.At(train.Along + train.Leg.HalfLength).Position;
        Check.That(game.Trains.CabNear(game.Player.Position) == train.Id, "no cab");
        game.Sim.Enqueue(new DriveTrainCommand(One, train.Id));
        game.Run(Simulation.TickSeconds);
        Check.That(game.Trains.Driving(One) is not null, "not driving");
        var saved = game.Trains.Save();
        var other = new TrainSystem(game.Plan, game.Clock);
        other.Roam([Open()]);
        other.Load(JsonNode.Parse(saved.ToJsonString())!);
        Check.That(other.Driving(One) is not null, "the ride is lost");
    }

    [Test]
    public static void ASecondPlayerRidesAlongAsConductorOfADrivenTrain()
    {
        var (game, train) = Roaming(s => s is { Speed: 0, HaltLeft: > 20 } && s.Along < 1);
        var two = new PlayerId(2);
        game.Sim.Join(two, "twee");
        game.Player.Position = train.Leg.Path.At(train.Along + train.Leg.HalfLength).Position;
        game.Sim.Enqueue(new DriveTrainCommand(One, train.Id));
        game.Run(Simulation.TickSeconds, clock: false);
        var crew = new TrainCrewSystem(game.Trains, game.Wallet);
        game.Sim.Add(crew);
        game.Sim.Find(two)!.Position = game.Player.Position;
        game.Sim.Enqueue(new BoardTrainCommand(two, train.Id));
        game.Run(Simulation.TickSeconds * 3, clock: false);
        var ride = game.Trains.Rider(two)!.Train;
        Check.That(crew.ConductorOf(ride) == two, "conductor");
        TrainView driven = default;
        foreach (var t in game.Trains.Trains)
            if (t.Id == ride) driven = t;
        var cars = TrainInterior.Train(driven.Leg);
        var seated = cars.SelectMany((car, c) => TrainInterior.Passengers(car, TrainInterior.Seed(driven.Id, c), TrainInterior.FillOf(driven.Leg))
            .Where(p => p.Seated).Select(p => (Car: c, p.Index))).Take(TrainCrewSystem.Goal).ToList();
        var before = game.Wallet.Money;
        foreach (var (car, index) in seated) game.Sim.Enqueue(new CheckTicketCommand(two, car, index));
        game.Run(Simulation.TickSeconds * 3, clock: false);
        // the test purse is one for everybody
        Check.Equal(before + TrainCrewSystem.Pay + TrainCrewSystem.DriverShare, game.Wallet.Money, "pay of the conductor and share of the driver");
    }

    [Test]
    public static void AMovingTrainThrowsACarAndHurtsAWalker()
    {
        var (game, train) = Roaming(s => s is { Speed: > 15, Direction: 1 } && s.Along is > 500 and < 1000);
        var catalog = VehicleTests.Catalog();
        var vehicles = new Gde.Vehicles.VehicleSystem(catalog, new VehicleTests.TestWorld());
        var walkers = new Gde.Pedestrians.PedestrianSystem(new Gde.Pedestrians.WalkNetwork(new NavGraph()), new Gde.Pedestrians.PedestrianEnvironment());
        game.Sim.Add(vehicles);
        game.Sim.Add(new TrainContactSystem(game.Trains, vehicles, walkers, (_, _) => 0));
        var front = train.Along + train.Leg.HalfLength;
        var car = vehicles.Spawn("mug", front + 30, 0.3);
        game.Player.Position = new WorldPos(front + 60, -0.2);
        game.Run(6);
        Check.That(car.Health < 100 && Math.Abs(car.Y) > 1.45, $"car {car.Health} at {car.Y}");
        Check.That(game.Events.OfType<Gde.Combat.DamagePlayer>().Count() == 1 && Math.Abs(game.Player.Position.Y) > 1.45, "walker");
    }

    [Test]
    public static void ScheduledTrainStandsAtNoonAndPullsAway()
    {
        var game = new Game();
        game.Run(1);
        var train = game.Trains.Trains[0];
        Check.That(train is { Boardable: true, Station: 0, Speed: 0 } && Math.Abs(train.Position.X) < 1, $"{train.Position}");
        game.Run(14);
        train = game.Trains.Trains[0];
        Check.That(!train.AtStation && train.Speed > 0 && train.Position.X > 20 && train.Heading == 0, $"{train.Position} {train.Speed}");
        game.Run(40);
        Check.Equal(0, game.Trains.Trains.ToArray().Count(t => t.Station == 0), "gone from A");
    }

    [Test]
    public static void RideTakesThePlayerToTheDestinationOverTheCrossing()
    {
        var game = new Game();
        game.Run(1);
        game.Board(One);
        Check.Equal(20 - TrainSystem.Fare(4000), game.Wallet.Money);
        var closed = false;
        for (var i = 0; i < 400 && game.Trains.Rider(One) is not null; i++)
        {
            game.Run(1);
            var crossing = game.Trains.Crossing(0);
            if (Math.Abs(game.Player.Position.X - 2000) < 25 && game.Trains.Rider(One) is not null)
            {
                closed = true;
                Check.That(crossing is { Warning: true, Boom: 1 }, $"crossing open under the train: {crossing.Boom}");
            }
        }
        Check.That(closed, "never passed the crossing");
        Check.That(game.Events.OfType<TrainAlighted>().Single().Station == 1, "station");
        Check.That(Math.Abs(game.Player.Position.X - 4000) < 1 && Math.Abs(game.Player.Position.Y - 4) < 0.1, $"{game.Player.Position}");
        game.Run(30);
        Check.That(!game.Trains.Crossing(0).StopTraffic, "crossing stays shut");
    }

    [Test]
    public static void SkipWaitsForEveryoneAboard()
    {
        var game = new Game();
        game.Sim.Join(Two, "twee").Position = new WorldPos(10, 3);
        game.Run(1);
        game.Board(One);
        game.Board(Two);
        game.Run(30);
        var before = game.Player.Position.X;
        game.Sim.Enqueue(new SkipRideCommand(One));
        game.Run(1);
        Check.That(game.Player.Position.X - before < 60, "one passenger moved the train for both");
        game.Sim.Enqueue(new SkipRideCommand(Two));
        game.Run(1);
        Check.That(game.Player.Position.X > 3800, $"{game.Player.Position.X}");
        Check.Equal(game.Player.Position, game.Sim.Find(Two)!.Position);
    }

    [Test]
    public static void RefusalsAndLeavingAndDroppingOut()
    {
        var game = new Game();
        game.Run(1);
        game.Player.Position = new WorldPos(0, 200);
        game.Board(One);
        Check.That(game.Trains.Rider(One) is null, "boarded from afar");
        game.Player.Position = new WorldPos(0, 3);
        game.Wallet.Money = 1;
        game.Board(One);
        Check.That(game.Trains.Rider(One) is null && game.Wallet.Money == 1, "boarded without money");
        game.Wallet.Money = 20;
        game.Board(One);
        game.Sim.Enqueue(new LeaveTrainCommand(One));
        game.Run(0.1);
        Check.That(game.Trains.Rider(One) is null && game.Player.Position.X < 1, "did not get off at the platform");
        game.Board(One);
        game.Run(60);
        game.Sim.Leave(One);
        game.Run(0.2);
        Check.That(game.Trains.Rider(One) is null && Math.Abs(game.Player.Position.X) < 1, $"left on the track at {game.Player.Position.X}");
    }

    [Test]
    public static void RideSurvivesSaving()
    {
        var game = new Game();
        game.Run(1);
        game.Board(One);
        game.Run(60);
        var saved = JsonNode.Parse(game.Trains.Save().ToJsonString())!;
        var copy = new Game();
        copy.Trains.Load(saved);
        copy.Clock.DaySeconds = game.Clock.DaySeconds;
        game.Run(5);
        copy.Run(5);
        Check.Equal(game.Player.Position, copy.Player.Position);
        Check.Equal(game.Trains.Rider(One), copy.Trains.Rider(One));
    }

    [Test]
    public static void TrainsDoNotAllocatePerTick()
    {
        var game = new Game();
        game.Run(1);
        game.Board(One);
        game.Run(40);
        var context = new SimContext(game.Sim);
        Check.Equal(0L, Check.Allocated(() => game.Trains.Tick(context)));
    }

    [Test]
    public static void RightHandTrackIsPreferred()
    {
        // two tracks side by side with a switch at both ends; y runs south
        var network = new RailNetwork(
        [
            new RailPiece([new(0, 0), new(20, 0), new(40, -2), new(60, -4), new(940, -4), new(960, -2), new(980, 0), new(1000, 0)], false),
            new RailPiece([new(20, 0), new(40, 0), new(960, 0), new(980, 0)], false),
        ], [new Point(0, 0), new Point(1000, 0)]);
        var east = network.Find(network.Platforms(0), network.Platforms(1))!;
        var west = network.Find(network.Platforms(1), network.Platforms(0))!;
        Check.That(east.All(p => p.Y > -1) && west.Any(p => p.Y < -3), "trains run on the left");
    }

    [Test]
    public static void EveryRunOfTheTimetableLiesOnTheTrackOfTheProvince()
    {
        var rails = RailData.Load(Check.World());
        var root = TransitTests.Root();
        var plan = TrainPlan.Build(rails, TrainTimetable.Load(Gde.World.SharedData.File(root, "trainschedule.json")),
            File.ReadAllText(Path.Combine(root, "godot", "data-src", "transit", "network.json")));
        Check.Equal("", string.Join("; ", plan.Problems));
        foreach (var type in Enum.GetValues<DayType>()) Check.Equal(plan.Timetable.Runs(type).Count, plan.Legs(type).Count, $"{type}");
        Check.That(rails.Crossings.Count > 150, $"{rails.Crossings.Count} crossings");

        var cells = rails.Pieces.SelectMany(p => p.Points.Zip(p.Points.Skip(1))).SelectMany(s =>
        {
            var steps = (int)(Math.Sqrt(Math.Pow(s.Second.X - s.First.X, 2) + Math.Pow(s.Second.Y - s.First.Y, 2)) / 10) + 1;
            return Enumerable.Range(0, steps + 1).Select(i => Cell(s.First.X + (s.Second.X - s.First.X) * i / steps, s.First.Y + (s.Second.Y - s.First.Y) * i / steps));
        }).ToHashSet();
        foreach (var leg in plan.Legs(DayType.Weekday))
        {
            for (var s = 0.0; s < leg.Path.Length; s += 25)
            {
                var p = leg.Path.At(s).Position;
                var (x, y) = Cell(p.X, p.Y);
                var near = false;
                for (var dx = -1; dx <= 1; dx++)
                for (var dy = -1; dy <= 1; dy++) near |= cells.Contains((x + dx, y + dy));
                Check.That(near, $"{leg.Number} leaves the track at {p}");
            }
            for (var i = 1; i < leg.Calls.Length; i++) Check.That(leg.Calls[i].Along > leg.Calls[i - 1].Along && leg.Calls[i].Depart >= leg.Calls[i - 1].Depart, $"{leg.Number} call {i}");
        }
        var delfzijl = plan.Stations.Single(s => s.Name == "Delfzijl");
        var long_ = plan.Legs(DayType.Weekday).First(l => l.Calls[0].Station >= 0 && plan.Stations[l.Calls[0].Station] == delfzijl && plan.Stations[l.Calls[^1].Station].Name == "Groningen");
        Check.That(long_.Path.Length is > 34_000 and < 42_000, $"Delfzijl - Groningen {long_.Path.Length:0} m");

        static (int, int) Cell(double x, double y) => ((int)Math.Floor(x / 20), (int)Math.Floor(y / 20));
    }

    [Test]
    public static void BusPassengersRideAndGetOffAtAStop()
    {
        var clock = new Clock { DaySeconds = 1 };
        var line = new ServiceLine("b", "7", new Route([(0, 0), (1000, 0), (2000, 0)]), [0, 1000, 2000]);
        var buses = new BusSystem([line], clock);
        var sim = new Simulation();
        sim.Add(buses);
        sim.Join(One, "een").Position = new WorldPos(0, 4);
        Check.Equal(3, buses.Stops.Count);
        var near = new BusView[4];
        Check.Equal(1, buses.Near(new WorldPos(0, 0), 100, near));
        void Run(double seconds)
        {
            for (var i = 0; i < seconds / Simulation.TickSeconds; i++)
            {
                sim.Step();
                clock.DaySeconds += Simulation.TickSeconds;
            }
        }
        sim.Enqueue(new BoardBusCommand(One, near[0].Id));
        Run(30);
        Check.That(buses.Riding(One) is not null && sim.Find(One)!.Position.X > 100, "did not ride along");
        sim.Enqueue(new LeaveBusCommand(One));
        Run(1);
        Check.That(buses.Riding(One) is not null, "got off between stops");
        var copy = new BusSystem([line], clock);
        copy.Load(JsonNode.Parse(buses.Save().ToJsonString())!);
        Check.Equal(buses.Riding(One), copy.Riding(One));
        var context = new SimContext(sim);
        Check.Equal(0L, Check.Allocated(() => buses.Tick(context)));
        Run(110);
        var at = sim.Find(One)!.Position;
        Check.That(buses.Riding(One) is null && Math.Abs(at.X - 1000) < 1 && Math.Abs(at.Y - 3) < 0.1, $"{at}");
    }

    [Test]
    public static void BusStopsOfTheProvinceHavePlaceNames()
    {
        var world = Check.World();
        var lines = ServiceLine.LoadBusLines(File.ReadAllText(Path.Combine(world, "provincie-bus.json")));
        var buses = new BusSystem(lines, new Clock { DaySeconds = 700 }, File.ReadAllText(Path.Combine(world, "index.json")));
        Check.That(lines.Count > 100 && buses.Stops.Count > 1000 && buses.Stops.All(s => s.Place.Length > 0), $"{lines.Count} lines {buses.Stops.Count} stops");
        var near = new BusView[64];
        Check.That(buses.Near(new WorldPos(0, 0), 3000, near) > 0, "no bus in the city");
    }

    [Test]
    public static void ATakenTrainIsDrivenWithTheLever()
    {
        var game = new Game();
        game.Run(1);
        game.Sim.Enqueue(new DriveTrainCommand(One, new TrainId(DayType.Weekday, 0, 0)));
        game.Run(Simulation.TickSeconds * 2);
        Check.That(game.Events.OfType<TrainTaken>().Any() && game.Events.OfType<Gde.Story.StoryWanted>().Any(), "taken and wanted");
        game.Run(20);
        Check.Equal(0.0, game.Trains.Driving(One)!.Value, "stands without power");
        game.Sim.Enqueue(new ThrottleCommand(One, 4));
        game.Run(20);
        Check.That(game.Trains.Driving(One) > 10 && game.Player.Position.X > 100, "moves");
        game.Sim.Enqueue(new LeaveTrainCommand(One));
        game.Run(Simulation.TickSeconds * 2);
        Check.That(game.Trains.Driving(One) is not null, "no stepping out at speed");
        var copy = new TrainSystem(game.Plan, game.Clock, game.Wallet);
        copy.Load(game.Trains.Save());
        Check.That(Math.Abs(copy.Driving(One)!.Value - game.Trains.Driving(One)!.Value) < 0.01, "saved");
        game.Sim.Enqueue(new ThrottleCommand(One, -3));
        game.Run(30);
        game.Sim.Enqueue(new LeaveTrainCommand(One));
        game.Run(Simulation.TickSeconds * 2);
        Check.That(game.Trains.Driving(One) is null && game.Trains.Rider(One) is null, "out");
    }

    [Test]
    public static void TheDeadMansSwitchBrakesAndASignOfLifeHoldsItOff()
    {
        var game = new Game();
        var crew = new TrainCrewSystem(game.Trains, game.Wallet);
        game.Trains.EmergencyBrake = crew.Braking;
        game.Sim.Add(crew);
        game.Run(1);
        game.Sim.Enqueue(new DriveTrainCommand(One, new TrainId(DayType.Weekday, 0, 0)));
        game.Run(Simulation.TickSeconds * 2);
        game.Sim.Enqueue(new ThrottleCommand(One, 4));
        game.Run(12);
        game.Sim.Enqueue(new ThrottleCommand(One, 0));
        game.Run(TrainCrewSystem.AskAfter - 4);
        game.Sim.Enqueue(new AcknowledgeCabCommand(One));
        game.Run(8);
        Check.That(!game.Events.OfType<VigilanceAsked>().Any(), "asked too soon");
        game.Sim.Enqueue(new ThrottleCommand(One, 4));
        game.Run(TrainCrewSystem.AskAfter + 2);
        Check.That(game.Events.OfType<VigilanceAsked>().Any(), "not asked");
        game.Run(TrainCrewSystem.Grace);
        Check.That(game.Events.OfType<VigilanceBraked>().Any(), "not braked");
        var copy = new TrainCrewSystem(game.Trains, game.Wallet);
        copy.Load(JsonNode.Parse(crew.Save()!.ToJsonString())!);
        Check.Equal(crew.Braking(One), copy.Braking(One), "saved");
    }

    [Test]
    public static void TheConductorsRoundIsPaidOnceAndOnlyToTheFirstChecker()
    {
        var game = new Game();
        var crew = new TrainCrewSystem(game.Trains, game.Wallet);
        game.Sim.Add(crew);
        game.Sim.Join(Two, "twee").Position = new WorldPos(0, 3);
        game.Run(1);
        game.Board(One);
        game.Board(Two);
        TrainView train = default;
        foreach (var t in game.Trains.Trains)
            if (t.Id == game.Trains.Rider(One)!.Train) train = t;
        var cars = TrainInterior.Train(train.Leg);
        var seated = cars.SelectMany((car, c) => TrainInterior.Passengers(car, TrainInterior.Seed(train.Id, c), TrainInterior.FillOf(train.Leg))
            .Where(p => p.Seated).Select(p => (Car: c, p.Index))).Take(TrainCrewSystem.Goal).ToList();
        Check.Equal(TrainCrewSystem.Goal, seated.Count, "travellers");
        var before = game.Wallet.Money;
        game.Sim.Enqueue(new CheckTicketCommand(One, seated[0].Car, seated[0].Index));
        game.Sim.Enqueue(new CheckTicketCommand(Two, seated[1].Car, seated[1].Index));
        game.Run(Simulation.TickSeconds);
        Check.Equal(0, crew.Done(Two), "a second conductor");
        foreach (var (car, index) in seated) game.Sim.Enqueue(new CheckTicketCommand(One, car, index));
        game.Run(Simulation.TickSeconds * 2);
        Check.Equal(before + TrainCrewSystem.Pay, game.Wallet.Money, "pay");
        Check.That(crew.Resting(One), "no rest");
    }

    [Test]
    public static void ATripFromTheMachinePaysAndMoves()
    {
        var game = new Game();
        var tickets = new TicketSystem(game.Plan, game.Clock, game.Wallet, _ => false);
        game.Sim.Add(tickets);
        game.Player.Position = tickets.Spots[0];
        Check.Equal(0, tickets.Near(game.Player.Position), "machine");
        var offer = tickets.Offers(0).Single();
        game.Sim.Enqueue(new BuyTripCommand(One, 0, offer.Station));
        game.Run(Simulation.TickSeconds);
        Check.Equal(20 - offer.Fare, game.Wallet.Money, "fare");
        Check.That(offer.Minutes is >= 2 and < 30, $"{offer.Minutes} minutes for four kilometres");
        Check.That(game.Events.OfType<TicketTrip>().Any() && game.Player.Position.X > 3900, "not moved");
    }
}

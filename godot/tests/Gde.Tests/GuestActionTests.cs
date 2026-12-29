using Gde.Core;
using Gde.Interiors;
using Gde.Economy;
using Gde.Linked;
using Gde.Linked.Menu;
using Gde.Linked.Craft;
using Gde.Linked.Phone;
using Gde.Linked.Multiplayer;
using Gde.Net;
using Gde.Traffic;
using Gde.Transit;

namespace Gde.Tests;

/// <summary>A guest of a session does what E does: the host sees what is near, and decides about every command.</summary>
public static class GuestActionTests
{
    /// <summary>A host with the whole game and one guest, over a link in memory.</summary>
    internal sealed class Table
    {
        public readonly GameSession Game = Open();
        public readonly HostSession Host;
        public readonly ClientSession Client;
        private readonly MemoryLink _link = new();
        private readonly List<IEvent> _events = [];

        public Table()
        {
            // as LanGame does on both sides
            Game.Simulation.Add(new SocialSystem(Game.Economy.Wallet));
            Game.Simulation.Add(Lobby);
            Game.Simulation.Add(new TogetherSystem(Game));
            var info = new HandshakeInfo("test");
            Host = new HostSession(Game.Simulation, Replication.Create(Game, () => Host!.LocalPlayer), new HostOptions(info) { MoveSpeed = double.PositiveInfinity, Shares = static key => key is not ("traffic" or "pedestrians") });
            Host.JoinLocal("Gastvrouw");
            var guest = Mine = Open();
            guest.Simulation.Add(new SocialSystem(guest.Economy.Wallet));
            guest.Simulation.Add(new LobbySystem());
            guest.Simulation.Add(new TogetherSystem(guest));
            Host.Accept(_link.B);
            Client = new ClientSession(_link.A, Replication.Create(guest), new ClientOptions(info) { Name = "Gast" });
            Run(1);
            Check.That(Client.Status == ClientStatus.Joined, $"not connected: {Client.Status}");
        }

        public PlayerId Guest => Client.Player;
        public readonly LobbySystem Lobby = new();
        /// <summary>The guest's own copy of the game, filled as LanGame and Main do it.</summary>
        public GameSession Mine = null!;
        public GuestMirror? Mirror;

        private void MirrorStep()
        {
            Mirror ??= new GuestMirror(Mine, Client.View, () => Client.Player);
            if (Client.TryTakeState(out var shared))
            {
                Mine.Simulation.Load(shared);
                Mirror.Apply();
            }
            Mirror.Step();
        }

        private static GameSession Open() =>
            new(Check.World(), Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "../../../../../data-src")), Path.GetTempPath());

        public void Run(double seconds)
        {
            for (var t = 0.0; t < seconds; t += Simulation.TickSeconds) Tick();
        }

        private void Tick()
        {
            _link.Advance(Simulation.TickSeconds);
            Host.Step();
            Game.AfterStep();
            Client.Update(Simulation.TickSeconds);
            Client.DrainEvents(_events);
            MirrorStep();
        }

        public void Walk(WorldPos to)
        {
            Client.Submit(new MoveCommand(Guest, to, 0));
            Run(0.3);
        }

        public NearBy Near => Client.View.TrySample(SectionKeys.Status, Guest.Value, out _, out var to, out _)
            ? StatusSection.Read(to).Near : throw new Exception("no status for the guest");

        /// <summary>Waits until the host's picture for the guest has what is wanted.</summary>
        public bool Until(Func<NearBy, bool> wanted, Action? before = null, double seconds = 5)
        {
            for (var t = 0.0; t < seconds; t += Simulation.TickSeconds)
            {
                before?.Invoke();
                Tick();
                if (wanted(Near)) return true;
            }
            return false;
        }

        public int Count<T>(Func<T, bool> wanted) where T : IEvent => _events.OfType<T>().Count(wanted);

        public T? Last<T>(Func<T, bool> wanted) where T : class, IEvent => _events.OfType<T>().LastOrDefault(wanted);

        public bool Heard<T>(Func<T, bool> wanted) where T : IEvent => _events.OfType<T>().Any(wanted);
    }

    [Test]
    public static void HostAndGuestOnOtherFloorsDoNotShareARoom()
    {
        var table = new Table();
        var (host, guest) = (new PlayerId(1), table.Guest);
        var near = new List<long>();
        table.Game.InteriorSurroundings.Buildings.Near(0, 0, near);
        var building = near.First(id => table.Game.InteriorSurroundings.Plan(id) is not null);
        var door = table.Game.InteriorSurroundings.Plan(building)!.Door;
        table.Game.Simulation.Enqueue(new SetDoorAccess(host, true, true));
        table.Client.Submit(new SetDoorAccess(guest, true, true));
        table.Game.Simulation.Enqueue(new MoveCommand(host, door, 0));
        table.Walk(door);
        table.Game.Simulation.Enqueue(new EnterBuilding(host, building));
        table.Client.Submit(new EnterBuilding(guest, building));
        table.Run(0.5);
        Check.Equal(building, table.Game.Interiors.InsideOf(guest), "the guest is in");
        Check.That(table.Game.SameSpace(host, guest) && table.Mine.SameSpace(host, guest), "downstairs together");

        table.Client.Submit(new SetFloor(guest, 1));
        table.Run(0.5);
        Check.That(!table.Game.SameSpace(host, guest), "the host sees the guest upstairs from below");
        Check.Equal(1, table.Mine.Interiors.LevelOf(guest), "the guest knows its own floor");
        Check.That(!table.Mine.SameSpace(guest, host), "the guest sees the host from upstairs");

        table.Game.Simulation.Enqueue(new SetFloor(host, 1));
        table.Run(0.5);
        Check.That(table.Game.SameSpace(host, guest) && table.Mine.SameSpace(host, guest), "both upstairs");

        table.Client.Submit(new LeaveBuilding(guest));
        table.Run(0.5);
        Check.That(!table.Mine.SameSpace(host, guest), "the guest in the street, the host still upstairs");
    }

    [Test]
    public static void GuestVisitsTheHostsHomeOnInvitationOnly()
    {
        var table = new Table();
        var (host, guest) = (new PlayerId(1), table.Guest);
        var rooms = table.Game.HomeRooms;
        Check.That(!rooms.MayEnter(guest, host.Value), "not without being asked");

        table.Game.Simulation.Enqueue(new InviteHomeCommand(host, guest));
        table.Run(0.5);
        Check.That(table.Heard<HomeInvited>(e => e.Player == guest && e.From == host), "the guest hears nothing");
        Check.That(table.Mine.HomeRooms.MayEnter(guest, host.Value), "the guest's screen knows it may come");

        var taken = new HomeRoomSystem();
        taken.Load(System.Text.Json.Nodes.JsonNode.Parse(rooms.Save()!.ToJsonString())!);
        Check.That(taken.MayEnter(guest, host.Value), "another player takes over: the invitation stands");

        table.Game.Simulation.Enqueue(new HomeStand(host, "home:toren", 4, 5, 0, 0));
        table.Run(0.5);
        Check.That(!table.Game.SameSpace(host, guest), "one at home, the other in the street");
        table.Client.Submit(new HomeStand(guest, "home:toren", 2, 3, 1, 0));
        table.Run(0.5);
        Check.That(table.Game.SameSpace(host, guest), "in one room");

        table.Game.Simulation.Leave(guest);
        table.Game.Simulation.Step();
        Check.That(!rooms.MayEnter(guest, host.Value), "the invitation goes with the player");
    }

    [Test]
    public static void GuestVisitsTheHostsSafehouse()
    {
        var table = new Table();
        var (host, guest) = (new PlayerId(1), table.Guest);
        var room = "home:" + HomeRoomSystem.SafeRoom + table.Game.PlaceCatalog.Safehouses[0].Area;
        table.Game.Simulation.Enqueue(new InviteHomeCommand(host, guest));
        table.Game.Simulation.Enqueue(new HomeStand(host, room, 4, 5, 0, 0));
        table.Run(0.5);
        table.Client.Submit(new HomeStand(guest, room, 2, 3, 1, 0));
        table.Run(0.5);
        Check.That(table.Game.SameSpace(host, guest) && table.Mine.SameSpace(host, guest), "both in the safehouse");
    }

    [Test]
    public static void GuestShopsAndTheHostPaysFromTheGuest()
    {
        var table = new Table();
        var wallet = table.Game.Economy.Wallet;
        var (own, hosts) = (wallet.Balance(table.Guest), wallet.Balance(new PlayerId(1)));
        table.Client.Submit(new BuyCommand(table.Guest, "fietsen", "stadsfiets"));
        table.Run(0.5);
        Check.That(wallet.Balance(table.Guest) < own, "the guest paid nothing");
        Check.That(wallet.Balance(new PlayerId(1)) == hosts, "the host paid for the guest");
        Check.That(table.Game.Vehicles.Vehicles.Any(v => v.Spec.Id == "stadsfiets"), "no bike");
    }

    [Test]
    public static void GuestTakesACarFromTheTraffic()
    {
        var table = new Table();
        table.Walk(new WorldPos(213, 10));
        table.Run(20);
        // any car standing still, at a light or in a queue: walk up to it
        // a car that pulls away before the command is there is not handed over: then try the next one
        for (var attempt = 0; attempt < 5 && !table.Heard<TrafficCarTaken>(e => e.Player == table.Guest); attempt++)
        {
            var found = table.Until(n => n.Car is not null, () =>
            {
                foreach (var car in table.Game.Traffic.Vehicles)
                {
                    if (car.Kind != VehicleKind.Car || car.Speed > TrafficSystem.TakeSpeed) continue;
                    table.Client.Submit(new MoveCommand(table.Guest, car.Position, 0));
                    break;
                }
            }, 60);
            Check.That(found, "no car in reach");
            table.Client.Submit(new TakeTrafficCar(table.Guest, table.Near.Car!.Value));
            table.Run(1);
        }
        Check.That(table.Heard<TrafficCarTaken>(e => e.Player == table.Guest), "the host did not hand over the car");
    }

    [Test]
    public static void GuestKnowsItsRentedBoat()
    {
        var table = new Table();
        var sites = table.Game.PlaceCatalog.Sites;
        var hired = false;
        for (var i = 0; !hired; i++)
        {
            var site = sites[i];
            if (site.Kind is not (Gde.Places.SiteKind.BoatRental or Gde.Places.SiteKind.Marina)) continue;
            table.Walk(new WorldPos(site.X, site.Y));
            table.Client.Submit(new RentBoatCommand(table.Guest, "kano"));
            table.Run(0.5);
            hired = table.Game.Leisure.RentedBoat(table.Guest) is not null;
        }
        // the shared state goes out once a second
        table.Run(2.5);
        Check.That(table.Mine.Leisure.RentedBoat(table.Guest) == table.Game.Leisure.RentedBoat(table.Guest), "the guest does not know its boat");
        Check.That(table.Mine.Vehicles.Find(table.Mine.Leisure.RentedBoat(table.Guest)!.Value) is not null, "the guest's screen does not see the boat");
    }

    [Test]
    public static void GuestDrivesATrainFromTheCab()
    {
        var table = new Table();
        var trains = table.Game.Trains!;
                var found = false;
        for (var i = 0; i < 2000 && !found; i++)
        {
            table.Run(1);
            var list = trains.Trains.ToArray();
            for (var k = 0; k < list.Length && !found; k++)
            {
                if (!list[k].Boardable || list[k].Ridden) continue;
                table.Walk(list[k].Leg.Path.At(list[k].Along + list[k].Leg.HalfLength).Position);
                found = trains.CabNear(table.Game.Simulation.Find(table.Guest)!.Position) is not null;
            }
        }
        Check.That(found, "no cab to step into");
        table.Client.Submit(new DriveTrainCommand(table.Guest, trains.CabNear(table.Game.Simulation.Find(table.Guest)!.Position)!.Value));
        table.Run(1);
        table.Client.Submit(new ThrottleCommand(table.Guest, 1));
        table.Run(6);
        Check.That(trains.Driving(table.Guest) is > 0, "the train does not move for the guest");
        // what the cab's readout is made of, in the guest's own copy
        var mine = table.Mine.Trains!;
        Check.That(mine.Driving(table.Guest) is > 0 && mine.TryCab(table.Guest, out _, out _, out _), "the guest has no cab readout");
    }

    [Test]
    public static void GuestTakesOverABusLine()
    {
        var table = new Table();
        var buses = table.Game.Buses!;
        var near = new BusView[64];
        BusView? waiting = null;
        for (var i = 0; i < 2000 && waiting is null; i++)
        {
            var count = buses.Near(new WorldPos(0, 0), 50_000, near);
            for (var k = 0; k < count && waiting is null; k++)
                if (near[k].AtStop && near[k].Stop > 0 && near[k].Stop < near[k].Line.Stops.Count - 1) waiting = near[k];
            if (waiting is null) table.Run(1);
        }
        Check.That(waiting is not null, "no bus at a stop");
        table.Walk(waiting!.Value.Position);
        table.Client.Submit(new StartLineShift(table.Guest, waiting.Value.Id));
        table.Run(1);
        Check.That(table.Game.LineShifts!.Status(table.Guest) is not null, "the host gave the guest no run");
        Check.That(table.Mine.LineShifts!.Status(table.Guest) is not null, "the guest does not know its own run");
        Check.That(table.Mine.Buses!.Find(waiting.Value.Id) is null, "the guest still sees the bus that was taken over");
    }

    [Test]
    public static void GuestBoardsABusAtItsStopAndStaysAboard()
    {
        var table = new Table();
        var buses = table.Game.Buses!;
        BusView? waiting = null;
        for (var i = 0; i < 2000 && waiting is null; i++)
        {
            var near = new BusView[64];
            var count = buses.Near(new WorldPos(0, 0), 50_000, near);
            for (var k = 0; k < count && waiting is null; k++)
                if (near[k].AtStop) waiting = near[k];
            if (waiting is null) table.Run(1);
        }
        Check.That(waiting is not null, "no bus at a stop");
        table.Walk(waiting!.Value.Position);
        Check.That(table.Until(n => n.Bus is not null), "the host sees no bus for the guest");
        table.Client.Submit(new BoardBusCommand(table.Guest, table.Near.Bus!.Value));
        table.Run(0.5);
        Check.That(buses.Riding(table.Guest) is not null && table.Near.Carried, "the guest is not aboard");
        Check.That(table.Heard<BusBoarded>(e => e.Player == table.Guest), "no event");
    }

    [Test]
    public static void GuestBoardsATrainAtThePlatform()
    {
        var table = new Table();
        var trains = table.Game.Trains!;
        TrainView? standing = null;
        for (var i = 0; i < 4000 && standing is null; i++)
        {
            foreach (var train in trains.Trains)
                if (train.Boardable) standing ??= train;
            if (standing is null) table.Run(1);
        }
        Check.That(standing is not null, "no train at a platform");
        table.Walk(standing!.Value.Position);
        Check.That(table.Until(n => n.Train is not null), "the host sees no train for the guest");
        table.Client.Submit(new BoardTrainCommand(table.Guest, table.Near.Train!.Value));
        table.Run(0.5);
        Check.That(trains.Rider(table.Guest) is not null && table.Near.Carried, "the guest is not aboard");
    }

    [Test]
    public static void GuestStrokesAnAnimalAtTheirFeet()
    {
        var table = new Table();
        // Ten Boer, among the meadows
        table.Walk(new WorldPos(8500, -6100));
        var animals = new Gde.Countryside.AnimalView[256];
        var count = 0;
        // the meadows are read in the background: game time alone does not wait for that
        for (var i = 0; i < 300 && count == 0; i++)
        {
            table.Run(1);
            count = table.Game.Countryside.CopyTo(animals);
            if (count == 0) Thread.Sleep(20);
        }
        Check.That(count > 0, $"no animals in the meadows, guest at {table.Game.Simulation.Find(table.Guest)!.Position}");
        var found = table.Until(n => n.Animal is not null, () =>
        {
            if (table.Game.Countryside.CopyTo(animals) > 0)
                table.Client.Submit(new MoveCommand(table.Guest, new WorldPos(animals[0].X, animals[0].Y), 0));
        });
        Check.That(found, "the host sees no animal for the guest");
        var near = table.Near;
        table.Client.Submit(new Gde.Activities.PetAnimal(table.Guest, new EntityId(near.Animal!.Value), near.AnimalAt));
        table.Run(0.5);
        Check.That(table.Heard<Gde.Activities.AnimalPetted>(e => e.Player == table.Guest), "the host did not stroke it for the guest");
    }

    [Test]
    public static void GuestIsAskedToHelpWithAJobAndJoins()
    {
        var table = new Table();
        table.Game.Gate.OpenEverything(new PlayerId(1));
        table.Game.Gate.OpenEverything(table.Guest);
        var job = table.Game.Economy.Catalog.Jobs.Keys.OrderBy(k => k, StringComparer.Ordinal).First();
        table.Game.Simulation.Enqueue(new StartJobCommand(new PlayerId(1), job));
        table.Run(1);
        var shift = table.Last<JobInvited>(e => e.Player == table.Guest);
        Check.That(shift is not null, "the guest was not asked");
        table.Client.Submit(new AnswerJobCommand(table.Guest, shift!.Shift, true));
        table.Run(0.5);
        Check.That(table.Heard<JobJoined>(e => e.Player == table.Guest), "the guest did not join");
    }

    [Test]
    public static void GuestLeavesPassiveModeForThemselvesOnly()
    {
        var table = new Table();
        Check.That(table.Game.Combat.View(table.Guest).Passive, "not passive at the start");
        table.Client.Submit(new Gde.Combat.PassiveCommand(table.Guest, false));
        table.Run(0.5);
        Check.That(!table.Game.Combat.View(table.Guest).Passive && table.Game.Combat.View(new PlayerId(1)).Passive, "passive mode is per player");
    }

    [Test]
    public static void GuestChoosesDifficultyAndStartHomeForThemselves()
    {
        var table = new Table();
        var profile = table.Game.Profile;
        table.Client.Submit(new SetDifficultyCommand(table.Guest, Gde.Combat.Difficulty.Ontspannen));
        table.Client.Submit(new ChooseStartHomeCommand(table.Guest, "dak"));
        table.Run(0.5);
        Check.That(profile.Chosen(table.Guest) == Gde.Combat.Difficulty.Ontspannen && profile.HomeOf(table.Guest) == "dak", "the guest's choice did not arrive");
        Check.That(profile.Chosen(new PlayerId(1)) is null && profile.HomeOf(new PlayerId(1)) == ProfileSystem.DefaultHome, "it changed the other player");
        // claiming to be somebody else does not help
        table.Client.Submit(new SetDifficultyCommand(new PlayerId(1), Gde.Combat.Difficulty.Uitdagend));
        table.Run(0.5);
        Check.That(profile.Chosen(new PlayerId(1)) is null && profile.Chosen(table.Guest) == Gde.Combat.Difficulty.Uitdagend, "chose for another player");
    }

    [Test]
    public static void GuestSeesTheirOwnPigeonAndGlider()
    {
        var table = new Table();
        var (x, y) = PigeonSystem.Spots[0];
        table.Walk(new WorldPos(x, y));
        table.Client.Submit(new PigeonMode(table.Guest, true));
        table.Run(2);
        Check.That(table.Mine.Craft.Pigeons.Of(table.Guest) is not null, "the guest has no pigeon to look through");
        table.Client.Submit(new PigeonMode(table.Guest, false));
        table.Run(2);
        Check.That(table.Mine.Craft.Pigeons.Of(table.Guest) is null, "the pigeon stayed");
        var field = table.Game.Craft.Gliders;
        table.Walk(new WorldPos(field.FieldX, field.FieldY));
        table.Client.Submit(new BoardGlider(table.Guest));
        table.Run(3);
        Check.That(table.Mine.Craft.Gliders.Of(table.Guest) is { Altitude: > 1 }, "the guest does not see the glider climb");
    }

    [Test]
    public static void GuestCallsATaxiAndSeesItComing()
    {
        var table = new Table();
        table.Client.Submit(new CallTaxi(table.Guest));
        table.Run(2);
        Check.That(table.Game.PhoneServices.TaxiIn(table.Guest) is not null, "host: no taxi");
        Check.That(table.Mine.PhoneServices.TaxiIn(table.Guest) is not null, "the phone of the guest knows nothing of the taxi");
    }

    [Test]
    public static void GuestSeesTheTrainsOfTheTimetable()
    {
        var table = new Table();
        for (var i = 0; i < 4000 && table.Game.Trains!.Trains.Length == 0; i++) table.Run(1);
        table.Run(2);
        Check.That(table.Mine.Trains!.Trains.Length > 0, "no trains on the guest");
    }

    private sealed class OneLine(WorldPos at) : ILiveBuses
    {
        public bool Covers(int line) => line == 0;

        public int Of(int line, Span<ServiceVehicle> vehicles)
        {
            vehicles[0] = new ServiceVehicle(-1, 1, at, 0, false, 0);
            return 1;
        }
    }

    [Test]
    public static void LiveBusesGoFromTheHostToTheGuest()
    {
        var table = new Table();
        table.Walk(new WorldPos(100, 100));
        table.Game.Buses!.Live = new OneLine(new WorldPos(150, 100));
        table.Run(3);
        var live = table.Mine.Buses!.Live;
        var seen = new ServiceVehicle[4];
        Check.That(live is not null && live.Covers(0) && !live.Covers(1), "the guest does not use the host's buses");
        Check.That(live!.Of(0, seen) == 1 && seen[0].Run == -1 && seen[0].Position.DistanceTo(new WorldPos(150, 100)) < 1, $"wrong bus {seen[0]}");
        table.Mirror!.Restore();
        Check.That(table.Mine.Buses.Live is null, "the own source did not come back");
    }

    [Test]
    public static void GuestSwitchesTheirOwnLampsAndSeesSpikes()
    {
        var table = new Table();
        var at = new WorldPos(213, 10);
        table.Walk(at);
        var car = table.Game.Vehicles.Spawn("mug", at.X + 1, at.Y, 0);
        table.Client.Submit(new Gde.Vehicles.EnterVehicle(table.Guest, car.Id));
        table.Client.Submit(new Gde.Vehicles.ToggleHazards(table.Guest));
        table.Client.Submit(new Gde.Vehicles.ToggleHighBeam(table.Guest));
        table.Run(2);
        Check.That(car.Hazards && car.HighBeam, "the host did not switch the guest's lamps");
        Check.That(table.Mine.Vehicles.VehicleOf(table.Guest) is { Hazards: true, HighBeam: true }, "the guest does not know the lamps");
        table.Game.Simulation.Publish(new Gde.Vehicles.SpikesDropped(new WorldPos(at.X + 40, at.Y), 0));
        table.Run(1);
        Check.That(table.Mine.Vehicles.Spikes.Count == 1, "no spike strip on the guest");
        Check.That(table.Heard<Gde.Vehicles.SpikesDropped>(_ => true), "no event");
    }

    [Test]
    public static void GuestJoinsAConvoyAndSeesTheirOwnTruckCareer()
    {
        var table = new Table();
        var host = new PlayerId(1);
        table.Game.Simulation.Enqueue(new StartConvoyCommand(host));
        table.Run(1);
        Check.That(table.Mine.Freight.Convoys.Count == 1, "the guest does not see the convoy");
        table.Client.Submit(new JoinConvoyCommand(table.Guest, host));
        table.Client.Submit(new RefreshFreightCommand(table.Guest));
        table.Run(1.5);
        Check.That(table.Game.Freight.ConvoyOf(table.Guest)?.Members.Count == 2, "the guest did not join");
        Check.That(table.Mine.Freight.ConvoyOf(table.Guest)?.Lead == host, "the guest does not know they joined");
        Check.That(table.Mine.Freight.Board(table.Guest).SequenceEqual(table.Game.Freight.Board(table.Guest)), "the guest sees another board");
    }

    [Test]
    public static void GuestSeesTheirFreightRunTradeOfferAndSideJob()
    {
        var table = new Table();
        table.Game.Gate.OpenEverything(table.Guest);
        var board = table.Game.Freight.Board(table.Guest);
        var open = Enumerable.Range(0, board.Count).Where(i => board[i].MinRank <= table.Game.Freight.Rank(table.Guest)).ToList();
        for (var tries = 0; open.Count == 0 && tries < 20; tries++)
        {
            table.Client.Submit(new RefreshFreightCommand(table.Guest));
            table.Run(0.5);
            board = table.Game.Freight.Board(table.Guest);
            open = Enumerable.Range(0, board.Count).Where(i => board[i].MinRank <= table.Game.Freight.Rank(table.Guest)).ToList();
        }
        Check.That(open.Count > 0, $"no run for rank {table.Game.Freight.Rank(table.Guest)}");
        table.Client.Submit(new AcceptFreightCommand(table.Guest, open[0]));
        table.Run(1.5);
        Check.That(table.Game.Freight.Run(table.Guest) is not null, "the host took no run for the guest");
        Check.That(table.Mine.Freight.Run(table.Guest)?.Offer == table.Game.Freight.Run(table.Guest)!.Offer, "the guest does not see the run");
        table.Client.Submit(new DropFreightCommand(table.Guest));
        table.Run(1);
        Check.That(table.Mine.Freight.Run(table.Guest) is null, "the run stayed on the guest");

        table.Game.Simulation.Enqueue(new BuyCommand(new PlayerId(1), "super", "krentenbol", TakeAway: true));
        table.Run(0.5);
        table.Game.Simulation.Enqueue(new OfferTradeCommand(new PlayerId(1), table.Guest, TradeSystem.FoodPrefix + "krentenbol", 1, 0));
        table.Run(1.5);
        Check.That(table.Game.Economy.Trade.Offers.Count == 1, $"host: no offer, {table.Game.Economy.Shop.Food(new PlayerId(1), "krentenbol")} buns");
        Check.That(table.Mine.Economy.Trade.Offers.Any(o => o.To == table.Guest), "the guest does not see the offer");

        var job = table.Game.SideJobs.Data.Jobs.Values.OrderBy(j => j.Id, StringComparer.Ordinal).First(j => table.Game.SideJobs.Closed(table.Guest, j.Id) is null);
        table.Walk(job.Start);
        table.Client.Submit(new StartJobCommand(table.Guest, job.Id));
        table.Run(2);
        Check.That(table.Game.Economy.Jobs.CurrentShift(table.Guest) is not null, "the host started no shift");
        Check.That(table.Mine.Economy.Jobs.CurrentShift(table.Guest) == table.Game.Economy.Jobs.CurrentShift(table.Guest), "the guest has no shift");
        var view = new Gde.SideJobs.SideJobView();
        Check.That(table.Mine.SideJobs.Describe(table.Guest, view) && view.Job == job.Id, "the guest has no view of the work");
    }

    [Test]
    public static void TheJobViewKeepsItsListsOnTheWire()
    {
        var view = new Gde.SideJobs.SideJobView();
        view.Dots.Add(new(new WorldPos(1, 2), new TextKey("a")));
        view.Props.Add(new(Gde.SideJobs.SideJobPropKind.Trailer, new WorldPos(3, 4), 1));
        view.Options.Add(new TextKey("b"));
        var json = System.Text.Json.JsonSerializer.Serialize(view, WorkState.Json);
        var back = System.Text.Json.JsonSerializer.Deserialize<Gde.SideJobs.SideJobView>(json, WorkState.Json)!;
        Check.Equal(1, back.Dots.Count, "dots");
        Check.Equal(1, back.Props.Count, "props");
        Check.Equal(1, back.Options.Count, "options");
        Check.Equal(3.0, back.Props[0].Where.X, "where");
    }

    [Test]
    public static void GuestHasTheirOwnAreasAndGestures()
    {
        var table = new Table();
        table.Client.Submit(new Gde.Progress.CompanionGesture(table.Guest));
        table.Run(0.5);
        Check.That(table.Heard<Gde.Progress.GestureMade>(e => e.Player == table.Guest && !e.Kiss), "no high five for the guest");
        var neighbourhood = table.Game.PlaceCatalog.AreasOf(Gde.Places.AreaLevel.Neighbourhood).ToArray()
            .First(a => table.Game.Exploration.TasksOf(a.Id).Count >= 2);
        var key = table.Game.Exploration.TasksOf(neighbourhood.Id)[0].Key.Split('/');
        var activity = key[0] == "game";
        table.Game.Simulation.Publish(activity
            ? new Gde.Activities.ActivityFinished(table.Guest, key[1], 1, 3, 1, 0, true)
            : new Gde.Activities.ItemDiscovered(table.Guest, key[0], key[1], 1, 1, 0));
        table.Run(2);
        var task = string.Join('/', key);
        Check.That(table.Game.Exploration.Done(table.Guest, task), "the host did not count it");
        Check.That(table.Mine.Exploration.Done(table.Guest, task), "the guest's areas do not know it");
        Check.That(!table.Mine.Exploration.Done(new PlayerId(1), task), "it counted for the other player");
    }

    [Test]
    public static void GuestSeesWhatTheOthersWear()
    {
        var table = new Table();
        var host = new PlayerId(1);
        table.Game.Simulation.Enqueue(new Gde.Wardrobe.ChooseHeroCommand(host, Gde.Wardrobe.Hero.Anita));
        table.Run(2);
        Check.That(table.Mine.Wardrobe.HeroOf(host) == Gde.Wardrobe.Hero.Anita, "the guest does not know who the host plays");
        Check.That(table.Mine.Wardrobe.OutfitCode(host) == table.Game.Wardrobe.OutfitCode(host), "another outfit on the guest");
    }
}

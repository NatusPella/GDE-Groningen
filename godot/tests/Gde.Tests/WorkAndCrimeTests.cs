using Gde.Combat;
using Gde.Core;
using Gde.Economy;
using Gde.Kade;
using Gde.Linked.Kade;
using Gde.Police;
using Gde.Story;
using Gde.Vehicles;
using Gde.Wardrobe;
using Gde.World;

namespace Gde.Tests;

/// <summary>Each of these follows from something a player does: a key, a command, a purchase or a shot.</summary>
public static class WorkAndCrimeTests
{
    private static readonly PlayerId One = new(1), Two = new(2);

    private static string Root()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null && !File.Exists(Path.Combine(dir.FullName, "Directory.Build.props"))) dir = dir.Parent;
        return dir?.FullName ?? throw new InvalidOperationException("godot root not found");
    }

    private static string Data(string name) => Path.Combine(Root(), "data-src", name);

    private sealed class Ground(bool water) : IVehicleWorld, IPoliceSurroundings
    {
        public int Obstacles(double x, double y, double radius, Span<Obstacle> found) => 0;
        public Gde.Vehicles.Surface SurfaceAt(double x, double y) => water ? Gde.Vehicles.Surface.Water : Gde.Vehicles.Surface.Road;
        public bool IsWater(WorldPos where) => water;
        public bool InVehicle(PlayerId player) => true;
    }

    private class Game
    {
        public readonly Simulation Sim = new(seed: 3);
        public readonly EconomyModule Economy;
        public readonly VehicleSystem Vehicles;
        public readonly PoliceSystem Police;
        public readonly List<IEvent> Events = [];

        public Game(bool water = false)
        {
            var ground = new Ground(water);
            Economy = EconomyModule.AddTo(Sim, EconomyCatalog.Load(Data("economy")));
            Vehicles = new VehicleSystem(VehicleCatalog.Parse(File.ReadAllText(Path.Combine(Data("vehicles"), "vehicles.json"))), ground, Economy.Wallet);
            Police = new PoliceSystem(Economy.Wallet, ground);
            Sim.Add(Vehicles);
            Sim.Add(Police);
            Sim.Join(One, "een");
            Sim.Join(Two, "twee").Position = new WorldPos(5000, 5000);
        }

        public void Step(int ticks = 1)
        {
            for (var i = 0; i < ticks; i++)
            {
                Sim.Step();
                Events.AddRange(Sim.LastEvents);
            }
        }

        public void Do(ICommand command)
        {
            Sim.Enqueue(command);
            Step(2);
        }

        public void Run(double seconds) => Step((int)Math.Round(seconds / Simulation.TickSeconds));

        public Vehicle Drive(string spec, double x = 0, double y = 0)
        {
            var v = Vehicles.Spawn(spec, x, y);
            Sim.Find(One)!.Position = new WorldPos(x, y);
            Do(new EnterVehicle(One, v.Id));
            Check.That(v.Driver == One, "not at the wheel");
            return v;
        }
    }

    [Test]
    public static void ShootingTheCashVanOpenDropsABagWorthAStarsMoney()
    {
        var g = new Game();
        var vans = new CashVanSystem(g.Vehicles, g.Economy.Wallet, g.Police);
        g.Sim.Add(vans);
        g.Step();
        var van = g.Vehicles.Spawn(CashVanSystem.Van, 20, 0);
        // the event a player's bullet raises (CombatSystem)
        g.Sim.Publish(new VehicleStruck(One, van.Id, 500));
        g.Step(5);
        Check.That(van.Wrecked, "the van is still whole");
        Check.Equal(1, vans.Bags);
        Check.That(g.Events.OfType<PoliceOffence>().Any(o => o.Player == One && o.Kind == Offence.CashVanBlown), "no crime for the shooter");
        Check.Equal(1, g.Police.Status(One).Stars);
        Check.Equal(0, g.Police.Status(Two).Stars);

        var before = g.Economy.Wallet.Balance(One);
        g.Sim.Find(One)!.Position = van.Position;
        g.Step(10);
        var taken = g.Events.OfType<CashBagTaken>().Single();
        Check.Equal(150L + 100 * g.Police.Status(One).Stars, taken.Amount);
        Check.Equal(before + taken.Amount, g.Economy.Wallet.Balance(One));
        Check.Equal(0, vans.Bags);
    }

    [Test]
    public static void TheCashVanDrivesInTheTrafficToBeTaken() =>
        Check.That(Enumerable.Range(0, 2_000).Any(i => TrafficRigs.Of(i).Model == CashVanSystem.Van), "no Poen Express in the traffic");

    // the composed game: the duty boat finds water at the real marinas
    [Test]
    public static void TheGameLaysADutyBoatAtAMarina()
    {
        var session = new Gde.Linked.GameSession(Check.World(), Path.Combine(Root(), "data-src"), Path.GetTempPath());
        var berth = session.CraftData.Berths.First(b => b.OnWater);
        session.Simulation.Join(One, "een").Position = new WorldPos(berth.X, berth.Y);
        for (var i = 0; i < 180; i++) session.Step();
        Check.That(session.Vehicles.Vehicles.Any(v => v.Spec.Id == KadeSystem.Boat), "no duty boat");
    }

    [Test]
    public static void AVanWreckedByNobodyIsNoCrime()
    {
        var g = new Game();
        var vans = new CashVanSystem(g.Vehicles, g.Economy.Wallet, g.Police);
        g.Sim.Add(vans);
        g.Step();
        var van = g.Vehicles.Spawn(CashVanSystem.Van, 20, 0);
        van.Wrecked = true;
        g.Sim.Publish(new VehicleWrecked(van.Id));
        g.Step(3);
        Check.Equal(1, vans.Bags);
        Check.That(!g.Events.OfType<PoliceOffence>().Any(), "a crime out of nowhere");
    }

    [Test]
    public static void ATunedMopedOverTheLimitBringsTheOffence()
    {
        var g = new Game();
        g.Sim.Add(new TunedMopedSystem(g.Vehicles));
        var v = g.Drive("snorscooter");
        // the engine upgrade of the bicycle shop, as GameSession puts it on the vehicle
        var motor = g.Economy.Catalog.Upgrades.Single(u => u.Id == "motor" && u.Class == g.Economy.Catalog.Vehicles["snorscooter"].Upgrades);
        g.Vehicles.SetBoost(v, new DriveBoost(motor.Mult["maxSpeed"], 1, 1, 1, false));
        g.Sim.Enqueue(new DriveCommand(One, 1));
        g.Run(20);
        Check.That(v.Speed > TunedMopedSystem.Legal * 1.04, $"only {v.Speed:0.0} m/s");
        Check.That(g.Events.OfType<PoliceOffence>().Any(o => o.Player == One && o.Kind == Offence.TunedMoped), "nobody cared");
    }

    [Test]
    public static void AnUntunedMopedStaysLegal()
    {
        var g = new Game();
        g.Sim.Add(new TunedMopedSystem(g.Vehicles));
        g.Drive("snorscooter");
        g.Sim.Enqueue(new DriveCommand(One, 1));
        g.Run(20);
        Check.That(!g.Events.OfType<PoliceOffence>().Any(), "offence at the legal speed");
    }

    [Test]
    public static void AWantedPlayerOnTheWaterGetsAPoliceBoat()
    {
        var g = new Game(water: true);
        g.Step();
        g.Drive("sloep");
        g.Sim.Publish(new StoryWanted(One, 2));
        g.Run(10);
        var boats = new List<PoliceUnitView>();
        for (var i = 0; i < g.Police.UnitSlots; i++)
            if (g.Police.TryGetUnit(i, out var u) && u.Kind == PoliceUnitKind.Boat) boats.Add(u);
        Check.Equal(1, boats.Count);
        Check.Equal(One, boats[0].Target);
    }

    [Test]
    public static void StartingAShiftPutsTheWorkClothesOn()
    {
        var g = new Game();
        var catalog = WardrobeCatalog.Load(Data("wardrobe"));
        var wardrobe = new WardrobeSystem(catalog, g.Economy.Wallet, () => 1);
        g.Sim.Add(wardrobe);
        g.Step();
        g.Do(new StartJobCommand(One, "taxi"));
        var worn = wardrobe.EffectiveWorn(One).Values;
        Check.That(catalog.Data.Workwear["taxi"].All(worn.Contains), "not in work clothes");
        g.Do(new StopJobCommand(One));
        Check.That(!wardrobe.EffectiveWorn(One).Values.Contains("overhemd.wit"), "still in work clothes");
    }

    [Test]
    public static void TheBoughtBlackGoesOnForTheNightAtTheMuseum()
    {
        var g = new Game();
        var content = StoryContent.Load(Data("story"));
        var story = new StorySystem(content, g.Economy.Wallet, new Facts());
        var wardrobe = new WardrobeSystem(WardrobeCatalog.Load(Data("wardrobe")), g.Economy.Wallet, () => 1);
        g.Sim.Add(story);
        g.Sim.Add(wardrobe);
        g.Sim.Add(new StoryOutfitSystem(story, wardrobe));
        g.Step();
        g.Sim.Publish(new SharedReward([One], 10_000, Gde.Economy.Texts.Sale));
        g.Step(2);
        g.Do(new BuySetCommand(One, "tammo:incognito"));
        Check.That(wardrobe.OwnsSet(One, "incognito"), "not bought");
        g.Do(new WearSetCommand(One, "tammo:stadjer"));
        g.Run(2);
        Check.Equal((string?)null, wardrobe.StoryLook(One));
        foreach (var step in content.Steps)
        {
            if (step.Id == HeistPlan.Mission) break;
            story.MarkDone(One, step.Id);
        }
        g.Run(2);
        Check.Equal("incognito", wardrobe.StoryLook(One));
        story.MarkDone(One, HeistPlan.Mission);
        g.Run(2);
        Check.Equal((string?)null, wardrobe.StoryLook(One));
    }

    private sealed class Facts : IStoryFacts
    {
        public bool Has(PlayerId player, string fact) => fact != "wanted";
    }

    [Test]
    public static void TheKadedienstIsStartedWithGAndPaysForThreeQuays()
    {
        var g = new Game(water: true);
        var route = KadeRoute.Load(Gde.World.SharedData.File(Path.Combine(Root(), ".."), "vaarnet.json"));
        var marinas = new[] { (-376.8, 456.6) };
        var kade = new KadeSystem(g.Vehicles, g.Economy.Wallet, route, marinas, (_, _) => true, g.Economy.Career);
        g.Sim.Add(kade);
        g.Sim.Find(One)!.Position = new WorldPos(-376.8, 456.6);
        g.Run(2);
        // the duty boat lies ready at the marina
        var boat = g.Vehicles.Vehicles.Single(v => v.Spec.Id == KadeSystem.Boat);
        var said = new List<string>();
        var sailing = new SailingJobSystem(g.Vehicles, g.Economy.Wallet, () => 1);
        g.Sim.Add(sailing);
        var screen = new KadeController(kade, sailing, One, g.Sim.Enqueue, (key, _) => said.Add(key.Id), _ => { }, key => key.Id);
        g.Sim.Find(One)!.Position = boat.Position;
        g.Do(new EnterVehicle(One, boat.Id));
        screen.Update();
        Check.That(said.Contains("kade.prompt"), "no prompt");
        Check.That(!screen.Press(a => a == "vehicle_interact"), "E is the rudder");
        Check.That(screen.Press(a => a == KadeController.StartAction), "G does nothing");
        g.Events.Clear();
        g.Step(2);
        var money = g.Economy.Wallet.Balance(One);
        for (var i = 0; i < KadeRoute.Quays; i++)
        {
            var leg = g.Events.OfType<KadeLeg>().Last();
            Check.Equal(i, leg.Index);
            (boat.X, boat.Y, boat.Speed) = (leg.X, leg.Y, 0);
            g.Run(KadeSystem.MooringSeconds + 1);
        }
        var end = g.Events.OfType<KadeEnded>().Single();
        Check.That(end.Sailed && end.Medal > 0, $"no medal: {end.Points}");
        Check.Equal(money + end.Earned, g.Economy.Wallet.Balance(One));
        foreach (var happened in g.Events) screen.Handle(happened);
        Check.That(said.Contains("kade.earned"), "no result on screen");
    }
}

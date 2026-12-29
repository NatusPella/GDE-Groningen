using System.Text.Json.Nodes;
using Gde.Business;
using Gde.Core;
using Gde.Economy;
using Gde.Environment;
using Gde.Net;
using Gde.Pedestrians;
using Gde.Police;
using Gde.Saving;
using Gde.Story;
using Gde.Wardrobe;

namespace Gde.Tests;

/// <summary>Faults between systems: shared events, loading, and the shared game day.</summary>
public static class CouplingTests
{
    private static readonly PlayerId One = new(1), Two = new(2), Three = new(3);

    private sealed class Probe : ISystem
    {
        public readonly List<object> Seen = [];
        public string Key => "probe";
        public void Handle(ICommand command, SimContext context) => Seen.Add(command);
        public void Tick(SimContext context) { }
        public void On(IEvent happened, SimContext context) => Seen.Add(happened);
    }

    private sealed class Counter : ISystem
    {
        public int Value;
        public string Key => "counter";
        public void Tick(SimContext context) { }
        public JsonNode Save() => new JsonObject { ["value"] = Value };
        public void Load(JsonNode data) => Value = data["value"]!.GetValue<int>();
    }

    private static string Data(string name) => Path.Combine(RulesSource.Godot, "data-src", name);

    private static EconomyModule AddEconomy(Simulation sim) => EconomyModule.AddTo(sim, EconomyCatalog.Load(Data("economy")));

    private static void Step(Simulation sim, List<IEvent>? into = null)
    {
        for (var i = 0; i < 3; i++)
        {
            sim.Step();
            into?.AddRange(sim.LastEvents);
        }
    }

    [Test]
    public static void WaitingCommandsAndEventsDoNotSurviveALoad()
    {
        var sim = new Simulation();
        var probe = new Probe();
        sim.Add(probe);
        sim.Join(One, "een");
        Step(sim);
        var save = sim.Save();
        sim.Enqueue(new MoveCommand(One, new WorldPos(5, 5), 0));
        sim.Publish(new NightPassed(1));
        sim.Load(save);
        sim.Join(One, "een");
        probe.Seen.Clear();
        Step(sim);
        Check.Equal("PlayerJoined", string.Join(",", probe.Seen.Select(s => s.GetType().Name)));
    }

    [Test]
    public static void ASystemWithoutASectionStartsFresh()
    {
        var sim = new Simulation();
        var counter = new Counter();
        var votes = new VoteSystem();
        sim.Add(counter);
        sim.Add(votes);
        foreach (var id in new[] { One, Two, Three }) sim.Join(id, "speler");
        var bare = sim.Save();
        bare["systems"] = new JsonObject();
        counter.Value = 7;
        var events = new List<IEvent>();
        sim.Enqueue(new ProposeKickCommand(One, Two));
        Step(sim, events);
        Check.That(events.OfType<VoteOpened>().Any(), "no vote to begin with");

        sim.Load(bare);
        foreach (var id in new[] { One, Two, Three }) sim.Join(id, "speler");
        Check.Equal(0, counter.Value);
        Check.Equal(0, votes.OpenCount);
        events.Clear();
        sim.Enqueue(new ProposeKickCommand(One, Two));
        Step(sim, events);
        Check.That(events.OfType<VoteOpened>().Any(), "the kick wait of the other game stayed");
    }

    [Test]
    public static void AnImportDoesNotSurviveALoad()
    {
        var sim = new Simulation();
        var imported = new ImportedGames();
        sim.Add(imported);
        sim.Join(One, "een");
        var save = sim.Save();
        sim.Enqueue(new ImportGameCommand(One, SavingSupport.Export()));
        Step(sim);
        Check.That(imported.Get(One) is not null, "nothing imported");
        sim.Load(save);
        Check.That(imported.Get(One) is null, "the import of the other game stayed");
    }

    [Test]
    public static void UnknownSectionsAreKeptAndGivenToALateSystem()
    {
        var sim = new Simulation();
        var save = sim.Save();
        save["systems"] = new JsonObject { ["counter"] = new JsonObject { ["value"] = 12 }, ["later"] = new JsonObject { ["x"] = 1 } };
        sim.Load(save);
        Check.Equal(12, sim.Save()["systems"]!["counter"]!["value"]!.GetValue<int>());
        var counter = new Counter();
        sim.Add(counter);
        Check.Equal(12, counter.Value);
        Check.Equal(1, sim.Save()["systems"]!["later"]!["x"]!.GetValue<int>());
    }

    private sealed class Town
    {
        public readonly Simulation Sim = new(seed: 5);
        public readonly EconomyModule Economy;
        public readonly PoliceSystem Police;
        public readonly List<IEvent> Events = [];

        public Town()
        {
            Economy = AddEconomy(Sim);
            Police = new PoliceSystem(Economy.Wallet);
            Sim.Add(Police);
            Sim.Join(One, "een");
            Step(Sim);
        }

        public int Stars => Police.Status(One).Stars;

        public void Happen(IEvent happened)
        {
            Sim.Publish(happened);
            Step(Sim, Events);
        }
    }

    [Test]
    public static void AWitnessReportBringsAStarThatTheEconomySees()
    {
        var town = new Town();
        town.Happen(new WitnessReported(One, CrimeKind.Assault, new WorldPos(3, 4)));
        Check.Equal(1, town.Stars);
        Check.Equal(1, town.Economy.Wallet.Stars(One));
        town.Happen(new WitnessReported(One, CrimeKind.Theft, new WorldPos(3, 4)));
        Check.Equal(1, town.Stars);
    }

    [Test]
    public static void StoryClothesAndHospitalReachThePolice()
    {
        var town = new Town();
        town.Happen(new StoryWanted(One, 3));
        Check.Equal(3, town.Stars);
        town.Happen(new Disguised(One, 1));
        Check.Equal(2, town.Stars);
        town.Happen(new Disguised(One, 1));
        Check.Equal(2, town.Stars);                       // not again within a minute
        town.Happen(new PlayerDowned(One, 2, true));
        Check.Equal(2, town.Stars);                       // by a player: the police keep looking
        town.Happen(new PlayerDowned(One, 2, false));
        Check.Equal(0, town.Stars);
        town.Happen(new StoryWanted(One, 2));
        town.Happen(new StoryWanted(One, 0));
        Check.Equal(0, town.Stars);
    }

    [Test]
    public static void ActivityPointsReachTheCareer()
    {
        var town = new Town();
        var trade = town.Economy.Catalog.Trades.Keys.Order(StringComparer.Ordinal).First();
        town.Happen(new Gde.Activities.ActivityXp(One, trade, 10));
        Check.Equal(10, town.Economy.Career.Xp(One, trade));
    }

    [Test]
    public static void ADayOfPlayClosesTheBooksAndASkippedNightDoesNot()
    {
        var sim = new Simulation();
        var economy = AddEconomy(sim);
        var business = BusinessModule.AddTo(sim, BusinessCatalog.Load(Data("business")), economy.Wallet, new EconomyLand(economy.Property));
        economy.Property.AddParcel(new ParcelDef("p-1", "w", 4, "weg", "overig"));
        // the clock comes after the economy, as in the game
        var clock = new ClockSystem();
        sim.Add(clock);
        sim.Join(One, "een");
        var events = new List<IEvent>();
        sim.Publish(new SharedReward([One], 1_000_000, Economy.Texts.Sale));
        Step(sim);
        sim.Enqueue(new BuyParcelCommand(One, "p-1"));
        sim.Enqueue(new LeaseParcelCommand(One, "p-1", true));
        Step(sim);
        var before = economy.Wallet.Balance(One);
        sim.Enqueue(new ProposeTimeSkipCommand(One, SkipKind.Sleep, 7));
        Step(sim, events);
        Check.Equal(1, clock.Nights);
        Check.Equal(1, events.OfType<NightPassed>().Count());
        Check.Equal(before, economy.Wallet.Balance(One), "sleeping paid the lease");
        for (var i = 0; i < EconomyMath.DayTicks; i++) sim.Step();
        Check.That(economy.Wallet.Balance(One) > before, "no lease for a day of play");
        Check.That(business.Daily.LastReport(One) is { Day: 1 }, "books not closed");

        sim.Load(JsonNode.Parse(sim.Save().ToJsonString())!.AsObject());
        // the night slept through, and the midnight of the day played after it
        Check.Equal(2, clock.Nights);
    }

    [Test]
    public static void ANightCountsAlsoWhenTheStoryHoldsTheDate()
    {
        var sim = new Simulation();
        var clock = new ClockSystem();
        sim.Add(clock);
        sim.Join(One, "een");
        clock.SetStoryBounds(1, 1, new SimContext(sim));
        sim.Enqueue(new ProposeTimeSkipCommand(One, SkipKind.Sleep, 7));
        Step(sim);
        Check.Equal(1, clock.Day);
        Check.Equal(1, clock.Nights);
    }

    [Test]
    public static void EveryEventNameExistsOnce()
    {
        var doubles = new[] { typeof(IEvent), typeof(PoliceSystem), typeof(VoteSystem) }
            .SelectMany(t => t.Assembly.GetTypes())
            .Where(t => !t.IsInterface && typeof(IEvent).IsAssignableFrom(t))
            .GroupBy(t => t.Name).Where(g => g.Count() > 1).Select(g => g.Key).ToList();
        Check.Equal("", string.Join(",", doubles));
    }
}

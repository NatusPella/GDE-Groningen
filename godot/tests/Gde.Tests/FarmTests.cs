using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Economy;

namespace Gde.Tests;

public static class FarmTests
{
    private static readonly PlayerId One = new(1);
    private const string Start = "zonnehoek-akker";

    private sealed class World
    {
        public readonly Simulation Sim = new(seed: 9);
        public readonly EconomyModule Economy;
        public readonly List<IEvent> Events = [];

        public World()
        {
            Economy = EconomyModule.AddTo(Sim, EconomyCatalog.Load(Path.Combine(RulesSource.Godot, "data-src", "economy")));
            Sim.Join(One, "one");
            Sim.Publish(new SharedReward([One], 100_000, Gde.Economy.Texts.Sale));
            Step();
        }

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

        public long Money => Economy.Wallet.Balance(One);
    }

    [Test]
    public static void CultivatingNeedsAnOwnMachine()
    {
        var w = new World();
        w.Do(new StartFarmTaskCommand(One, Start, FarmTask.Plough));
        w.Sim.Publish(new FarmWorkDone(One, Start, 1));
        w.Step();
        w.Do(new StartFarmTaskCommand(One, Start, FarmTask.Cultivate));
        Check.That(w.Events.OfType<Refused>().Any(r => r.Why == Gde.Economy.Texts.NoMachine), "cultivated without a machine");
        w.Do(new BuyMachineCommand(One, "cultivator"));
        Check.That(w.Economy.Farm.CanCare(One, Start, FarmTask.Cultivate, w.Sim.TickCount), "cannot cultivate");
        w.Do(new StartFarmTaskCommand(One, Start, FarmTask.Cultivate));
        w.Sim.Publish(new FarmWorkDone(One, Start, 1));
        w.Step();
        Check.That(!w.Economy.Farm.CanCare(One, Start, FarmTask.Cultivate, w.Sim.TickCount), "cultivated twice");
    }

    [Test]
    public static void OldFarmIsTakenOver()
    {
        var w = new World();
        var old = JsonNode.Parse("""
            {"v":1,"uren":100,"machines":{"ploeg":"eigen","rooier":"huur"},"schuur":{"gewas":"graan","kg":900},
             "veldVan":"zonnehoek-akker","veld":{"fase":"gezaaid","gewas":"bieten","bodem":1,"zaai":1,"mest":0,"gezaaidOp":0},
             "velden":{"wierdeakker":{"fase":"geploegd","bodem":0.5}},
             "bodemlog":{"zonnehoek-akker":{"u":0.1,"h":["graan","uien"]}},
             "contracten":{"actief":[{"id":"contract-4-graan","gewas":"graan","kg":800,"geleverd":100,"bonus":90,"deadline":150}]}}
            """)!.AsObject();
        w.Economy.Farm.Import(One, old, w.Sim.TickCount);
        var farm = w.Economy.Farm;
        Check.That(farm.OwnsMachine(One, "ploeg") && !farm.OwnsMachine(One, "rooier"), "machines");
        Check.Equal(900L, farm.ShedKg(One));
        Check.Equal(FieldPhase.Ripe, farm.Phase(One, Start, w.Sim.TickCount));
        Check.Equal(FieldPhase.Ploughed, farm.Phase(One, "wierdeakker", w.Sim.TickCount));
        Check.Equal(1, farm.Contracts(One, w.Sim.TickCount).Count());

        var bytes = w.Sim.Save().ToJsonString();
        var again = new World();
        again.Sim.Load(JsonNode.Parse(bytes)!.AsObject());
        Check.Equal(100L, again.Economy.Farm.Contracts(One, again.Sim.TickCount).Single().Delivered);

        // the delivery that fills the contract pays the bonus once
        var before = w.Money;
        w.Sim.Publish(new CropDelivered(One, 1));
        w.Step();
        Check.That(w.Money - before >= (long)(900 * 0.18) + 90, "no bonus: " + (w.Money - before));
        Check.Equal(0, farm.Contracts(One, w.Sim.TickCount).Count());
    }

    [Test]
    public static void ContractsAreTakenOnceAndThreeAtMost()
    {
        var w = new World();
        var offers = w.Economy.Farm.Offers(One, w.Sim.TickCount);
        Check.Equal(5, offers.Count);
        foreach (var o in offers) w.Do(new AcceptContractCommand(One, o.Id));
        Check.Equal(3, w.Economy.Farm.Contracts(One, w.Sim.TickCount).Count());
        w.Do(new AcceptContractCommand(One, offers[0].Id));
        Check.Equal(3, w.Economy.Farm.Contracts(One, w.Sim.TickCount).Count());
    }

    [Test]
    public static void OldCareerCountsWithoutPaying()
    {
        var w = new World();
        var before = w.Money;
        w.Economy.Career.Import(One, "landbouw", 500, 12, ["a", "b"]);
        w.Economy.Career.Import(One, "landbouw", 100, 1, []);
        Check.Equal(500, w.Economy.Career.Xp(One, "landbouw"));
        Check.Equal(12.0, w.Economy.Career.Count(One, "landbouw"));
        Check.Equal(before, w.Money);
    }
}

public static class CareerChoiceTests
{
    private static readonly PlayerId One = new(1), Two = new(2);

    private static (Simulation, EconomyModule) World()
    {
        var sim = new Simulation(seed: 1);
        var economy = EconomyModule.AddTo(sim, EconomyCatalog.Load(Path.Combine(RulesSource.Godot, "data-src", "economy")));
        sim.Join(One, "one");
        sim.Join(Two, "two");
        return (sim, economy);
    }

    private static void Run(Simulation sim)
    {
        sim.Step();
        sim.Step();
    }

    [Test]
    public static void CardComesOncePerPlayerAndWaits()
    {
        var (sim, economy) = World();
        sim.Publish(new Gde.Story.StepCompleted(One, "M11", 0));
        Run(sim);
        var card = economy.Choices.Open(One).Single();
        Check.Equal("water", card.Trade);
        Check.Equal(0, economy.Choices.Open(Two).Count);
        sim.Enqueue(new ChooseCareerCommand(One, card.Id, false));
        Run(sim);
        Check.Equal(1, economy.Choices.Open(One).Count);

        var (again, loaded) = World();
        again.Load(System.Text.Json.Nodes.JsonNode.Parse(sim.Save().ToJsonString())!.AsObject());
        again.Join(One, "one");
        again.Enqueue(new ChooseCareerCommand(One, card.Id, true));
        again.Publish(new Gde.Story.StepCompleted(One, "M11", 0));
        Run(again);
        Check.Equal(0, loaded.Choices.Open(One).Count);
        Check.That(loaded.Choices.Started(One, "water"), "not started");
    }

    [Test]
    public static void RankMomentNeedsTheRank()
    {
        var (sim, economy) = World();
        sim.Publish(new Gde.Story.StepCompleted(One, "A1", 0));
        Run(sim);
        Check.Equal(0, economy.Choices.Open(One).Count);
        foreach (var moment in CareerChoiceSystem.Moments)
            Check.That(economy.Catalog.Trades.ContainsKey(moment.Trade), moment.Trade);
    }
}

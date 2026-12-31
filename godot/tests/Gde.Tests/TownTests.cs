using Gde.Business;
using Gde.Core;
using Gde.Economy;
using Gde.Environment;
using Gde.Story;
using Gde.Town;
using Gde.Transit;

namespace Gde.Tests;

public static class TownTests
{
    private static readonly PlayerId One = new(1), Two = new(2);

    private sealed class Town
    {
        public readonly Simulation Sim = new(seed: 3);
        public readonly HashSet<(PlayerId, string)> Done = [];
        public readonly EconomyModule Economy;
        public readonly BusinessModule Business;
        public readonly CityStateSystem City;
        public readonly BeppeSystem Beppe;
        public readonly LandSystem Land;
        public readonly List<IEvent> Events = [];

        public Town()
        {
            var data = Path.Combine(RulesSource.Godot, "data-src");
            var town = TownData.Load(data);
            Economy = EconomyModule.AddTo(Sim, EconomyCatalog.Load(Path.Combine(data, "economy")));
            Business = BusinessModule.AddTo(Sim, BusinessCatalog.Load(Path.Combine(data, "business")), Economy.Wallet, new EconomyLand(Economy.Property));
            Sim.Add(City = new CityStateSystem(town, (p, step) => Done.Contains((p, step)), (_, _) => 1));
            Sim.Add(Beppe = new BeppeSystem(town, (p, step) => Done.Contains((p, step)), Economy.Wallet) { House = new WorldPos(0, 0) });
            Sim.Add(Land = new LandSystem(town, Business, Economy));
            Land.Wire();
            Sim.Join(One, "een");
            Sim.Join(Two, "twee");
        }

        public void Run(int steps = 1)
        {
            for (var i = 0; i < steps; i++)
            {
                Sim.Step();
                Events.AddRange(Sim.LastEvents);
            }
        }

        public void Do(ICommand command)
        {
            Sim.Enqueue(command);
            Run(2);
        }
    }

    [Test]
    public static void TheCityChangesPerPlayerTheNightAfterItWasAnnounced()
    {
        var town = new Town();
        var first = town.City.Changes.First(c => c.Trigger.NaStap is not null);
        town.Done.Add((One, first.Trigger.NaStap!));
        town.Run(200);
        Check.That(town.City.Announced(One, first.Id), "announced to the one who did it");
        Check.That(!town.City.Announced(Two, first.Id), "not to the other");
        Check.That(!town.City.Visible(One, first.Id), "not visible the same day");
        town.Sim.Publish(new NightPassed(1));
        town.Run(3);
        Check.That(town.City.Visible(One, first.Id), "visible after the night");
        Check.That(!town.City.Visible(Two, first.Id), "the other sees nothing");
        var saved = town.City.Save();
        var copy = new Town();
        copy.City.Load(saved);
        Check.That(copy.City.Visible(One, first.Id), "kept in the save");
        copy.City.Mirror(Two, town.City.Describe(One));
        Check.That(copy.City.Visible(Two, first.Id), "a guest gets it from the host");
    }

    [Test]
    public static void BeppeIsVisitedSoupOncePerDayAndPerPlayer()
    {
        var town = new Town();
        town.Do(new BeppeVisitCommand(One, BeppeScene.First));
        Check.Equal(0, town.Beppe.Visits(One), "closed before the first mission");
        town.Done.Add((One, BeppeRules.Unlock));
        town.Done.Add((Two, BeppeRules.Unlock));
        town.Do(new BeppeVisitCommand(One, BeppeScene.First));
        Check.Equal(1, town.Beppe.Visits(One));
        Check.Equal(BeppeScene.Visit, town.Beppe.SceneFor(One));
        Check.Equal(BeppeScene.First, town.Beppe.SceneFor(Two));
        var money = town.Economy.Wallet.Balance(One);
        town.Do(new BeppeSoupCommand(One));
        town.Do(new BeppeSoupCommand(One));
        Check.Equal(money + 10, town.Economy.Wallet.Balance(One), "one bowl a day");
        town.Done.Add((One, BeppeRules.Death));
        Check.Equal(BeppeScene.Farewell, town.Beppe.SceneFor(One));
        Check.Equal(BeppeScene.First, town.Beppe.SceneFor(Two), "Two still has a living Beppe");
        var texts = town.Beppe.Texts;
        var now = new BeppeMoment("romp", "tammo", 9, false, 3, 2);
        Check.That(BeppeRules.Script(texts, BeppeScene.Visit, BeppePhase.Alive, now).Length >= 2, "a visit has something to say");
        Check.Equal(BeppeRules.Script(texts, BeppeScene.Visit, BeppePhase.Alive, now).Length, BeppeRules.Script(texts, BeppeScene.Visit, BeppePhase.Alive, now).Length);
    }

    [Test]
    public static void WeatherIsOfTheDistrictAndTheMarketDropsWithSupply()
    {
        for (var day = 1; day < 60; day++)
        {
            var price = LandRules.PriceFactor("oldambt", "graan", day, 0, 0);
            Check.That(price is >= LandRules.LowestPrice and <= LandRules.HighestPrice, "price " + price);
            Check.That(LandRules.PriceFactor("oldambt", "graan", day, 20000, 0.3) <= price, "supply lowers the price");
        }
        var days = Enumerable.Range(1, 400).ToList();
        Check.That(days.Any(d => LandRules.On(TownEvent.Strike, "hogeland", d)) && days.Any(d => !LandRules.On(TownEvent.Strike, "hogeland", d)), "a strike comes and goes");
        var town = new Town();
        var once = town.Economy.Farm.MarketPrice!(One, "graan", 20000);
        var again = town.Economy.Farm.MarketPrice!(Two, "graan", 20000);
        Check.That(again < once, "the second load fetches less for everybody");
        var saved = town.Land.Save();
        var copy = new Town();
        copy.Land.Load(saved);
        Check.Equal(town.Land.PriceFactor("overig", "graan"), copy.Land.PriceFactor("overig", "graan"));
    }

    [Test]
    public static void SatisfactionMovesToWhatCustomersSee()
    {
        var bad = Satisfaction.Target(0.25, 0.3, 0, 0.2, 0.6);
        var good = Satisfaction.Target(1, 1, 1, 1, 1);
        Check.Equal(0.0, Math.Round(bad, 6));
        Check.Equal(100.0, Math.Round(good, 6));
        Check.That(Satisfaction.Next(Satisfaction.Start, bad) < Satisfaction.Start, "drops");
        Check.Equal(1.06, Satisfaction.Factor(100));
        Check.Equal(0.85, Satisfaction.Factor(0));
        Check.Equal(1.0, Satisfaction.Factor(80));
    }

    [Test]
    public static void ASignalStandsAtTheNextStopOrAfterAStepOfTheStretch()
    {
        PlannedCall[] calls = [new(0, 0, 0, 0, ""), new(1, 0, 0, 2500, "")];
        Check.Equal(2500.0 / 3, TrainSystem.NextSignal(calls, 2500, 0));
        Check.Equal(2500.0 / 3 * 2, TrainSystem.NextSignal(calls, 2500, 2500.0 / 3));
        Check.Equal(2500.0, TrainSystem.NextSignal(calls, 2500, 2000));
    }

    [Test]
    public static void ABlockIsTakenWhereSamplingEveryTenMetresFindsATrain()
    {
        // a long block with bends; the skipping must not miss a train that every sample would find
        var path = new Route([(0, 0), (1500, 0), (1500, 900), (400, 900), (400, 200)]);
        var random = new Random(7);
        var self = new TrainId(DayType.Weekday, 0, 0);
        for (var n = 0; n < 500; n++)
        {
            TrainView Other(int leg) => new(new TrainId(DayType.Weekday, leg, 0), null!, 0,
                new WorldPos(random.Next(-200, 1700), random.Next(-200, 1100)), 0, 0, -1, false, false);
            TrainView[] trains = [new(self, null!, 0, path.At(0).Position, 0, 0, -1, false, false), Other(1), Other(2)];
            double from = random.Next(0, 3000), to = from + random.Next(0, 2000);
            var sampled = false;
            for (var along = from; along <= to + 10; along += 10)
                sampled |= trains.Skip(1).Any(t => t.Position.DistanceTo(path.At(Math.Min(along, path.Length)).Position) <= TrainSystem.BlockMargin);
            Check.Equal(sampled, TrainSystem.BlockTaken(path, from, to, self, trains));
        }
    }

    [Test]
    public static void ChainTrucksLoadDriveAndComeBack()
    {
        Check.That(ChainTrucks.At(1200, 0, 6, 0, 1) is null, "off duty before seven");
        Check.Equal((0.0, false), ChainTrucks.At(1200, 0, 9, 0, 1)!.Value);
        Check.Equal((0.5, false), ChainTrucks.At(1200, ChainTrucks.Loading + 50, 9, 0, 1)!.Value);
        Check.Equal((0.5, true), ChainTrucks.At(1200, 2 * ChainTrucks.Loading + 150, 9, 0, 1)!.Value);
        foreach (var t in new double[] { 0, 33, 77, 140, 239 })
            Check.That(ChainTrucks.At(1200, t, 9, 1, 3) is { Along: >= 0 and <= 1 }, "on the way");
    }

    [Test]
    public static void TheEveningKeepsWhatWasDoneTogetherOnly()
    {
        var sim = new Simulation(seed: 1);
        var evening = new Gde.Linked.EveningSystem();
        sim.Add(evening);
        sim.Join(One, "een");
        sim.Publish(new Gde.SideJobs.SideJobShiftDone(1, "taxi", 1));
        sim.Step();
        sim.Step();
        Check.That(!evening.Anything, "alone is not an evening together");
        sim.Join(Two, "twee");
        sim.Publish(new Gde.Activities.ActivityFinished(Two, "discgolf", 2, 1, 1, 0, false));
        sim.Publish(new Gde.SideJobs.SideJobShiftDone(1, "taxi", 1));
        for (var i = 0; i < 3; i++) sim.Step();
        Check.Equal(2, evening.Done.Count);
        Check.Equal("twee", evening.Done[0].Winner);
        var guest = new Gde.Linked.EveningSystem();
        guest.Mirror(One, evening.Describe(One));
        Check.Equal(2, guest.Done.Count);
    }
}

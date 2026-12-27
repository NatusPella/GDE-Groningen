using Gde.Core;
using Gde.Economy;

namespace Gde.Tests;

public static class SidePayTests
{
    private static readonly PlayerId One = new(1), Two = new(2);

    private sealed class Game
    {
        public readonly Simulation Sim = new(seed: 3);
        public readonly EconomyModule Economy;
        public readonly List<IEvent> Events = [];

        public Game()
        {
            var dir = Path.Combine(RulesSource.Godot, "data-src", "economy");
            Economy = EconomyModule.AddTo(Sim, EconomyCatalog.Load(dir));
            Sim.Join(One, "een");
            Sim.Join(Two, "twee");
            Step(2);
        }

        public void Step(int ticks = 3)
        {
            for (var i = 0; i < ticks; i++)
            {
                Sim.Step();
                Events.AddRange(Sim.LastEvents);
            }
        }

        public void Do(ICommand command) { Sim.Enqueue(command); Step(); }

        public int Start(string job)
        {
            Do(new StartJobCommand(One, job));
            return Economy.Jobs.CurrentShift(One)!.Value;
        }

        public long Round(JobRoundCompleted round)
        {
            var before = Economy.Wallet.Balance(One);
            Sim.Publish(round);
            Step();
            return Economy.Wallet.Balance(One) - before;
        }
    }

    [Test]
    public static void ReputationAndNightWorkStayInsideTheCap()
    {
        var game = new Game();
        game.Economy.Jobs.Reputation = _ => 1.15;
        var shift = game.Start("taxi");
        // 100 x 1.5 x 1.25 (night) x 1.15
        Check.Equal(216L, game.Round(new JobRoundCompleted(shift, 100, 0, false, Factor: 1.25)));
        game.Economy.Jobs.Reputation = _ => 4;
        Check.Equal(450L, game.Round(new JobRoundCompleted(shift, 100, 0, false)), "three times the raw job");
    }

    [Test]
    public static void TempoIsAShareOfThePayAndAnEventPaysMore()
    {
        var game = new Game();
        var shift = game.Start("taxi");
        // 150, plus 15 percent of it
        Check.Equal(173L, game.Round(new JobRoundCompleted(shift, 100, 0, false, TempoShare: 0.15)));
        var tiny = new Game();
        Check.Equal(3L, tiny.Round(new JobRoundCompleted(tiny.Start("taxi"), 1, 0, false, TempoShare: 0.08)), "at least one euro");
        var feast = new Game();
        feast.Economy.Career.EventFactor = _ => 1.15;
        Check.Equal(173L, feast.Round(new JobRoundCompleted(feast.Start("taxi"), 100, 0, false)));
    }

    [Test]
    public static void SubsidyIsBoughtOnceAndPaysFivePercent()
    {
        var game = new Game();
        game.Economy.Wallet.Earn(One, 1000, new TextKey("t"), new SimContext(game.Sim));
        var before = game.Economy.Wallet.Balance(One);
        game.Do(new BuyPolicyCommand(One, PolicySystem.Subsidy));
        game.Do(new BuyPolicyCommand(One, PolicySystem.Subsidy));
        Check.Equal(before - 350, game.Economy.Wallet.Balance(One));
        Check.That(!game.Economy.Policy.Has(Two, PolicySystem.Subsidy), "per player");
        Check.Equal(158L, game.Round(new JobRoundCompleted(game.Start("taxi"), 100, 0, false)));
    }

    [Test]
    public static void AnAccidentCostsTenEuroTimesTheCount()
    {
        var game = new Game();
        var shift = game.Start("taxi");
        var before = game.Economy.Wallet.Balance(One);
        game.Sim.Publish(new JobAccident(shift, One, 20));
        game.Step();
        Check.Equal(before - Math.Min(20, before), game.Economy.Wallet.Balance(One));
    }
}

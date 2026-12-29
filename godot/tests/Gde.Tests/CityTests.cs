using Gde.Core;
using Gde.Economy;
using Gde.Pedestrians;
using Gde.Police;
using Gde.World;

namespace Gde.Tests;

public static class CityTests
{
    private static readonly PlayerId One = new(1), Two = new(2);
    private const string Station = "bu:BU00140008";

    private sealed class Wallet : IWallet
    {
        public readonly Dictionary<PlayerId, long> Money = [];
        public long Balance(PlayerId player) => Money.GetValueOrDefault(player);
        public void Earn(PlayerId player, long amount, TextKey reason, SimContext context) => Money[player] = Balance(player) + amount;
        public bool TrySpend(PlayerId player, long amount, TextKey reason, SimContext context)
        {
            if (Balance(player) < amount) return false;
            Money[player] = Balance(player) - amount;
            return true;
        }
    }

    private sealed class Street : IMuggingSurroundings
    {
        public string? Where = Station;
        public double Night { get; set; } = 1;
        public bool Free = true, Walled;
        public string? Area(WorldPos where) => Where;
        public bool CanBeMugged(PlayerId player) => Free;
        public bool Clear(WorldPos from, WorldPos to) => !Walled;
    }

    private sealed class Game
    {
        public readonly Wallet Wallet = new();
        public readonly Street Street = new();
        public readonly MuggingSystem Muggings;
        public readonly Core.Simulation Sim = new(11);
        public readonly List<IEvent> Events = [];

        public Game(int players = 1)
        {
            Muggings = new MuggingSystem(Wallet, Street);
            Sim.Add(Muggings);
            for (var i = 1; i <= players; i++)
            {
                Sim.Join(new PlayerId(i), "speler " + i);
                Wallet.Money[new PlayerId(i)] = 1000;
                Sim.Find(new PlayerId(i))!.Position = new WorldPos(i * 500, 0);
            }
        }

        public void Run(double seconds, Action? each = null)
        {
            for (var i = 0; i < (int)Math.Round(seconds / Core.Simulation.TickSeconds); i++)
            {
                each?.Invoke();
                Sim.Step();
                Events.AddRange(Sim.LastEvents);
            }
        }

        /// <summary>The player runs after their thief.</summary>
        public void Chase(PlayerId player, double speed)
        {
            var p = Sim.Find(player)!;
            var thief = Events.OfType<ThiefSeen>().LastOrDefault(t => t.Player == player);
            if (thief is null) return;
            var (dx, dy) = (thief.Where.X - p.Position.X, thief.Where.Y - p.Position.Y);
            var d = Math.Sqrt(dx * dx + dy * dy);
            var step = Math.Min(d, speed * Core.Simulation.TickSeconds);
            if (d > 0) p.Position = new WorldPos(p.Position.X + dx / d * step, p.Position.Y + dy / d * step);
        }
    }

    [Test]
    public static void ThiefTakesAShareAndRunningHimDownBringsItBack()
    {
        var game = new Game();
        game.Muggings.Force(One);
        for (var t = 0; t < 30 * 8 && !game.Events.OfType<WalletSnatched>().Any(); t++) game.Run(Core.Simulation.TickSeconds);
        Check.Equal(200L, game.Events.OfType<WalletSnatched>().Single().Amount, "a fifth");
        Check.Equal(800L, game.Wallet.Balance(One));
        // two seconds to react, then run
        game.Run(2);
        game.Run(25, () => game.Chase(One, Gde.Moves.Stance.RunSpeed));
        Check.That(game.Events.OfType<WalletReturned>().Any(), "a runner catches up");
        Check.Equal(1000L, game.Wallet.Balance(One));
        Check.That(!game.Muggings.Chasing(One), "over");
    }

    [Test]
    public static void StandingStillLosesTheWalletForGood()
    {
        var game = new Game(2);
        game.Muggings.Force(One);
        game.Run(40);
        Check.That(game.Events.OfType<WalletGone>().Any(), "gone");
        Check.Equal(800L, game.Wallet.Balance(One));
        Check.Equal(1000L, game.Wallet.Balance(Two), "the other player keeps theirs");
    }

    [Test]
    public static void NoThiefByDayOrWhenBusyAndALeaverGetsTheMoneyBack()
    {
        var game = new Game();
        game.Street.Night = 0;
        game.Run(1800);
        Check.That(!game.Events.OfType<WalletSnatched>().Any(), "not by day");
        game.Street.Night = 1;
        game.Street.Free = false;
        game.Run(1800);
        Check.That(!game.Events.OfType<WalletSnatched>().Any(), "not while busy");
        game.Street.Free = true;
        game.Street.Walled = true;
        game.Muggings.Force(One);
        game.Run(8);
        Check.That(!game.Events.OfType<WalletSnatched>().Any(), "no thief through a wall");
        game.Street.Walled = false;
        game.Muggings.Force(One);
        game.Run(8);
        game.Sim.Leave(One);
        game.Run(1);
        Check.Equal(1000L, game.Wallet.Balance(One), "leaving costs nothing");
    }

    [Test]
    public static void AtNightInARiskyStreetItHappensByItselfAfterAWarning()
    {
        var game = new Game();
        game.Run(3000);
        Check.That(game.Events.OfType<MuggingWarned>().Count() == 1, "warned once per night");
        Check.That(game.Events.OfType<WalletSnatched>().Any(), "sooner or later");
    }

    [Test]
    public static void SaveDuringAChaseKeepsTheMoneyAndAConqueredQuarterIsSafe()
    {
        var game = new Game();
        game.Sim.Publish(new AreaConquered(One, Station));
        game.Muggings.Force(One);
        game.Run(8);
        var saved = game.Muggings.Save()!;
        var other = new Game();
        other.Wallet.Money[One] = game.Wallet.Balance(One);
        other.Muggings.Load(saved);
        other.Run(3000);
        Check.Equal(1000L, other.Wallet.Balance(One), "the money in flight comes back and no new thief in a conquered quarter");
        Check.That(other.Muggings.Conquered(One, Station), "conquered is saved");
    }

    private sealed class Day : IPedestrianEnvironment
    {
        public bool Mayor;
        public double Hour => 14;
        int IPedestrianEnvironment.Day => 1;
        public double Wetness => 0;
        public SkyKind Sky => SkyKind.Dry;
        public bool Conquered(PlayerId player, WorldPos where) => Mayor;
    }

    [Test]
    public static void GreetingIsAnsweredByTheNearestWalker()
    {
        var index = WorldIndex.Open(Check.World());
        var graph = NavGraph.Load(Check.World());
        var day = new Day();
        var walkers = new PedestrianSystem(new WalkNetwork(graph), day, new PedestrianConfig { Vignettes = false });
        var sim = new Core.Simulation(5);
        sim.Add(walkers);
        sim.Join(One, "speler");
        for (var i = 0; i < 60; i++) sim.Step();
        var views = new PedestrianView[512];
        var count = walkers.CopyTo(views, sim.TickCount);
        Check.That(count > 0 && index.Tiles.Count > 0, "somebody walks");
        sim.Find(One)!.Position = new WorldPos(views[0].X + 1.5, views[0].Y);
        sim.Enqueue(new GreetCommand(One));
        sim.Step();
        var answered = sim.LastEvents.OfType<PlayerGreeted>().ToList();
        Check.That(answered is [{ Answered: true }], "answered");
        count = walkers.CopyTo(views, sim.TickCount);
        // a greeting or a bit of small talk (praatterug.js); which one depends on the dice and so on the world
        Check.That(views.Take(count).Any(v => v.Line is { } line && (line.Id.StartsWith("ped.greet.") || line.Id.StartsWith("ped.chat."))), "with a greeting");

        day.Mayor = true;
        var mayor = false;
        for (var i = 0; i < 40 && !mayor; i++)
        {
            for (var t = 0; t < 90; t++) sim.Step();
            count = walkers.CopyTo(views, sim.TickCount);
            var next = views.Take(count).FirstOrDefault(v => v.Mood == Mood.Walk && v.Line is null);
            sim.Find(One)!.Position = new WorldPos(next.X + 1, next.Y);
            sim.Enqueue(new GreetCommand(One));
            sim.Step();
            mayor = walkers.CopyTo(views, sim.TickCount) is var n && views.Take(n).Any(v => v.Line is { } said && said.Id.StartsWith("ped.mayor."));
        }
        Check.That(mayor, "in a conquered quarter somebody greets the mayor");

        sim.Find(One)!.Position = new WorldPos(90000, 90000);
        sim.Enqueue(new GreetCommand(One));
        sim.Step();
        Check.That(sim.LastEvents.OfType<PlayerGreeted>().Single().Answered == false, "nobody there");
    }
}

using Gde.Core;
using Gde.Police;
using Gde.Traffic;
using Gde.World;

namespace Gde.Tests;

public static class TrafficLawTests
{
    private const Access All = Access.Foot | Access.Bike | Access.Car | Access.Bus;

    private static void Lay(NavGraph graph, params (double X, double Y)[] points)
    {
        for (var i = 1; i < points.Length; i++)
        {
            var (a, b) = (new NavNode(points[i - 1].X, points[i - 1].Y), new NavNode(points[i].X, points[i].Y));
            var length = Math.Sqrt((b.X - a.X) * (b.X - a.X) + (b.Y - a.Y) * (b.Y - a.Y));
            graph.AddEdge(a, b, length, 8, All);
            graph.AddEdge(b, a, length, 8, All);
        }
    }

    [Test]
    public static void ClosureShutsTheStretchForVehiclesOnly()
    {
        var graph = new NavGraph();
        Lay(graph, (0, 0), (10, 2), (20, 0));
        Lay(graph, (20, 0), (40, 0));
        Lay(graph, (0, 0), (0, 20), (20, 20), (20, 0));
        var closures = new RoadClosures([new RoadClosure("x", 0.4, 0.3, 20, 0, [])]);
        Check.Equal(1, closures.Apply(graph));
        foreach (var edge in graph.Edges)
        {
            var (a, b) = (graph.Nodes[edge.From], graph.Nodes[edge.To]);
            var onStretch = a.Y is 0 or 2 && b.Y is 0 or 2 && a.X <= 20 && b.X <= 20;
            Check.Equal(onStretch ? Access.Foot : All, edge.Access, $"{a} {b}");
        }
    }

    [Test]
    public static void TheListHasAllClosedRoads()
    {
        var closures = RoadClosures.Load(Path.Combine(RulesSource.Godot, "data-src"));
        Check.Equal(74, closures.All.Count);
        Check.That(closures.All.Sum(c => c.Bars.Length) > 50, "barriers missing");
    }

    [Test]
    public static void ClosedRoadsOfTheWorldAreFound()
    {
        var graph = NavGraph.Load(Check.World());
        var closures = RoadClosures.Load(Path.Combine(RulesSource.Godot, "data-src"));
        var found = closures.Apply(graph);
        Check.That(found >= 70, $"only {found} of {closures.All.Count} closed roads found in the world");
    }

    private sealed class Wallet : IWallet
    {
        public long Money = 1000;
        public long Balance(PlayerId player) => Money;
        public void Earn(PlayerId player, long amount, TextKey reason, SimContext context) => Money += amount;
        public bool TrySpend(PlayerId player, long amount, TextKey reason, SimContext context)
        {
            if (Money < amount) return false;
            Money -= amount;
            return true;
        }
    }

    private sealed class Road : ILawSurroundings, IPoliceSurroundings
    {
        public Ride Ride = new(RideMode.Car, 8, 0);
        public RoadUnder Under = new(All, false, 50, false);
        public bool Red, Dark;
        public Ride RideOf(PlayerId player) => Ride;
        public bool Exempt(PlayerId player) => false;
        public bool RoadAt(WorldPos where, double heading, out RoadUnder road) { road = Under; return true; }
        public bool RanRed(WorldPos from, WorldPos to, double heading, VehicleKind kind) => Red;
        public bool DarkOut => Dark;
    }

    private sealed class LawGame
    {
        public static readonly PlayerId Me = new(1);
        public readonly Wallet Wallet = new();
        public readonly Road Road = new();
        public readonly PoliceSystem Police;
        public readonly TrafficLawSystem Law;
        public readonly Core.Simulation Sim = new(3);
        public readonly List<IEvent> Events = [];

        /// <summary>With a wanted level the police drive up; without one nobody watches.</summary>
        public LawGame(int stars = 0)
        {
            Police = new PoliceSystem(Wallet, Road);
            Law = new TrafficLawSystem(Wallet, Police, Road);
            Sim.Add(Police);
            Sim.Add(Law);
            Sim.Join(Me, "speler");
            if (stars > 0) Sim.Publish(new Gde.Story.StoryWanted(Me, stars));
            Step();
        }

        public void Step(int ticks = 1)
        {
            for (var i = 0; i < ticks; i++)
            {
                Sim.Step();
                Events.AddRange(Sim.LastEvents);
            }
        }

        public void Run(double seconds) => Step((int)Math.Round(seconds / Core.Simulation.TickSeconds));
        public long Paid => Events.OfType<PlayerFined>().Sum(f => f.Amount);

        /// <summary>Waits until an officer stands next to the player.</summary>
        public void UntilWatched()
        {
            for (var i = 0; i < 3000 && !Police.UnitWithin(Sim.Find(Me)!.Position, TrafficLaw.TicketAgentRange); i++) Step();
            Check.That(Police.UnitWithin(Sim.Find(Me)!.Position, TrafficLaw.TicketAgentRange), "no officer came");
        }
    }

    [Test]
    public static void NobodyWatchingNoFine()
    {
        var game = new LawGame();
        game.Road.Red = true;
        game.Road.Under = new RoadUnder(All, false, 30, false);
        game.Road.Ride = new Ride(RideMode.Car, 30, 0);
        game.Run(20);
        Check.Equal(0L, game.Paid);
    }

    [Test]
    public static void RedLightWithAnOfficerIsATicketAtTheWindowPaidByStopping()
    {
        var game = new LawGame(1);
        game.UntilWatched();
        game.Road.Red = true;
        game.Step(2);
        Check.Equal(TrafficLaw.TicketRedLight, game.Law.Ticket(LawGame.Me));
        Check.Equal(0L, game.Paid);
        game.Road.Red = false;
        game.Road.Ride = new Ride(RideMode.Car, 0, 0);
        game.Step(2);
        Check.Equal(45L, game.Paid);
        Check.Equal(0L, game.Law.Ticket(LawGame.Me));
    }

    [Test]
    public static void DrivingOffFromTheTicketCostsAStarAndNoMoney()
    {
        var game = new LawGame(1);
        game.UntilWatched();
        game.Road.Red = true;
        game.Step(2);
        game.Road.Red = false;
        game.Road.Ride = new Ride(RideMode.Car, 20, 0);
        game.Step(2);
        Check.Equal(0L, game.Paid);
        Check.That(game.Events.OfType<PoliceOffence>().Any(o => o.Kind == Offence.RefusedFine), "no refusal");
        // already one star: a refused fine never takes you higher
        Check.Equal(1, game.Police.Status(LawGame.Me).Stars);
    }

    [Test]
    public static void ThePhoneInTheCarCostsMoreThanOnTheBike()
    {
        foreach (var (mode, fine) in new[] { (RideMode.Car, 100L), (RideMode.Bike, 45L), (RideMode.Walk, 0L) })
        {
            var game = new LawGame(1);
            game.UntilWatched();
            game.Road.Ride = new Ride(mode, 8, 0);
            game.Sim.Enqueue(new PhoneRaised(LawGame.Me));
            game.Step(2);
            Check.Equal(fine, game.Paid, mode.ToString());
        }
    }

    [Test]
    public static void CyclingInTheDarkWithoutALightIsFinedOnce()
    {
        var game = new LawGame(1);
        game.UntilWatched();
        game.Road.Dark = true;
        game.Road.Ride = new Ride(RideMode.Bike, 4, 0);
        game.Run(TrafficLaw.NoLightSeconds + 1);
        Check.Equal(TrafficLaw.NoLightFine, game.Paid);
    }

    [Test]
    public static void ALawTickDoesNotAllocate()
    {
        var game = new LawGame();
        game.Run(1);
        var context = Check.Allocated(() =>
        {
            for (var i = 0; i < 100; i++) game.Sim.Step();
        });
        Check.That(context == 0, $"{context} bytes");
    }

    [Test]
    public static void TheFleetFitsTheWijkAndTheHour()
    {
        var fleet = FleetMix.Load(Path.Combine(RulesSource.Godot, "data-src"))!;
        var random = new DeterministicRandom(5);
        var profile = fleet.ProfileIndex(100_000, 100_000);
        int roest = 0, other = 0;
        for (var i = 0; i < 2000; i++)
        {
            var variant = Gde.Vehicles.TrafficLooks.Variant((int)(random.Next() & 0x7fffffff), profile, 12);
            var rig = Gde.Vehicles.TrafficRigs.Of(variant);
            if (rig.Model == "roestbak") roest++;
            else other++;
        }
        Check.That(roest > 0 && other > 10 * roest, $"{roest} of {roest + other} rusty far from any wijk");
        Check.That(Gde.Vehicles.TrafficLooks.HourFactor("taxi", 1) > Gde.Vehicles.TrafficLooks.HourFactor("taxi", 12), "taxis at night");
        Check.That(FleetMix.BikeShare(3, 0) >= 0.35, "bikes at night");
        Check.That(fleet.CarShare(100_000, 100_000, 3, 0) < fleet.CarShare(100_000, 100_000, 8, 0), "quiet night");
    }

    [Test]
    public static void PickingACarDoesNotAllocate()
    {
        var fleet = FleetMix.Load(Path.Combine(RulesSource.Godot, "data-src"))!;
        var random = new DeterministicRandom(5);
        var bytes = Check.Allocated(() =>
        {
            for (var i = 0; i < 500; i++)
                Gde.Vehicles.TrafficRigs.Of(Gde.Vehicles.TrafficLooks.Variant((int)(random.Next() & 0x7fffffff), fleet.ProfileIndex(0, 0), 8));
        });
        Check.Equal(0L, bytes);
    }
}

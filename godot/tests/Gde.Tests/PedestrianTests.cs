using Gde.Breakables;
using System.Diagnostics;
using System.Text.Json;
using Gde.Core;
using Gde.Pedestrians;
using Gde.World;

namespace Gde.Tests;

public static class PedestrianTests
{
    private sealed class Vehicles : IPedestrianObstacles
    {
        public List<Obstacle> Items { get; } = [];
        public int CopyTo(Span<Obstacle> buffer)
        {
            for (var i = 0; i < Items.Count; i++) buffer[i] = Items[i];
            return Items.Count;
        }
    }

    /// <summary>A grid of streets, 40 m blocks, far from the real places.</summary>
    private static NavGraph Grid(int size = 16, double offset = 5000)
    {
        var graph = new NavGraph();
        for (var x = 0; x < size; x++)
        for (var y = 0; y < size; y++)
        {
            var a = new NavNode(offset + x * 40, offset + y * 40);
            if (x + 1 < size) Both(a, new NavNode(a.X + 40, a.Y));
            if (y + 1 < size) Both(a, new NavNode(a.X, a.Y + 40));
        }
        return graph;

        void Both(NavNode a, NavNode b)
        {
            graph.AddEdge(a, b, 40, 30 / 3.6, Access.Foot | Access.Car);
            graph.AddEdge(b, a, 40, 30 / 3.6, Access.Foot | Access.Car, againstOneWay: true);
        }
    }

    private sealed record World(Simulation Sim, PedestrianSystem Peds, PedestrianEnvironment Env, Vehicles Cars, PedestrianView[] Buffer)
    {
        public void Run(double seconds)
        {
            for (var i = 0; i < seconds * 30; i++) Sim.Step();
        }

        public PedestrianView[] Views() => Buffer.AsSpan(0, Peds.CopyTo(Buffer, Sim.TickCount)).ToArray();

        public void Move(int player, double x, double y)
        {
            Sim.Enqueue(new MoveCommand(new PlayerId(player), new WorldPos(x, y), 0));
        }
    }

    private static World Make(NavGraph? graph = null, PedestrianConfig? config = null, ulong seed = 7, int players = 1, double x = 5300, double y = 5300)
    {
        var sim = new Simulation(seed);
        var env = new PedestrianEnvironment();
        var cars = new Vehicles();
        var peds = new PedestrianSystem(new WalkNetwork(graph ?? Grid()), env, config, cars);
        sim.Add(peds);
        var world = new World(sim, peds, env, cars, new PedestrianView[(config ?? new PedestrianConfig()).Capacity]);
        for (var p = 1; p <= players; p++)
        {
            sim.Join(new PlayerId(p), $"speler{p}");
            world.Move(p, x, y);
        }
        return world;
    }

    private static double Distance(PedestrianView v, double x, double y) => Math.Sqrt((v.X - x) * (v.X - x) + (v.Y - y) * (v.Y - y));

    /// <summary>Greets somebody who is close by and returns what was said, if anything.</summary>
    private static string? Greeted(Action<PedestrianEnvironment> setup)
    {
        var w = Make();
        setup(w.Env);
        w.Run(4);
        var near = w.Views().First(v => v.Line is null);
        w.Move(1, near.X + 1, near.Y);
        w.Run(0.1);
        w.Sim.Enqueue(new GreetCommand(new PlayerId(1)));
        w.Run(0.2);
        return w.Views().FirstOrDefault(v => v.Line?.Id is { } id && (id.StartsWith("ped.greet.") || id.StartsWith("ped.chat.") || id.StartsWith("ped.stare."))).Line?.Id;
    }

    private static bool Ignored(double factor)
    {
        var w = Make();
        w.Env.Greet = factor;
        w.Run(4);
        var near = w.Views().First(v => v.Line is null);
        w.Move(1, near.X + 1, near.Y);
        w.Run(0.1);
        w.Sim.Enqueue(new GreetCommand(new PlayerId(1)));
        w.Sim.Step();
        return w.Sim.LastEvents.OfType<GreetingIgnored>().Any();
    }

    [Test]
    public static void ReputationDecidesWhetherPeopleAnswerOrStare()
    {
        Check.That(Greeted(_ => { }) is not null, "an ordinary name gets an answer");
        Check.That(Greeted(e => e.Greet = 0) is null, "a poor name is ignored");
        Check.That(Ignored(0) && !Ignored(1), "being ignored is said");
        Check.That(Greeted(e => e.Stare = 1)?.StartsWith("ped.stare.") == true, "a bad name is stared at");
    }

    // a row of chairs along whoever asks, facing north
    private sealed class Terrace : IWalkerProps
    {
        public void Push(ref double x, ref double y, double feet, double radius, double speed, bool pedestrian) { }

        public void Chairs(double x, double y, double reach, List<Prop> into)
        {
            var (cx, cy) = (Math.Round(x / 3) * 3, Math.Round(y / 3) * 3);
            into.Add(new Prop((long)(cx * 7919 + cy), InstanceKind.CafeChair, null!, cx, cy, 0, 0, -0.25));
        }
    }

    [Test]
    public static void WalkersTakeATerraceChair()
    {
        var w = Make(config: new PedestrianConfig { Vignettes = false });
        w.Env.Hour = 18;
        w.Peds.Props = new Terrace();
        PedestrianView[] sitting = [];
        for (var i = 0; i < 1500 && sitting.Length == 0; i++)
        {
            w.Run(2);
            sitting = [.. w.Views().Where(v => v.Pose == Pose.Sit)];
        }
        Check.That(sitting.Length > 0, "nobody sat down");
        var seated = sitting[0];
        Check.That(Math.Abs(seated.X / 3 - Math.Round(seated.X / 3)) < 1e-6, $"not on a chair: {seated.X}");
        Check.That(Math.Abs(seated.Heading + Math.PI / 2) < 1e-6, "not looking the way the chair does");
        Check.That(w.Views().Where(v => v.Pose == Pose.Sit).Select(v => (v.X, v.Y)).Distinct().Count() == w.Views().Count(v => v.Pose == Pose.Sit), "two on one chair");
    }

    [Test]
    public static void AnEventAddsWalkers()
    {
        var w = Make();
        var usual = w.Peds.CrowdTarget(5300, 5300, 1);
        w.Env.Extra = 20;
        Check.Equal(usual + 20, w.Peds.CrowdTarget(5300, 5300, 1));
    }

    [Test]
    public static void NobodyWithoutPlayersAndStreetEmptiesWhenAllLeave()
    {
        var w = Make(players: 0);
        w.Run(3);
        Check.Equal(0, w.Peds.Count);
        w.Sim.Join(new PlayerId(1), "een");
        w.Move(1, 5300, 5300);
        w.Run(3);
        Check.That(w.Peds.Count > 10, $"only {w.Peds.Count} walkers");
        w.Sim.Leave(new PlayerId(1));
        w.Run(3);
        Check.Equal(0, w.Peds.Count);
    }

    [Test]
    public static void WalkersWalkAndStayNearTheStreets()
    {
        var w = Make();
        w.Run(2);
        var before = w.Views().ToDictionary(v => v.Id, v => v);
        w.Run(20);
        var after = w.Views();
        Check.That(after.Count(v => before.TryGetValue(v.Id, out var b) && Distance(v, b.X, b.Y) > 5) > before.Count / 3, "walkers hardly move");
        foreach (var v in after)
        {
            var off = Math.Min(Math.Abs((v.X - 5000 + 20) % 40 - 20), Math.Abs((v.Y - 5000 + 20) % 40 - 20));
            Check.That(off < 8, $"walker {off:0.0} m from any street");
        }
    }

    [Test]
    public static void SameSeedSameStreet()
    {
        var (a, b) = (Make(players: 2), Make(players: 2));
        a.Run(30);
        b.Run(30);
        Check.That(a.Views().SequenceEqual(b.Views()), "runs differ");
        var c = Make(players: 2, seed: 8);
        c.Run(30);
        Check.That(!a.Views().SequenceEqual(c.Views()), "seed has no effect");
    }

    [Test]
    public static void EveryGroupOfPlayersGetsACrowdWithinTheCaps()
    {
        var w = Make(Grid(60), players: 2);
        w.Move(2, 6800, 6800);
        w.Run(10);
        var views = w.Views();
        Check.That(views.Count(v => Distance(v, 5300, 5300) < 170) > 10, "first player alone");
        Check.That(views.Count(v => Distance(v, 6800, 6800) < 170) > 10, "second player alone");
        Check.That(views.Length <= 36 * 1.5 + 12, $"{views.Length} walkers, total share exceeded");
        var small = Make(config: new PedestrianConfig { Capacity = 20, Density = 10 });
        small.Run(10);
        Check.That(small.Peds.Count is > 10 and <= 20, $"capacity: {small.Peds.Count}");
    }

    [Test]
    public static void FollowsAPlayerWhoMovesAway()
    {
        var w = Make(Grid(60));
        w.Run(5);
        w.Move(1, 6800, 6800);
        w.Run(5);
        var views = w.Views();
        Check.That(views.Length > 10, "no walkers at the new place");
        Check.That(views.All(v => Distance(v, 6800, 6800) < 250), "walkers left behind");
    }

    [Test]
    public static void QuieterAtNightAndInTheRain()
    {
        var w = Make();
        var day = w.Peds.CrowdTarget(5300, 5300, 1);
        w.Env.Hour = 3;
        var night = w.Peds.CrowdTarget(5300, 5300, 1);
        w.Env.Hour = 14;
        w.Env.Wetness = 1;
        var rain = w.Peds.CrowdTarget(5300, 5300, 1);
        Check.That(night < day / 2 && rain < day, $"day {day} night {night} rain {rain}");
        Check.That(w.Peds.CrowdTarget(20000, 20000, 1) < rain, "empty land is as busy as town");
    }

    [Test]
    public static void GunshotScattersPeople()
    {
        var w = Make(config: new PedestrianConfig { Density = 3 });
        w.Run(5);
        var before = w.Views().Where(v => Distance(v, 5300, 5300) < 38).ToDictionary(v => v.Id, v => Distance(v, 5300, 5300));
        Check.That(before.Count > 3, "nobody close");
        w.Sim.Publish(new PedestrianDisturbance(DisturbanceKind.Gunshot, new WorldPos(5300, 5300), 40));
        w.Run(0.1);
        var moods = w.Views().Where(v => before.ContainsKey(v.Id)).Select(v => v.Mood).ToList();
        Check.That(moods.All(m => m is Mood.Flee or Mood.Cower or Mood.Film), "someone did not notice: " + string.Join(",", moods));
        w.Run(8);
        var fled = w.Views().Where(v => before.ContainsKey(v.Id)).ToList();
        Check.That(fled.Average(v => Distance(v, 5300, 5300)) > before.Values.Average() + 5, "did not run away");
    }

    [Test]
    public static void ThereAreNoMinors()
    {
        // owner's decision 19-12: nobody in the game is under 18
        Check.Equal("Student,Adult,Elderly", string.Join(',', Enum.GetNames<AgeGroup>()));
    }

    [Test]
    public static void CrimeIsPhonedInByAWitness()
    {
        var w = Make(config: new PedestrianConfig { Density = 3 });
        w.Run(5);
        var close = w.Views().First(v => Distance(v, 5300, 5300) > 15);
        w.Sim.Publish(new CrimeCommitted(new PlayerId(1), CrimeKind.Theft, new WorldPos(close.X, close.Y)));
        w.Sim.Step();
        Check.Equal(1, w.Views().Count(v => v.Mood == Mood.Call), "callers");
        for (var i = 0; i < 15 * 30 && !w.Sim.LastEvents.OfType<WitnessReported>().Any(); i++) w.Sim.Step();
        Check.That(w.Sim.LastEvents.OfType<WitnessReported>().Any(), "no report");
    }

    [Test]
    public static void Issue1692SorryMakesTheWitnessHangUp()
    {
        var w = Make(config: new PedestrianConfig { Density = 3 }, players: 2);
        var till = new ActivityBed.Wallet();
        till.Give(new PlayerId(2), 500);
        w.Peds.Wallet = till;
        var guest = new PlayerId(2);
        w.Run(5);
        var close = w.Views().First(v => Distance(v, 5300, 5300) > 15);
        w.Sim.Publish(new CrimeCommitted(guest, CrimeKind.Theft, new WorldPos(close.X, close.Y)));
        w.Sim.Step();
        var caller = w.Views().Single(v => v.Mood == Mood.Call);
        // a comfortable distance to talk from, not a window of a few centimetres
        w.Move(2, caller.X + 3, caller.Y);
        w.Sim.Step();
        var before = till.Balance(guest);
        w.Sim.Enqueue(new GreetCommand(guest));
        w.Sim.Step();
        Check.Equal(before - 150, till.Balance(guest), "the fee");
        Check.That(w.Sim.LastEvents.OfType<WitnessCalmed>().Any(e => e.Player == guest), "calmed");
        for (var i = 0; i < 15 * 30; i++)
        {
            w.Sim.Step();
            Check.That(!w.Sim.LastEvents.OfType<WitnessReported>().Any(), "phoned after the apology");
        }
    }

    [Test]
    public static void Issue1692TheApologyWindowIsWide()
    {
        foreach (var distance in new[] { 2.3, 4.0, 5.8 })
        {
            var w = Make(config: new PedestrianConfig { Density = 3 });
            var till = new ActivityBed.Wallet();
            till.Give(new PlayerId(1), 500);
            w.Peds.Wallet = till;
            w.Run(5);
            var close = w.Views().First(v => Distance(v, 5300, 5300) > 15);
            w.Sim.Publish(new CrimeCommitted(new PlayerId(1), CrimeKind.Theft, new WorldPos(close.X, close.Y)));
            w.Sim.Step();
            var caller = w.Views().Single(v => v.Mood == Mood.Call);
            w.Move(1, caller.X + distance, caller.Y);
            w.Run(1);
            Check.Equal(Mood.Call, w.Views().Single(v => v.Id == caller.Id).Mood, $"still calling at {distance} m");
            w.Sim.Enqueue(new GreetCommand(new PlayerId(1)));
            w.Sim.Step();
            Check.That(w.Sim.LastEvents.OfType<WitnessCalmed>().Any(), $"no apology at {distance} m");
        }
    }

    [Test]
    public static void ABumpIntoALampPostIsNotPhonedIn()
    {
        var w = Make(config: new PedestrianConfig { Density = 3 });
        w.Run(5);
        var close = w.Views().First(v => Distance(v, 5300, 5300) > 15);
        w.Sim.Publish(new CrimeCommitted(new PlayerId(1), CrimeKind.Collision, new WorldPos(close.X, close.Y)));
        w.Sim.Step();
        Check.Equal(0, w.Views().Count(v => v.Mood == Mood.Call), "callers");
    }

    [Test]
    public static void StepsAsideForACarAndGrumblesAtTheHorn()
    {
        var w = Make();
        w.Run(5);
        var target = w.Views().First(v => v.Mood == Mood.Walk && Distance(v, 5300, 5300) < 80);
        w.Cars.Items.Add(new Obstacle(target.X - 4, target.Y, 0, 2, 2.2, 0.9, true, false));
        w.Sim.Step();
        var now = w.Views().First(v => v.Id == target.Id);
        Check.That(Math.Abs(now.Y - target.Y) > 0.05, "did not step aside");
        Check.That(now.Line?.Id.StartsWith("ped.horn.") == true, "no remark");
    }

    [Test]
    public static void WeatherChangeGetsARemark()
    {
        var w = Make(config: new PedestrianConfig { Density = 4 }, x: 5280, y: 5300);
        w.Run(5);
        w.Env.Sky = SkyKind.Rain;
        var said = false;
        for (var i = 0; i < 20 * 30 && !said; i++)
        {
            w.Sim.Step();
            said = w.Views().Any(v => v.Line?.Id.StartsWith("ped.rain.") == true);
        }
        Check.That(said, "nobody mentions the rain");
    }

    [Test]
    public static void VignettesAreTheSameForEveryoneAndDisappearWhenLeft()
    {
        var (_, x, y) = Vignettes.Spots[6]; // station
        Check.That(Math.Abs(x) < 1000 && y is > 500 and < 1500, $"station at {x:0},{y:0}");
        Check.Equal(Vignettes.At(6, 1, 14, 0), Vignettes.At(6, 1, 14, 0));
        Check.Equal("shelter_from_rain", Vignettes.Catalogue[Vignettes.At(6, 1, 14, 1)].Id);
        var w = Make(x: x, y: y);
        w.Env.Wetness = 1;
        w.Run(5);
        // the three of the shelter, and whoever the busy station adds at that hour
        var scene = 3 + Vignettes.Bustle(Vignettes.FirstBustle, w.Env.Hour, 1);
        Check.Equal(scene, w.Views().Count(v => v.Role == Role.Vignette));
        w.Peds.LivingScenes = false;
        w.Run(5);
        Check.Equal(0, w.Views().Count(v => v.Role == Role.Vignette), "off takes the scene away");
        w.Peds.LivingScenes = true;
        w.Run(5);
        Check.Equal(scene, w.Views().Count(v => v.Role == Role.Vignette), "and on brings it back");
        w.Move(1, x + 500, y);
        w.Run(5);
        Check.Equal(0, w.Views().Count(v => v.Role == Role.Vignette));
    }

    [Test]
    public static void EveryLineHasDutchText()
    {
        var root = new DirectoryInfo(AppContext.BaseDirectory);
        while (root is not null && !File.Exists(Path.Combine(root.FullName, "Directory.Build.props"))) root = root.Parent;
        using var json = JsonDocument.Parse(File.ReadAllText(Path.Combine(root!.FullName, "text", "pedestrians.nl.json")));
        var keys = json.RootElement.EnumerateObject().Select(p => p.Name).ToHashSet();
        Check.That(keys.SetEquals(PedestrianLines.All.Concat(DistrictVoices.All).Select(k => k.Id)), "text table and keys differ");
    }

    [Test]
    public static void TickDoesNotAllocate()
    {
        var w = Make(Grid(40), new PedestrianConfig { Density = 8 }, players: 4);
        w.Cars.Items.Add(new Obstacle(5300, 5300, 0, 8, 2.2, 0.9, true, false));
        w.Run(30);
        // queues and event lists of the core are warm by now
        var bytes = Check.Allocated(() =>
        {
            for (var i = 0; i < 300; i++) w.Sim.Step();
        });
        Check.Equal(0L, bytes, "allocated");
    }

    [Test]
    public static void CityCrowdOfThreeHundred()
    {
        var graph = NavGraph.Load(Check.World());
        var w = Make(graph, new PedestrianConfig { Capacity = 300, BaseCrowd = 300 }, players: 1, x: 0, y: 0);
        w.Run(60);
        var count = w.Peds.Count;
        var start = w.Views().ToDictionary(v => v.Id);

        const int ticks = 1800;
        var times = new double[ticks];
        var allocated = GC.GetAllocatedBytesForCurrentThread();
        for (var i = 0; i < ticks; i++)
        {
            var from = Stopwatch.GetTimestamp();
            w.Sim.Step();
            times[i] = Stopwatch.GetElapsedTime(from).TotalMilliseconds;
        }
        allocated = GC.GetAllocatedBytesForCurrentThread() - allocated;
        var moved = w.Views().Count(v => start.TryGetValue(v.Id, out var s) && Distance(v, s.X, s.Y) > 10);
        Array.Sort(times);
        Console.WriteLine($"city: {count} walkers, tick mean {times.Average():0.000} ms, median {times[ticks / 2]:0.000}, p99 {times[ticks * 99 / 100]:0.000}, max {times[^1]:0.000}; " +
            $"{allocated} B in {ticks} ticks; {moved} moved > 10 m in 60 s; targets centre {w.Peds.CrowdTarget(0, 0, 1)}, station {w.Peds.CrowdTarget(-80, 930, 1)}");
        Check.That(count >= 270, $"only {count} walkers");
        Check.That(moved > count / 4, "city walkers hardly move");
        Check.That(times.Average() < 4, "too slow");
    }
}

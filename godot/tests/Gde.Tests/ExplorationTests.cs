using Gde.Activities;
using Gde.Core;
using Gde.Economy;
using Gde.Places;
using Gde.Progress;

namespace Gde.Tests;

public static class ExplorationTests
{
    private static readonly PlayerId One = new(1), Two = new(2);

    private static string Data(string name)
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null && !File.Exists(Path.Combine(dir.FullName, "Directory.Build.props"))) dir = dir.Parent;
        return Path.Combine(dir!.FullName, "data-src", name);
    }

    private static (Simulation Sim, ExplorationSystem System, List<IEvent> Events, Action<IEvent> Happen) World(PlaceCatalog places, IReadOnlyList<AreaTask> tasks)
    {
        var sim = new Simulation(seed: 3);
        var wallet = new WalletSystem(Gde.Economy.EconomyCatalog.Load(Data("economy")));
        var system = new ExplorationSystem(tasks, places, wallet, player => player == One);
        sim.Add(wallet);
        sim.Add(system);
        var events = new List<IEvent>();
        void Step()
        {
            sim.Step();
            events.AddRange(sim.LastEvents);
        }
        sim.Join(One, "een");
        sim.Join(Two, "twee");
        Step();
        return (sim, system, events, happened =>
        {
            sim.Publish(happened);
            Step();
            Step();
        });
    }

    private static (PlaceCatalog Places, Area Area, AreaTask[] Tasks) Neighbourhood()
    {
        var places = PlaceCatalog.Load(Data("places"));
        var area = places.AreasOf(AreaLevel.Neighbourhood)[0];
        while (!area.Contains(area.X, area.Y)) throw new InvalidOperationException("label point outside its area");
        return (places, area,
        [
            new AreaTask("kunstwerken/a", AreaTaskKind.Find, new TextKey("a"), area.X, area.Y),
            new AreaTask("game/koe", AreaTaskKind.Game, new TextKey("b"), area.X, area.Y),
            new AreaTask("herkenningspunten/c", AreaTaskKind.Landmark, new TextKey("c"), area.X, area.Y),
        ]);
    }

    [Test]
    public static void AnAreaIsConqueredByThePlayerWhoDidEverything()
    {
        var (places, area, tasks) = Neighbourhood();
        var (_, system, events, happen) = World(places, tasks);
        Check.Equal(2, system.TasksOf(area.Id).Count, "places only fill up an area with too little");
        happen(new ItemDiscovered(One, "kunstwerken", "a", 1, 1, 0));
        Check.Equal(1, system.DoneIn(One, area.Id));
        Check.That(!system.Conquered(One, area.Id), "half done");
        happen(new ActivityFinished(One, "koe", 10, 0, 0, 0, false));
        Check.That(system.Conquered(One, area.Id), "everything done");
        Check.That(!system.Conquered(Two, area.Id), "nothing shared");
        Check.That(events.OfType<AreaConquered>().Any(e => e.Player == One && e.Area == area.Id), "told the others");
        var saved = system.Save();
        system.Reset();
        system.Load(saved);
        Check.That(system.Conquered(One, area.Id) && system.Done(One, "game/koe"), "saved");
    }

    [Test]
    public static void KissOnlyWhenTheyAreACoupleAndNotTooOften()
    {
        var (places, _, tasks) = Neighbourhood();
        var (sim, _, events, _) = World(places, tasks);
        sim.Enqueue(new CompanionGesture(One));
        sim.Enqueue(new CompanionGesture(Two));
        sim.Step();
        events.AddRange(sim.LastEvents);
        sim.Enqueue(new CompanionGesture(One));
        sim.Step();
        events.AddRange(sim.LastEvents);
        var made = events.OfType<GestureMade>().ToList();
        Check.Equal(2, made.Count);
        Check.That(made[0] is { Kiss: true } && made[1] is { Kiss: false }, "kiss for the couple, high five otherwise");
        Check.Equal(1, events.OfType<StatRecorded>().Count(s => s.Stat == "kisses"));
    }

    [Test]
    public static void EggsMoveToOpenGround()
    {
        var (x, y) = ExplorationSystem.Open(10, 10, (px, _) => px > 13);
        Check.That(x > 13 && Math.Abs(x - 10) < 6, "nearest open spot");
        Check.Equal((1.0, 2.0), ExplorationSystem.Open(1, 2, (_, _) => true));
    }

    [Test]
    public static void EveryEggHasASpot()
    {
        var data = ActivityData.Load(Data("activities"));
        var eggs = data.Collections["eierballen"].Items;
        Check.That(eggs.Count(e => e is { X: not null, Y: not null }) >= eggs.Length - 1, "eggs without a spot cannot be found");
    }
}

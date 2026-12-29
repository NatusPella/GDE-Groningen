using System.Text.Json;
using Gde.Activities;
using Gde.CityLife;
using Gde.Core;
using Gde.Pedestrians;
using Gde.Environment;
using Gde.Traffic;
using Gde.Transit;
using Gde.Ui;
using Route = Gde.Transit.Route;

namespace Gde.Tests;

/// <summary>Echoes of the world, the padel club evening, floor plans, car passengers and the line shift.</summary>
public static class GapsTests
{
    private static readonly PlayerId One = new(1), Two = new(2);
    private static string Root => Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "../../../../.."));

    private static HashSet<string> Texts(string file)
    {
        using var doc = JsonDocument.Parse(File.ReadAllText(Path.Combine(Root, "text", file)));
        return [.. doc.RootElement.EnumerateObject().Select(p => p.Name)];
    }

    private sealed class Clock : IClock
    {
        public int Day { get; set; } = 1;
        public double DaySeconds { get; set; }
        public double Hour => DayClock.ToHour(DaySeconds);
    }

    private static EchoData Echoes() => EchoData.Parse(File.ReadAllText(Path.Combine(Root, "data-src", "citylife", "echoes.json")));

    [Test]
    public static void EveryEchoHasItsTexts()
    {
        var data = Echoes();
        var texts = Texts("echoes.nl.json");
        foreach (var echo in data.Echoes)
        {
            for (var i = 0; i < echo.Lines; i++) Check.That(texts.Contains($"echo.{echo.Id}.{i}"), $"echo.{echo.Id}.{i}");
            Check.That(!echo.News || texts.Contains($"echo.{echo.Id}.news"), echo.Id + " news");
        }
        for (var i = 0; i < data.Fame; i++) Check.That(texts.Contains($"echo.fame.{i}"), "fame " + i);
    }

    [Test]
    public static void OnlyTheOneWhoDidItIsRecognised()
    {
        var finished = false;
        var recognition = new RecognitionSystem(Echoes(), (p, step) => finished && p == One && step == "M01", static (_, _) => 0,
            static (into, _) =>
            {
                into[0] = new PedestrianView(new EntityId(9), 5, 0, 0, 0, Mood.Walk, Pose.None, default, default, 1, null);
                return 1;
            }, static _ => false);
        var sim = new Simulation();
        sim.Add(recognition);
        sim.Join(One, "een");
        sim.Join(Two, "twee");
        sim.Step();
        finished = true;
        var seen = new List<IEvent>();
        for (var i = 0; i < 400 / Simulation.TickSeconds; i++)
        {
            sim.Step();
            seen.AddRange(sim.LastEvents.Where(e => e is Recognised or EchoNews));
        }
        Check.Equal(1, seen.OfType<EchoNews>().Count());
        Check.That(seen.OfType<Recognised>().Any() && seen.OfType<Recognised>().All(r => r.Player == One), "recognised");
        Check.Equal("e_bakkie", recognition.Active(One).Single());
        Check.Equal(0, recognition.Active(Two).Count);
    }

    [Test]
    public static void TheClubEveningPaysByRank()
    {
        var evening = new PadelEvening("padel");
        Check.Equal(3, evening.Pairs.Select(p => p.Id).Distinct().Count());
        Check.Equal(0L, evening.Prize);
        for (var i = 0; i < 3; i++) evening.Book(4, true);
        Check.That(evening.Done, "done");
        Check.Equal(1, evening.Rank);
        Check.Equal(240L, evening.Prize);
        var lost = new PadelEvening("padel");
        for (var i = 0; i < 3; i++) lost.Book(-4, false);
        Check.Equal(4, lost.Rank);
        Check.Equal(0L, lost.Prize);
    }

    [Test]
    public static void ThePadelPlanPutsTheOwnSideBelow()
    {
        var frame = new SceneFrame { Kind = SceneKind.Padel, BallX = 1, BallY = 2 };
        var plan = new FieldPlan();
        Check.That(plan.Build(frame, 0, 0), "padel");
        Check.That(plan.Lines.Count > 6 && plan.Dots.Count == 1 && plan.Dots[0].Kind == PlanDot.Ball, "court and ball");
        Check.That(!plan.Build(null, 0, 0), "no scene keeps the world map");
    }

    [Test]
    public static void TheSameCarHasTheSamePassengers()
    {
        var taxis = Enumerable.Range(0, 2000).Select(k => Occupants.Passengers(k, "taxi")).ToList();
        Check.That(taxis.Count(n => n > 0) is > 850 and < 1150, "half of the taxis");
        Check.Equal(Occupants.Passengers(77, "sedan"), Occupants.Passengers(77, "sedan"));
        Check.That(Enumerable.Range(0, 200).All(k => Occupants.Passengers(k, "streekbus") == 0), "not in buses");
    }

    [Test]
    public static void ALineShiftIsOnesOwnAndPaysPerStop()
    {
        var clock = new Clock { DaySeconds = 1 };
        var line = new ServiceLine("b", "7", new Route([(0, 0), (1000, 0), (2000, 0)]), [0, 1000, 2000]);
        var buses = new BusSystem([line], clock);
        long paid = 0;
        var seated = true;
        var removed = 0;
        var shifts = new LineShiftSystem(buses, (_, _) => new EntityId(50), _ => { removed++; return true; }, (_, _) => seated,
            (player, wage, _) => { if (player == One) paid += wage; });
        var sim = new Simulation();
        sim.Add(buses);
        sim.Add(shifts);
        sim.Join(One, "een").Position = new WorldPos(0, 4);
        sim.Join(Two, "twee").Position = new WorldPos(0, 4);
        var near = new BusView[4];
        Check.Equal(1, buses.Near(new WorldPos(0, 0), 100, near));
        var run = near[0].Id;
        sim.Enqueue(new StartLineShift(One, run));
        sim.Enqueue(new StartLineShift(Two, run));
        sim.Step();
        Check.That(shifts.Status(One) is { Of: 2 } && shifts.Status(Two) is null, "one player takes the run");
        Check.That(buses.Find(run) is null, "the scheduled bus is gone");
        for (var stop = 1000; stop <= 2000; stop += 1000)
        {
            sim.Find(One)!.Position = new WorldPos(stop, 0);
            for (var i = 0; i < 8 / Simulation.TickSeconds; i++) sim.Step();
        }
        Check.That(shifts.Status(One) is null && removed == 1, "finished");
        Check.Equal(2 * (LineShiftSystem.PerStop + LineShiftSystem.PunctualBonus), paid);
    }

    [Test]
    public static void AHaltIsJudgedAndCrowdedByTheHour()
    {
        Check.Equal(HaltVerdict.Neat, LineShiftSystem.Judge(2, false));
        Check.Equal(HaltVerdict.Neat, LineShiftSystem.Judge(30, true));
        Check.Equal(HaltVerdict.OnTime, LineShiftSystem.Judge(30, false));
        Check.Equal(HaltVerdict.TooEarly, LineShiftSystem.Judge(-20, true));
        Check.Equal(HaltVerdict.TooLate, LineShiftSystem.Judge(80, true));
        Check.Equal(HaltVerdict.FarTooLate, LineShiftSystem.Judge(150, false));
        // heading east, the middle of the bus 3 m past the pole
        Check.That(LineShiftSystem.AtPole(new WorldPos(103, 0), 0, new WorldPos(100, 3)), "the front door at the pole");
        Check.That(!LineShiftSystem.AtPole(new WorldPos(110, 0), 0, new WorldPos(100, 3)), "far past the pole");
        var bus = new BusId(0, 1, 1);
        var (rush, night) = (LineShiftSystem.Waiting(bus, 1, 8), LineShiftSystem.Waiting(bus, 1, 3));
        Check.That(rush > night && rush is >= 3 and <= 16, $"rush {rush}, night {night}");
        Check.Equal(rush, LineShiftSystem.Waiting(bus, 1, 8));
    }

    [Test]
    public static void AServiceStartsAtAStopWithoutABus()
    {
        var line = new ServiceLine("b", "7", new Route([(0, 0), (1000, 0), (2000, 0)]), [0, 1000, 2000]);
        var buses = new BusSystem([line], new Clock { DaySeconds = 1 });
        var shifts = new LineShiftSystem(buses, (_, _) => new EntityId(51), _ => true, (_, _) => true, (_, _, _) => { });
        var sim = new Simulation();
        sim.Add(buses);
        sim.Add(shifts);
        sim.Join(One, "een").Position = new WorldPos(2000, 3);
        sim.Enqueue(new StartHaltShift(One, 0, 2, 1));
        sim.Step();
        Check.That(shifts.Status(One) is null, "no run past the end of the line");
        sim.Enqueue(new StartHaltShift(One, 0, 2, -1));
        sim.Step();
        Check.That(shifts.Status(One) is { Of: 2 }, "back along the line");
    }

    [Test]
    public static void ABridgeAheadOpensForARacingBoat()
    {
        var bridges = new BridgeSystem([new BridgeSpan(1, 100, -10, 100, 10, 4)]);
        var sim = new Simulation();
        sim.Add(bridges);
        Check.That(bridges.Ahead(0, 0, 0, 160) is { Open: false, Metres: > 90 and < 100 }, "shut ahead");
        for (var i = 0; i < 30 / Simulation.TickSeconds; i++)
        {
            bridges.ReportBriefly(new BoatPose(-1000, 80, 0, 0, 1, 9, true));
            sim.Step();
        }
        Check.That(bridges.Ahead(80, 0, 0, 160) is { Open: true }, "open for the boat that waits");
    }
}

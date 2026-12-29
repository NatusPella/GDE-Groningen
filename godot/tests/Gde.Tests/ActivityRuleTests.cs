using Gde.Activities;
using Gde.Core;

namespace Gde.Tests;

/// <summary>Every rule set is played to the end by a simple bot.</summary>
public static class ActivityRuleTests
{
    private static readonly PlayerId One = ActivityBed.One;

    private static void Press(ActivityBed bed, Buttons button, int index = 0, double a = 0, double b = 0, double c = 0) =>
        bed.Send(new ActivityPress(One, button, index, a, b, c));

    private static ActivityFinished Done(ActivityBed bed)
    {
        bed.Step(2);
        Check.That(bed.Finished(One) is not null, "not finished");
        return bed.Finished(One)!;
    }

    [Test]
    public static void RouteRaceAndTimeTrial()
    {
        var bed = new ActivityBed();
        bed.Play(One, "kartbaan");
        var run = bed.Run<CheckpointRun>(One);
        bed.Step(100);
        while (run.Next is { } next) bed.Move(One, next.X, next.Y);
        Check.That(Done(bed).Score > 0, "no time");
        Check.Equal(24, run.Passed);
    }

    [Test]
    public static void WalkingCountsPaceButNotTeleports()
    {
        foreach (var teleport in new[] { false, true })
        {
            var bed = new ActivityBed();
            bed.Play(One, "wandeling");
            var run = bed.Run<WalkRun>(One);
            bed.Step(100);
            var here = bed.Sim.Find(One)!.Position;
            while (run.Next is { } next && bed.System.RunOf(One) is not null)
            {
                var d = here.DistanceTo(new WorldPos(next.X, next.Y));
                var step = teleport ? d : Math.Min(d, 4.0 * Simulation.TickSeconds);
                here = new WorldPos(here.X + (next.X - here.X) / Math.Max(d, 1e-9) * step, here.Y + (next.Y - here.Y) / Math.Max(d, 1e-9) * step);
                bed.Move(One, here.X, here.Y);
            }
            var done = Done(bed);
            Check.Equal(teleport ? 0 : 3, done.Medal, teleport ? "teleport" : "walk");
        }
    }

    [Test]
    public static void Swim()
    {
        var bed = new ActivityBed();
        bed.Play(One, "zwembad");
        var run = bed.Run<SwimRun>(One);
        while (run.DiveMarker is < 0.45 or > 0.55) bed.Step();
        Press(bed, Buttons.Primary);
        var side = Buttons.Left;
        for (var t = 0; t < 6000 && !run.Done; t++)
        {
            if (t % 16 == 0) { Press(bed, side); side = side == Buttons.Left ? Buttons.Right : Buttons.Left; }
            else if (run.Position is < 1.2 or > 23.8) Press(bed, Buttons.Jump);
            else bed.Step();
        }
        var done = Done(bed);
        Check.That(done.Medal >= 1, $"swam {done.Score:0} s");
    }

    [Test]
    public static void Climb()
    {
        var bed = new ActivityBed();
        bed.Play(One, "klimtoren");
        var run = bed.Run<ClimbRun>(One);
        // left first, then both: the higher hand stays and the lower one reaches on its own
        bed.Send(new ActivityControls(One, 0, 0, Buttons.Left));
        bed.Step(30);
        bed.Send(new ActivityControls(One, 0, 0, Buttons.Left | Buttons.Right));
        for (var t = 0; t < 4000 && !run.Done; t++)
        {
            if (run.Arms < 0.4) bed.Send(new ActivityControls(One, 0, 0, Buttons.Left | Buttons.Right | Buttons.Secondary));
            else bed.Step();
        }
        Check.That(run.Done, $"stuck at {run.Body:0.0} m, arms {run.Arms:0.00}");
        Done(bed);
    }

    [Test]
    public static void ClimbWithoutAClock()
    {
        var bed = new ActivityBed();
        bed.Play(One, "klimtoren", option: 1);
        var run = bed.Run<ClimbRun>(One);
        bed.Send(new ActivityControls(One, 0, 0, Buttons.Left));
        bed.Step(30);
        bed.Send(new ActivityControls(One, 0, 0, Buttons.Left | Buttons.Right));
        for (var t = 0; t < 4000 && !run.Done; t++) bed.Step();
        Check.That(run.Done && run.Score == 0 && run.Arms == 1, $"{run.Body:0.0} m, score {run.Score}");
        var done = bed.Events.OfType<ActivityFinished>().Single();
        Check.That(done is { Medal: 0, Reward: 0, NewRecord: false }, "nothing counts");
        Check.That(bed.System.Record(One, "klimtoren", option: 1) is null, "no record");
    }

    [Test]
    public static void Ski()
    {
        var bed = new ActivityBed();
        bed.Play(One, "waterski");
        var run = bed.Run<SkiRun>(One);
        for (var t = 0; t < 3000 && !run.Done; t++)
        {
            var gate = Math.Max(0, (int)Math.Ceiling((run.Distance - 50) / 60));
            var want = (gate % 2 == 0 ? 1 : -1) * 14.0;
            bed.Send(new ActivityControls(One, (want - run.Lane) / 2, 0, Buttons.None));
        }
        var done = Done(bed);
        Check.That(bed.Events.OfType<ActivityCue>().Count(c => c.Cue == "gate") >= 3 && done.Score >= 500, $"score {done.Score}");
    }

    [Test]
    public static void Penalties()
    {
        var bed = new ActivityBed();
        bed.Play(One, "penalty");
        var run = bed.Run<PenaltyRun>(One);
        for (var i = 0; i < 5; i++)
        {
            Press(bed, Buttons.Primary, a: i % 2 == 0 ? 0.7 : -0.7, b: 0.4, c: 0.78);
            Press(bed, Buttons.Primary, a: 0, b: 0.4, c: 0.78); // ignored: too soon
            bed.Step(50);
        }
        Check.Equal(5, run.Taken);
        Check.That(Done(bed).Score <= 5, "too many goals");
    }

    [Test]
    public static void Pancakes()
    {
        var bed = new ActivityBed();
        bed.Play(One, "pannenkoek");
        var run = bed.Run<PancakeRun>(One);
        var poured = new double[PancakeRun.Pans];
        for (var t = 0; t < 3700 && !run.Done; t++)
        {
            for (var p = 0; p < PancakeRun.Pans; p++)
                if (poured[p] == 0 && !run.IsGolden(p)) { Press(bed, Buttons.Primary, p); poured[p] = 1; }
                else if (run.IsGolden(p)) { Press(bed, Buttons.Primary, p); poured[p] = 0; }
            if (run.Guests.Count > 0) Press(bed, Buttons.Secondary, run.Guests[0].Topping);
            else bed.Step();
        }
        var done = Done(bed);
        Check.That(done.Medal >= 1 && bed.Money.Balance(One) == 20, $"score {done.Score}, money {bed.Money.Balance(One)}");
    }

    [Test]
    public static void Carillon()
    {
        var bed = new ActivityBed();
        bed.Play(One, "carillon", option: 1);
        var run = bed.Run<CarillonRun>(One);
        var next = 0;
        while (!run.Done)
        {
            if (next < run.Notes.Count && run.Time >= run.Notes[next].At - Simulation.TickSeconds / 2) Press(bed, Buttons.Primary, run.Notes[next++].Bell);
            else bed.Step();
        }
        Check.Equal(3, Done(bed).Medal);

        var idle = new ActivityBed();
        idle.Play(One, "carillon");
        idle.Step(3000);
        Check.That(idle.System.Record(One, "carillon") is null, "silence counted");
    }

    [Test]
    public static void FishingSellsCatchesAndFillsTheBook()
    {
        var bed = new ActivityBed();
        bed.Play(One, "hengelen");
        var seen = 0;
        while (bed.System.RunOf(One) is not null)
        {
            Press(bed, Buttons.Primary);
            while (bed.System.RunOf(One) is not null && !bed.Events.Skip(seen).OfType<ActivityCue>().Any(c => c.Cue is "bite")) bed.Step();
            seen = bed.Events.Count;
            if (bed.System.RunOf(One) is null) break;
            Press(bed, Buttons.Primary);
        }
        var done = Done(bed);
        Check.That(done.Score > 0 && bed.System.FishBook(One).Count > 0, "nothing caught");
        Check.That(bed.Money.Balance(One) > 10, $"money {bed.Money.Balance(One)}");
        var copy = new ActivityBed();
        copy.Sim.Load(bed.Sim.Save());
        Check.Equal(bed.System.FishBook(One).Count, copy.System.FishBook(One).Count);
    }

    // ten minutes at the water, casting again at once and striking 0.4 s after the bite
    [Test]
    public static void FishingPaysAModestWage()
    {
        var bed = new ActivityBed();
        bed.Play(One, "hengelen-vrij");
        var (seen, ticks) = (0, 0);
        while (ticks < 18000)
        {
            Press(bed, Buttons.Primary);
            while (ticks++ < 18000 && !bed.Events.Skip(seen).OfType<ActivityCue>().Any(c => c.Cue is "bite")) bed.Step();
            seen = bed.Events.Count;
            bed.Step(12);
            ticks += 12;
            Press(bed, Buttons.Primary);
        }
        var perMinute = bed.Money.Balance(One) / 10.0;
        Check.That(perMinute is >= 10 and <= 20, $"{perMinute:0.0} euro a minute");
    }

    // five fixed shots
    private static void CarbidRound(ActivityBed bed)
    {
        bed.Play(One, "carbid");
        var run = bed.Run<CarbidRun>(One);
        for (var shot = 0; shot < 5; shot++)
        {
            bed.Send(new ActivityControls(One, 0, 0, Buttons.Secondary));
            bed.Step(38);
            bed.Send(new ActivityControls(One, 0, 0, Buttons.None));
            bed.Step((int)(run.Rise / Simulation.TickSeconds) + 3);
            Press(bed, Buttons.Primary, a: 0.02 * shot - 0.04, b: 0.5);
            for (var t = 0; t < 400 && run.Shot == shot; t++) bed.Step();
            bed.Step(60);
        }
    }

    [Test]
    public static void Carbid()
    {
        var bed = new ActivityBed();
        CarbidRound(bed);
        var done = Done(bed);
        Check.That(done.Score > 0, "no points");
    }

    [Test]
    public static void GoldenCarbidPaysFullOncePerDay()
    {
        // every round is gold with these thresholds, so only the daily rule is left
        var bed = new ActivityBed(data: ActivityBed.Data(json => json.Replace("\"Medals\": [45, 80, 120]", "\"Medals\": [0, 0, 0]")));
        var first = Round(bed);
        var second = Round(bed);
        bed.Step((int)Gde.Economy.EconomyMath.DayTicks);
        var third = Round(bed);
        Check.Equal(90L, first.Reward);
        Check.Equal(15L, second.Reward);
        Check.Equal(90L, third.Reward);

        static ActivityFinished Round(ActivityBed bed)
        {
            CarbidRound(bed);
            return Done(bed);
        }
    }

    [Test]
    public static void DiscGolfRound() => Golf("discgolf", (bed, run, hole) =>
    {
        var target = bed.System.Data.Courses.Discgolf[hole].Basket;
        var d = Math.Sqrt(Math.Pow(target.X - run.Lie.X, 2) + Math.Pow(target.Y - run.Lie.Y, 2));
        var disc = d > 50 ? 0 : d > 22 ? 1 : 2;
        var best = (Yaw: 0.0, Power: 0.5, Miss: double.MaxValue);
        var baseYaw = Math.Atan2(target.Y - run.Lie.Y, target.X - run.Lie.X);
        for (var yaw = -0.5; yaw <= 0.5; yaw += 0.02)
            for (var power = 0.15; power <= 1; power += 0.02)
            {
                var shot = GolfPhysics.Throw(run.Lie.X, run.Lie.Y, baseYaw + yaw, power, disc, 0, disc == 2 ? 0.08 : 0.17, target, 0, 0, new DeterministicRandom(1));
                var miss = shot.Holed ? -1 : Math.Sqrt(Math.Pow(target.X - shot.X, 2) + Math.Pow(target.Y - shot.Y, 2));
                if (miss < best.Miss) best = (baseYaw + yaw, power, miss);
            }
        return new ActivityPress(One, Buttons.Primary, disc, best.Yaw, best.Power);
    });

    [Test]
    public static void PitchAndPuttRound() => Golf("pitchputt", (bed, run, hole) =>
    {
        var h = bed.System.Data.Courses.Pitchputt[hole];
        var d = Math.Sqrt(Math.Pow(h.Cup.X - run.Lie.X, 2) + Math.Pow(h.Cup.Y - run.Lie.Y, 2));
        var yaw = Math.Atan2(h.Cup.Y - run.Lie.Y, h.Cup.X - run.Lie.X);
        var power = GolfPhysics.OnGreen(h, run.Lie.X, run.Lie.Y) ? Math.Min(1, Math.Sqrt(2 * 0.13 * GolfPhysics.G * (d + 0.35)) / 7.2) : Math.Min(1, d / 62);
        return new ActivityPress(One, Buttons.Primary, 0, yaw, power);
    });

    private static void Golf(string activity, Func<ActivityBed, GolfRun, int, ActivityPress> aim)
    {
        var bed = new ActivityBed();
        bed.Play(One, activity);
        var run = bed.Run<GolfRun>(One);
        for (var i = 0; i < 80 && !run.Done; i++)
        {
            bed.Step();
            bed.Send(aim(bed, run, run.Hole));
            bed.Step(400);
        }
        var done = Done(bed);
        Check.That(done.Medal >= 1, $"{activity} ended {done.Score} over par");
    }
}

/// <summary>Issue 1621: shuffleboard in the village cafe.</summary>
public static class SjoelTests
{
    [Test]
    public static void RowsOfFourCountTwenty()
    {
        Check.Equal(20, Gde.Activities.SjoelRun.Total([1, 1, 1, 1]));
        Check.Equal(28, Gde.Activities.SjoelRun.Total([1, 1, 3, 1]), "two left over in the gate of four");
    }

    [Test]
    public static void ThirtyStonesEndTheGame()
    {
        var bed = new ActivityBed();
        bed.Play(ActivityBed.One, "sjoel");
        var run = bed.Run<Gde.Activities.SjoelRun>(ActivityBed.One);
        for (var i = 0; i < Gde.Activities.SjoelRun.Stones; i++)
        {
            bed.Send(new Gde.Activities.ActivityPress(ActivityBed.One, Gde.Activities.Buttons.Primary, 0, Gde.Activities.SjoelRun.Gates[i % 4].At, 0, 0.6));
            bed.Step(30);
        }
        Check.Equal(Gde.Activities.SjoelRun.Stones, run.Taken);
        Check.That(bed.Finished(ActivityBed.One) is { Score: > 40 }, "aimed stones score");
    }
}

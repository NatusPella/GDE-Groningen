using Gde.Activities;
using Gde.Core;

namespace Gde.Tests;

/// <summary>The played sports: padel, bumper cars and the skate park.</summary>
public static class ActivitySportTests
{
    private static readonly PlayerId One = ActivityBed.One, Two = ActivityBed.Two;

    [Test]
    public static void PadelAgainstTheComputerEndsAndRalliesHappen()
    {
        var bed = new ActivityBed();
        bed.Send(new StartActivity(One, "padel"));
        var run = bed.Run<PadelRun>(One);
        var arena = (PadelArena)run.Arena!;
        var hits = 0;
        var last = -1;
        for (var i = 0; i < 30 * 600 && bed.System.IsBusy(One); i++)
        {
            // follow the ball and swing at it
            var me = arena.Players[0];
            var ball = arena.Ball;
            var near = Math.Abs(ball.U - me.U) < 1.3 && Math.Abs(ball.V - me.V) < 1.3;
            var x = ball.Live && ball.V < 0 ? Math.Clamp(ball.U - me.U, -1, 1) : 0;
            var y = ball.Live && ball.V < 0 ? Math.Clamp(ball.V - 0.3 - me.V, -1, 1) : 0;
            bed.Send(new ActivityControls(One, x, y, (near || arena.Serving) && i % 4 < 2 ? Buttons.Primary : Buttons.None));
            if (arena.Ball.Live && arena.Ball.Hitter != last) { last = arena.Ball.Hitter; hits++; }
        }
        Check.That(bed.Finished(One) is not null, $"no end: {run.Games[0]}-{run.Games[1]}");
        Check.That(hits > 20, $"only {hits} strokes");
        Check.That(run.Games[0] > 0 || run.Points[0] > 0 || arena.Score.PointsPlayed > 8, "nothing scored");
    }

    [Test]
    public static void BumperCarsScoreForDrivingIntoOthers()
    {
        var bed = new ActivityBed();
        bed.Money.Give(One, 10);
        bed.Send(new StartActivity(One, "kermis"));
        var run = bed.Run<ArenaRun>(One);
        var arena = (BumperArena)run.Arena!;
        for (var i = 0; i < 30 * 90 && bed.System.IsBusy(One); i++)
        {
            var me = arena.Cars[0];
            var other = arena.Cars.Skip(1).MinBy(c => Math.Pow(c.U - me.U, 2) + Math.Pow(c.V - me.V, 2))!;
            var off = Math.IEEERemainder(Math.Atan2(other.V - me.V, other.U - me.U) - me.Heading, Math.Tau);
            bed.Send(new ActivityControls(One, Math.Clamp(off * 2, -1, 1), 1, Buttons.None));
        }
        var done = bed.Finished(One)!;
        Check.That(done.Score > 0, "never hit anyone");
    }

    [Test]
    public static void ASharedBumperRideRefundsWhoeverPaid()
    {
        var shared = new ActivityBed(players: 2);
        shared.Money.Give(One, 10);
        shared.Money.Give(Two, 10);
        shared.Send(new StartActivity(One, "kermis"));
        shared.Send(new AnswerInvite(Two, true));
        Check.Equal(10L, shared.Money.Balance(One));
        Check.Equal(10L, shared.Money.Balance(Two));

        var alone = new ActivityBed(players: 2);
        alone.Money.Give(One, 10);
        alone.Money.Give(Two, 10);
        alone.Send(new StartActivity(One, "kermis"));
        var paid = alone.Money.Balance(One);
        alone.Send(new QuitActivity(One));
        alone.Send(new AnswerInvite(Two, true));
        Check.Equal(paid, alone.Money.Balance(One));
        Check.Equal(paid, alone.Money.Balance(Two));
    }

    [Test]
    public static void RegattaNeedsWaterAndCanBeSailed()
    {
        var dry = new ActivityBed();
        dry.Send(new StartActivity(One, "regatta"));
        dry.Step(2);
        Check.That(dry.Finished(One) is { Medal: 0 } && !dry.System.IsBusy(One), "a regatta on land");

        var bed = new ActivityBed();
        bed.Surroundings.Water = true;
        bed.Send(new StartActivity(One, "regatta"));
        var arena = (RegattaArena)bed.Run<ArenaRun>(One).Arena!;
        bed.Step(30 * 600);
        var bots = arena.Boats.Where(b => b.Skipper is null).ToList();
        Check.Equal(3, bots.Count);
        Check.That(bots.Any(b => b.Time is not null), $"no computer sailor finished: {string.Join(',', bots.Select(b => b.Rounded))}");
    }

    [Test]
    public static void FlightLessonsFollowTheAircraft()
    {
        var bed = new ActivityBed();
        var lessons = bed.System.Data.Lessons;
        Check.Equal(20, lessons.Length);
        var rings = Array.FindIndex(lessons, l => l.Id == "vt-ringen");
        bed.Send(new StartActivity(One, "vliegschool", Option: rings));
        var track = lessons[rings].Track;
        // fly straight through every ring
        foreach (var g in track.Rings)
            for (var d = -40.0; d <= 40; d += 10)
            {
                bed.Surroundings.Plane = new AircraftState(false, g.X + g.Nx * d, g.Y + g.Ny * d, g.Z, g.Z, 45, 0, Math.Atan2(g.Ny, g.Nx), false);
                bed.Step();
            }
        Check.Equal(3, bed.Finished(One)!.Medal);
        Check.Equal(125L, bed.Money.Balance(One));

        var walking = new ActivityBed();
        walking.Send(new StartActivity(One, "vliegschool", Option: 0));
        walking.Step(30 * 31);
        Check.That(!walking.System.IsBusy(One) && walking.Money.Balance(One) == 0, "a lesson without an aircraft goes on");
    }

    [Test]
    public static void SideLinesOpenAfterTheStory()
    {
        var bed = new ActivityBed();
        bed.Surroundings.StoryDone = false;
        bed.Send(new StartActivity(One, "koe"));
        Check.Equal("activities.refused.after_story", bed.Events.OfType<ActivityRefused>().Last().Reason.Id);
        bed.Surroundings.StoryDone = true;
        bed.Send(new StartActivity(One, "koe"));
        var cow = bed.Run<HerdRun>(One);
        // walk behind her, on the far side from home
        for (var i = 0; i < 30 * 400 && bed.System.IsBusy(One); i++)
        {
            var (dx, dy) = (cow.CowX - cow.HomeX, cow.CowY - cow.HomeY);
            var d = Math.Sqrt(dx * dx + dy * dy);
            bed.Move(One, cow.CowX + dx / d * 8, cow.CowY + dy / d * 8);
        }
        Check.Equal(3, bed.Finished(One)!.Medal);
        Check.Equal(1500L, bed.Money.Balance(One), "a rematch pays every medal step once");

        bed.GoTo(One, "fierljep-duel");
        bed.Send(new StartActivity(One, "fierljep-duel"));
        var vault = bed.Run<FierljepRun>(One);
        for (var i = 0; i < 30 * 90 && bed.System.IsBusy(One); i++)
        {
            var hit = vault.Phase == VaultPhase.Climb ? i % 2 == 0 : Math.Abs(vault.Needle - 0.5) < 0.08;
            bed.Send(new ActivityControls(One, 0, 0, hit ? Buttons.Primary : Buttons.None));
        }
        Check.That(bed.Finished(One)!.Medal >= 2, $"jumped {vault.Best} against {vault.Jelle}");
    }

    [Test]
    public static void CollectingYieldsRewardsAndEventsRaisePay()
    {
        var bed = new ActivityBed();
        var rewards = new CollectionRewardSystem(CollectionRewardSystem.Load(Path.Combine(ActivityBed.Root(), "data-src", "activities")));
        bed.Sim.Add(rewards);
        bed.Move(One, 215.34, -0.6);
        bed.Step(20);
        Check.That(rewards.Has(One, "g-kamer"), "no reward for the little room");
        Check.Equal("lange_jas.bordeaux", bed.Events.OfType<Gde.Wardrobe.PieceGranted>().Single().Piece);
        for (var i = 0; i < 10; i++) bed.Sim.Publish(new Gde.Progress.UniqueFound(One, "eierballen", "e" + i));
        bed.Step(3);
        Check.That(rewards.Has(One, "e-10") && !rewards.Has(One, "e-20") && !rewards.Has(ActivityBed.Two, "e-10"), "counting wrong");
        var copy = new CollectionRewardSystem(rewards.Rewards);
        copy.Load(System.Text.Json.Nodes.JsonNode.Parse(rewards.Save().ToJsonString())!);
        Check.That(copy.Has(One, "g-kamer"), "lost on load");

        Check.Equal(1.15, EventTasks.PayFactor("kermis", 9));
        Check.Equal(1.0, EventTasks.PayFactor("kermis", 1));
        Check.Equal("activities.event.zomerkermis.kermis", EventTasks.For("kermis", 9).Single().Text.Id);
    }

    [Test]
    public static void SkateParkBanksAChain()
    {
        var bed = new ActivityBed();
        bed.Send(new StartActivity(One, "skatepark"));
        var run = bed.Run<SkateRun>(One);
        for (var i = 0; i < 30 * 95 && bed.System.IsBusy(One); i++)
        {
            var jump = run.Board.Grounded && i % 45 == 0 ? Buttons.Jump : Buttons.None;
            bed.Send(new ActivityControls(One, 0, 1, jump));
        }
        var done = bed.Finished(One)!;
        Check.That(done.Score >= 40, $"score {done.Score}");
    }

    [Test]
    public static void SkateBikeScoresWheelies()
    {
        var bed = new ActivityBed();
        bed.Send(new StartActivity(One, "skatefiets"));
        bed.Send(new ActivityControls(One, 0.2, 1, Buttons.Primary));
        bed.Step(30 * 61);
        Check.That(bed.Finished(One)!.Medal >= 1, "no medal for a minute of wheelie");
    }
}

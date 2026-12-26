using Gde.Activities;
using Gde.Core;

namespace Gde.Tests;

/// <summary>The played sports: padel, bumper cars and the skate park.</summary>
public static class ActivitySportTests
{
    private static readonly PlayerId One = ActivityBed.One;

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

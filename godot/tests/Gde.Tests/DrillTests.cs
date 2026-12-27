using Gde.Activities;
using Gde.Core;
using Gde.Football;

namespace Gde.Tests;

public static class DrillTests
{
    private static readonly PlayerId One = ActivityBed.One;

    private static (ActivityBed Bed, DrillRun Run) Start(int option, FootballCareerSystem? career = null)
    {
        var bed = new ActivityBed();
        if (career is not null) bed.Sim.Add(career);
        bed.GoTo(One, "voetbaltraining");
        bed.Send(new StartActivity(One, "voetbaltraining", Option: option));
        return (bed, bed.Run<DrillRun>(One));
    }

    // steers at the next mark and lets go of the button at the right charge
    private static void Play(ActivityBed bed, DrillRun run)
    {
        for (var i = 0; i < 3000 && !run.Done; i++)
        {
            double x = 0, y = 0;
            var hold = Buttons.None;
            var next = run.Marks.FirstOrDefault(m => !m.Done);
            switch (run.Drill)
            {
                case Gde.Football.Attribute.Pace:
                    x = Math.Clamp((next is null ? 0 : next.X + next.Side * 2 - run.X) * 2, -1, 1);
                    hold = Buttons.Primary;
                    break;
                case Gde.Football.Attribute.Shot:
                    x = Math.Clamp((next!.X - run.AimX) * 8, -1, 1);
                    y = Math.Clamp((next.Z - run.AimY) * 8, -1, 1);
                    if (Math.Abs(next.X - run.AimX) < 0.05 && run.Charge < 0.8) hold = Buttons.Primary;
                    else if (run.Charge is > 0 and < 0.8) hold = Buttons.Primary;
                    break;
                case Gde.Football.Attribute.Pass:
                    var angle = Math.Atan2(next!.X - run.X, next.Z - run.Z);
                    var want = Math.Sqrt(Math.Pow(next.X - run.X, 2) + Math.Pow(next.Z - run.Z, 2)) / 32;
                    x = Math.Clamp((angle - run.AimX) * 8, -1, 1);
                    if (run.Charge < want) hold = Buttons.Primary;
                    break;
                case Gde.Football.Attribute.Stamina:
                    if (run.Stamina > 0.05) hold = Buttons.Primary;
                    break;
                default:
                    x = Math.Clamp(run.OtherX - run.X, -1, 1);
                    y = Math.Clamp(run.OtherZ + 1 - run.Z, -1, 1);
                    break;
            }
            bed.Send(new ActivityControls(One, x, y, hold));
            bed.Step(1);
        }
    }

    [Test]
    public static void EveryDrillCanBePlayedToAMedal()
    {
        for (var option = 0; option < 5; option++)
        {
            var (bed, run) = Start(option);
            Play(bed, run);
            bed.Step(2);
            Check.That(run.Done && run.Score >= 1, $"drill {option}: {run.Score}");
            Check.That(bed.Finished(One) is { Medal: >= 2 }, $"drill {option}: no medal");
        }
    }

    [Test]
    public static void ADrillTrainsTheCareerOncePerDay()
    {
        var career = new FootballCareerSystem(FootballTests.Data(), new ActivityBed.Wallet());
        var (bed, run) = Start(3, career);
        bed.Send(new BeginFootballCareer(One, "tammo", "wadlopers"));
        var before = career.Career(One)!.Attributes[3];
        Play(bed, run);
        bed.Step(3);
        Check.That(career.Career(One)!.Attributes[3] > before && career.Career(One)!.TrainedToday, "not trained");
    }
}

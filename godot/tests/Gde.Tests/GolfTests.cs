using Gde.Activities;
using Gde.Core;

namespace Gde.Tests;

public static class GolfTests
{
    private static readonly PlayerId A = new(1), B = new(2);

    [Test]
    public static void StrikeMomentRewardsTheSweetSpot()
    {
        var window = GolfStrike.Window(false, Difficulty.Normal);
        var spot = (1 - GolfStrike.SweetSpot) * GolfStrike.Duration;
        Check.That(Math.Abs(GolfStrike.Deviation(spot, window)) < 1e-9, "sweet spot");
        Check.That(GolfStrike.Deviation(0, window) == -1 && GolfStrike.Deviation(2, window) == 1, "ends");
        Check.That(GolfStrike.Window(true, Difficulty.Normal) < window, "sand is narrower");
        Check.That(GolfStrike.Stroke(0).Distance > 1 && GolfStrike.Stroke(1).Distance < 0.9, "distance");
        Check.That(GolfStrike.WindOfHole(2) == GolfStrike.WindOfHole(2) && GolfStrike.WindOfHole(2).Speed <= GolfStrike.WindMax, "wind");
    }

    [Test]
    public static void RangeScoresBestBallFully()
    {
        Check.Equal(120, RangeRun.Points(0));
        Check.Equal(0, RangeRun.Points(30));
        var at = RangeRun.Land(0, 0, 0.5, 0, GolfStrike.Loft.Normal);
        Check.That(at.X > 50 && at.X < 75 && Math.Abs(at.Y) < 3, $"{at.X} {at.Y}");
    }

    [Test]
    public static void EveryMidgetLaneCanBeFinished()
    {
        var bed = new ActivityBed();
        foreach (var (id, lanes) in bed.System.Data.Midget)
        {
            Check.Equal(6, lanes.Length);
            foreach (var lane in lanes)
            {
                // a greedy player finds a shot that reaches the cup within six strokes
                Spot at = new(0, 0);
                var holed = false;
                for (var stroke = 0; stroke < MidgetRun.MaxStrokes && !holed; stroke++)
                {
                    var best = (At: at, Holed: false, Miss: double.MaxValue);
                    for (var heading = -1.2; heading <= 1.2 && !best.Holed; heading += 0.03)
                        for (var power = 0.1; power <= 1; power += 0.03)
                        {
                            var shot = MidgetRun.Strike(lane, at, heading, power, 0);
                            var miss = Math.Abs(shot.End.X - lane.CupX) + Math.Abs(shot.End.Y - lane.Length);
                            if (shot.Holed || miss < best.Miss) best = (shot.End, shot.Holed, miss);
                            if (shot.Holed) break;
                        }
                    (at, holed) = (best.At, best.Holed);
                }
                Check.That(holed, $"{id} length {lane.Length} par {lane.Par}");
            }
        }
    }

    [Test]
    public static void TurnsGoToTheFarthestBallAndTheHonourToTheBest()
    {
        var turns = new GolfTurns();
        turns.Join(A);
        turns.Join(B);
        Check.Equal(A, turns.Current(6)!.Value);
        turns.Struck(A, 5);
        Check.Equal(B, turns.Current(6)!.Value);
        turns.Struck(B, 20);
        Check.Equal(B, turns.Current(6)!.Value);
        turns.HoleDone(B, 2);
        turns.HoleDone(A, 4);
        Check.Equal(B, turns.Current(6)!.Value);
        turns.Leave(B);
        Check.Equal(A, turns.Current(6)!.Value);
    }
}

using Gde.Activities;
using Gde.Core;

namespace Gde.Tests;

/// <summary>What a participant sees of a game in the world, and the computer drivers of a race.</summary>
public static class ActivitySceneTests
{
    private static readonly PlayerId One = ActivityBed.One, Two = ActivityBed.Two;

    private static SceneFrame Capture(ActivityBed bed, PlayerId player)
    {
        var frame = new SceneFrame();
        frame.Capture(bed.System.ActivityOf(player)!, bed.System.RunOf(player)!, bed.System.Data, 0, 0);
        return frame;
    }

    private static SceneFrame RoundTrip(SceneFrame frame)
    {
        var bytes = new MemoryStream();
        using var writer = new BinaryWriter(bytes);
        frame.Write(writer);
        writer.Flush();
        bytes.Position = 0;
        var read = new SceneFrame();
        using var reader = new BinaryReader(bytes);
        Check.That(read.Read(reader), "unreadable");
        return read;
    }

    [Test]
    public static void EveryGameInTheWorldHasASceneThatSurvivesTheWire()
    {
        foreach (var (id, kind, actors) in new[]
        {
            ("voetbal", SceneKind.Football, 10), ("padel", SceneKind.Padel, 4), ("skatepark", SceneKind.Skate, 1),
            ("skatefiets", SceneKind.SkateBike, 1), ("kermis", SceneKind.Bumper, 6), ("regatta", SceneKind.Regatta, 4),
            ("duiken", SceneKind.Dive, 1), ("kartbaan", SceneKind.Race, 3),
        })
        {
            var bed = new ActivityBed();
            bed.Money.Give(One, 10);
            bed.Surroundings.Water = true;
            bed.GoTo(One, id);
            bed.Send(new StartActivity(One, id));
            bed.Step(3);
            var frame = Capture(bed, One);
            Check.Equal(kind, frame.Kind);
            Check.Equal(actors, frame.Actors.Count);
            var read = RoundTrip(frame);
            Check.That(read.Kind == kind && read.Activity == id && read.Actors.SequenceEqual(frame.Actors) && read.Marks.SequenceEqual(frame.Marks), id + " changed on the way");
        }
    }

    [Test]
    public static void TwoPlayersInOneMatchEachSeeTheirOwnFootballer()
    {
        var bed = new ActivityBed(2);
        bed.Send(new StartActivity(One, "voetbal"));
        bed.Send(new AnswerInvite(Two, true));
        var (mine, theirs) = (Capture(bed, One), Capture(bed, Two));
        var a = mine.Actors.FindIndex(x => (x.Flags & SceneFlags.Mine) != 0);
        var b = theirs.Actors.FindIndex(x => (x.Flags & SceneFlags.Mine) != 0);
        Check.That(a >= 0 && b >= 0 && a != b, $"seats {a} and {b}");
        Check.Equal(mine.Actors[a].Team, theirs.Actors[b].Team);
    }

    [Test]
    public static void ComputerDriversRaceAlongAndDecideThePlace()
    {
        var bed = new ActivityBed();
        bed.GoTo(One, "kartbaan");
        bed.Send(new StartActivity(One, "kartbaan"));
        var race = bed.Run<CheckpointRun>(One);
        Check.Equal(3, race.Rivals.Count);
        // standing still, the others get away and finish
        bed.Step(30 * 150);
        Check.Equal(4, race.Place);
        var trial = new ActivityBed();
        trial.GoTo(One, "kart-tijdattack");
        trial.Send(new StartActivity(One, "kart-tijdattack"));
        Check.Equal(0, trial.Run<CheckpointRun>(One).Rivals.Count);
    }

    [Test]
    public static void ADiverSwimsButNotOutOfTheWater()
    {
        var bed = new ActivityBed();
        bed.Surroundings.Water = true;
        bed.Surroundings.Depth = 5;
        bed.GoTo(One, "duiken");
        bed.Send(new StartActivity(One, "duiken"));
        var dive = bed.Run<DiveRun>(One);
        bed.Send(new ActivityControls(One, 1, 0, Buttons.None));
        bed.Step(30);
        Check.That(dive.U > 1.5 && dive.V == 0, $"swam to {dive.U},{dive.V}");
        bed.Step(30 * 60);
        Check.That(dive.U <= 45, $"swam {dive.U} m away");
        bed.Surroundings.Depth = 0;
        var at = dive.U;
        bed.Send(new ActivityControls(One, -1, 0, Buttons.None));
        bed.Step(30);
        Check.Equal(at, dive.U);
    }
}

using Gde.Linked.Audio;

namespace Gde.Tests;

public static class OneSongTests
{
    [Test]
    public static void NeverTwoSongsAtOnce()
    {
        var one = new OneSong();
        var random = new Random(31);
        Song[] all = [Song.Cue, Song.Theme, Song.Loop, Song.Radio];
        var wanted = Song.None;
        for (var frame = 0; frame < 20_000; frame++)
        {
            if (random.Next(20) == 0) wanted = OneSong.Wanted(random.Next(4) == 0, random.Next(4) == 0, random.Next(3) == 0, random.Next(2) == 0);
            var before = all.FirstOrDefault(s => one.Level(s) > 0);
            one.Step(wanted, 1.0 / 30);
            Check.That(all.Count(s => one.Level(s) > 0) <= 1, $"two songs at frame {frame}");
            var after = all.FirstOrDefault(s => one.Level(s) > 0);
            Check.That(before == Song.None || after == Song.None || before == after, $"no silence between {before} and {after}");
        }
    }

    [Test]
    public static void TheCueWinsAndTheOtherFadesFirst()
    {
        var one = new OneSong();
        for (var i = 0; i < 100; i++) one.Step(OneSong.Wanted(false, true, false, true), 0.1);
        Check.That(one.Level(Song.Theme) == 1, "the title song plays");
        one.Step(OneSong.Wanted(true, true, false, true), 0.1);
        Check.That(one.Level(Song.Cue) == 0 && one.Level(Song.Theme) > 0, "the cue waits");
        for (var i = 0; i < 100; i++) one.Step(OneSong.Wanted(true, true, false, true), 0.1);
        Check.That(one.Level(Song.Cue) == 1 && one.Level(Song.Theme) == 0 && one.Level(Song.Radio) == 0, "only the cue");
    }

    [Test]
    public static void NoJobBarkAtTheStartOrInAFilm()
    {
        Check.That(!BarkRules.JobStarted("M00", 0, false), "the opening is no job");
        Check.That(!BarkRules.JobStarted("M01", 0, true), "not over a film");
        Check.That(!BarkRules.JobStarted("M01", 1, false), "only at the start");
        Check.That(BarkRules.JobStarted("M01", 0, false), "a job somebody took");
    }
}

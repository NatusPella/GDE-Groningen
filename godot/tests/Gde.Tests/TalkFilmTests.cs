using Gde.Cutscenes;
using Gde.Story;

namespace Gde.Tests;

public static class TalkFilmTests
{
    [Test]
    public static void ATalkWithAFilmOfItsOwnKeepsIt()
    {
        var films = CutsceneLibrary.Load(Path.Combine(StoryRealWorldTests.Data(), "cutscenes"));
        foreach (var film in films.All.Where(f => f.Scenes.Length > 0))
        {
            var first = film.Scenes[0];
            var before = films.StartingWith(first);
            films.Forget(first);
            Check.That(ReferenceEquals(before, films.StartingWith(first)), first + " lost its film");
        }
    }

    [Test]
    public static void EveryTalkOfActEightCanBeStaged()
    {
        var content = StoryContent.Load(Path.Combine(StoryRealWorldTests.Data(), "story"));
        var films = CutsceneLibrary.Load(Path.Combine(StoryRealWorldTests.Data(), "cutscenes"));
        var staged = 0;
        foreach (var step in content.Steps)
            foreach (var id in step.Stages.Where(s => s.Kind == StageKind.Scene).SelectMany(s => s.Scenes))
            {
                if (films.Covers(id) || content.Scene(id) is not { } scene || !TalkFilm.Fits(scene)) continue;
                var film = TalkFilm.Build(scene, _ => false);
                var motion = new Choreography(film);
                for (var t = 0.0; t < film.Duration; t += 0.5) motion.Camera(t);
                Check.Equal(scene.Lines.Length, film.Lines.Length, id);
                // a close lens only with somebody speaking: the view can only check those
                foreach (var shot in film.Shots.Where(s => s.Shot is "close" or "reaction"))
                    Check.That(film.Lines.Any(l => l.At == shot.T && l.Actor is not null) || film.Lines.Any(l => l.Actor is not null && shot.T > l.At && shot.T < l.At + l.Dur), id + ": unchecked close shot");
                var run = 0;
                foreach (var shot in film.Shots)
                    Check.That((run = shot.Shot == "ots" ? run + 1 : 0) <= 3, id + ": too many over the shoulder");
                staged++;
            }
        Check.That(staged >= 30, $"only {staged} talks staged");
    }
}

public static class FilmRhythmTests
{
    [Test]
    public static void NeverMoreThanThreeOverTheShoulderInARow()
    {
        var files = Directory.GetFiles(Path.Combine(StoryRealWorldTests.Data(), "cutscenes"), "cutscenes.act*.json")
            .Where(f => !f.EndsWith("act1.json", StringComparison.Ordinal)).ToHashSet();
        var later = files.SelectMany(f => CutsceneLibrary.Parse(File.ReadAllText(f)).All).Select(f => f.Id).ToHashSet();
        foreach (var film in CutsceneLibrary.Load(Path.Combine(StoryRealWorldTests.Data(), "cutscenes")).All.Where(f => later.Contains(f.Id)))
        {
            var run = 0;
            foreach (var shot in film.Shots)
                Check.That((run = shot.Shot == "ots" ? run + 1 : 0) <= Coverage.MostInARow, film.Id);
        }
    }
}

using Gde.Cutscenes;
using Gde.Linked.Characters;

namespace Gde.Tests;

/// <summary>Every shot of every film, with the heads measured from the real figures.</summary>
public static class FilmFramingTests
{
    internal static readonly Lazy<CharacterRig[]> Rigs = new(() =>
    {
        var models = Path.Combine(RulesSource.Repo, "game", "models", "mensen");
        return [CharacterRig.Load(models, "man"), CharacterRig.Load(models, "vrouw")];
    });

    private static IEnumerable<(CutsceneDef Film, Choreography Staged, int Shot, double T)> Samples()
    {
        foreach (var film in CutsceneLibrary.Load(Path.Combine(RulesSource.Godot, "data-src", "cutscenes")).All)
        {
            var builds = film.Actors.Select(a => FilmHeads.Build(Rigs.Value, FilmHeads.Seed("speaker." + a.Id, a.Female))).ToArray();
            var staged = new Choreography(film, builds);
            for (var i = 0; i < film.Shots.Length; i++)
            {
                var start = film.Shots[i].T;
                var end = i + 1 < film.Shots.Length ? film.Shots[i + 1].T : film.Duration;
                if (end - start < 0.1) continue;
                foreach (var t in new[] { start + 0.03, (start + end) / 2, end - 0.03 })
                    yield return (film, staged, i, t);
            }
        }
    }

    private static void None(List<string> wrong, string what) =>
        Check.That(wrong.Count == 0, $"{wrong.Count} {what}: {string.Join("; ", wrong.Take(8))}");

    [Test]
    public static void HeadsAreMeasuredFromTheFigures()
    {
        foreach (var woman in new[] { false, true })
        {
            var build = FilmHeads.Build(Rigs.Value, FilmHeads.Seed("speaker.x", woman));
            Check.That(build.HeadY is > 1.3 and < 1.9 && build.HeadHalf is > 0.09 and < 0.3, $"standing {build}");
            Check.That(build.SitHeadY < build.HeadY - 0.2 && build.SitHeadY > build.SeatContact, $"sitting {build}");
        }
    }

    [Test]
    public static void EveryShotHoldsTheHeadsItIsAbout()
    {
        var wrong = new List<string>();
        var checkedHeads = 0;
        foreach (var (film, staged, shot, t) in Samples())
        {
            var camera = staged.Camera(t);
            foreach (var actor in staged.Subjects(shot, t))
            {
                var (at, half) = staged.Head(actor, t);
                checkedHeads++;
                foreach (var h in (ReadOnlySpan<double>)[at.H + half, at.H - half])
                {
                    var (x, y, depth) = camera.Project(at with { H = h });
                    if (depth <= 0.2 || Math.Abs(x) > 1 || Math.Abs(y) > 0.8)
                        wrong.Add($"{film.Id} shot {shot} at {t:0.0}: {film.Actors[actor].Id} at {x:0.00},{y:0.00}");
                }
            }
        }
        Check.That(checkedHeads > 1000, $"only {checkedHeads} heads checked");
        None(wrong, "heads out of frame");
    }

    [Test]
    public static void EveryShotWithALineShowsItsSpeakerUnobstructed()
    {
        var wrong = new List<string>();
        var rooms = SetSight.Load(Path.Combine(RulesSource.Godot, "data-src"));
        foreach (var film in CutsceneLibrary.Load(Path.Combine(RulesSource.Godot, "data-src", "cutscenes")).All)
        {
            var staged = new Choreography(film, film.Actors.Select(a => FilmHeads.Build(Rigs.Value, FilmHeads.Seed("speaker." + a.Id, a.Female))).ToArray());
            foreach (var (shot, line) in SpeakerShots.Broken(film, staged, film.Set is null ? null : rooms.GetValueOrDefault(film.Set)))
                wrong.Add($"{film.Id} shot {shot} {film.Shots[shot].Shot}: {film.Lines[line].Actor}");
        }
        None(wrong, "shots that lose their speaker");
    }

    [Test]
    public static void TheMissionFilmsOfTheDriveAndTheToastAreThere()
    {
        var films = CutsceneLibrary.Load(Path.Combine(RulesSource.Godot, "data-src", "cutscenes")).All.ToDictionary(f => f.Id);
        var drive = films["M09.intro"];
        Check.That(drive.Shots[^1].Shot == "dolly" && drive.Duration - drive.Shots[^1].T >= 7, "no drive along the road");
        // the clock of the walk past the tents stands still while the toast plays
        var toast = films["M16.2"];
        var walk = System.Text.Json.JsonDocument.Parse(File.ReadAllText(Path.Combine(RulesSource.Godot, "data-src", "story", "act3.json"))).RootElement
            .GetProperty("steps").EnumerateArray().First(s => s.GetProperty("id").GetString() == "M16")
            .GetProperty("stages").EnumerateArray().First(s => s.GetProperty("kind").GetString() == "route");
        Check.That(walk.GetProperty("clockHold").GetDouble() >= toast.Duration, "the clock runs during the toast");
    }

    [Test]
    public static void TheCameraIsNeverInsideAHead()
    {
        var wrong = new List<string>();
        foreach (var (film, staged, shot, t) in Samples())
        {
            var camera = staged.Camera(t).At;
            if (camera.H < 0.05) wrong.Add($"{film.Id} shot {shot}: under the floor");
            for (var i = 0; i < film.Actors.Length; i++)
            {
                if (!staged.Visible(i, t)) continue;
                var head = staged.Head(i, t).At;
                if (Math.Sqrt(Math.Pow(head.F - camera.F, 2) + Math.Pow(head.S - camera.S, 2) + Math.Pow(head.H - camera.H, 2)) < 0.25)
                    wrong.Add($"{film.Id} shot {shot} at {t:0.0}: in {film.Actors[i].Id}");
            }
        }
        None(wrong, "cameras inside someone");
    }

    [Test]
    public static void NoShotInASetShowsABareWall()
    {
        var wrong = new List<string>();
        foreach (var (film, staged, shot, t) in Samples())
            if (film.Set is not null && !staged.ShowsSomething(staged.Camera(t), t))
                wrong.Add($"{film.Id} shot {shot} at {t:0.0}");
        None(wrong, "shots of a wall");
    }
}

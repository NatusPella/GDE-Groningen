using System.Runtime.CompilerServices;
using System.Text.Json;
using Gde.Cutscenes;
using Gde.Linked.Audio;

namespace Gde.Tests;

public static class FilmLookTests
{
    private static string Root([CallerFilePath] string here = "") => Path.GetFullPath(Path.Combine(here, "..", "..", ".."));

    private static CutsceneDef[] Films() => [.. CutsceneLibrary.Load(Path.Combine(Root(), "data-src", "cutscenes")).All];

    [Test]
    public static void ScenesKeepTheirSoundAndLight()
    {
        var films = Films();
        Check.That(films.Count(f => f.Ambience is not null) >= 150, "ambience was lost in the export");
        Check.That(films.SelectMany(f => f.Fx).Count(f => f.Fx == "sfx") >= 190, "staged sounds were lost");
        Check.That(films.SelectMany(f => f.Shots).Count(s => s.Light is not null) >= 1200, "shot light was lost");
        var keys = JsonDocument.Parse(File.ReadAllText(Path.Combine(Root(), "data-src", "audio", "sfx.json"))).RootElement
            .EnumerateObject().Select(p => p.Name).ToHashSet();
        // the names AudioDirector.PlayFx translates itself
        string[] renamed = ["bell", "caw", "door_open", "horn", "splash", "flap", "splat", "shout", "bonk", "fx"];
        var unknown = films.SelectMany(f => f.Fx).Where(f => f.Fx == "sfx").Select(f => f.Kind!).Distinct()
            .Where(k => !renamed.Contains(k) && !k.StartsWith("synth_", StringComparison.Ordinal) && !keys.Contains(k) && !keys.Contains(k + "_0")).ToArray();
        Check.That(unknown.Length == 0, "no such sound: " + string.Join(' ', unknown));
        Check.That(films.SelectMany(f => f.Actors).Any(a => a.Female), "nobody is a woman");
    }

    [Test]
    public static void EveryAmbienceChangesWhatIsHeard()
    {
        var world = new EnvironmentState(Hour: 21, Rain: 0.4, Density: 0.5, ClosedCabin: true);
        foreach (var ambience in Films().Select(f => f.Ambience).OfType<string>().Distinct())
        {
            var heard = FilmSurroundings.Of(ambience, world);
            Check.Equal(21.0, heard.Hour);
            Check.Equal(0.4, heard.Rain);
            Check.That(!heard.ClosedCabin, ambience + ": still in the car");
            Check.That(heard.Indoors == ambience.StartsWith("binnen:", StringComparison.Ordinal), ambience);
            Check.That(heard != world with { ClosedCabin = false }, ambience + ": unknown ambience");
        }
    }

    [Test]
    public static void ColourTemperatureRunsFromWarmToCool()
    {
        var (warm, cool) = (ShotLight.Colour(2700), ShotLight.Colour(12000));
        Check.That(warm.R == 1 && warm.B < 0.7f, "warm light is red");
        Check.That(cool.B == 1 && cool.R < 0.9f, "cool light is blue");
        Check.Equal(0.0, FilmSurroundings.MusicKeep("uit"));
        Check.Equal(1.0, FilmSurroundings.MusicKeep(null));
    }
}

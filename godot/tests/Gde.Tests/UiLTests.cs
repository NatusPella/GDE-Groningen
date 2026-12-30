using Gde.Cutscenes;

namespace Gde.Tests;

/// <summary>The first look of a new player: the opening film never leaves the screen black.</summary>
public static class UiLTests
{
    [Test]
    public static void TheOpeningHasNoBlackShot()
    {
        var films = CutsceneLibrary.Load(Path.Combine(RulesSource.Godot, "data-src", "cutscenes")).All
            .Where(f => f.Id.StartsWith("opening-", StringComparison.Ordinal)).ToArray();
        Check.That(films.Length == 4, $"{films.Length} opening films");
        foreach (var film in films)
        {
            Check.That(film.Shots[0].T == 0, $"{film.Id} starts without a picture");
            Check.That(film.Shots.All(s => s.Shot != "black"), $"{film.Id} has a black shot");
        }
    }
}

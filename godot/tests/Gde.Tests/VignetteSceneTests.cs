using Gde.Pedestrians;

namespace Gde.Tests;

/// <summary>Issue 1715: the full set of living scenes, their props and the concert.</summary>
public static class VignetteSceneTests
{
    [Test]
    public static void EveryScenePropCanBeDrawn()
    {
        Check.That(Vignettes.Catalogue.Length >= 25, "the scenes of the old game");
        foreach (var scene in Vignettes.Catalogue.Append(Vignettes.Scene(Vignettes.ConcertIndex, 1)))
            foreach (var prop in scene.Props)
                Check.That(Gde.Cutscenes.PropShapes.Of(prop.Kind) is { Length: > 0 }, $"{scene.Id}: {prop.Kind}");
    }

    [Test]
    public static void TheBandPlaysOnFridayEveningForEveryoneAlike()
    {
        // day 1 is a Friday
        Check.That(Vignettes.Concert(1, 21.5), "Friday evening");
        Check.That(!Vignettes.Concert(1, 15), "not in the afternoon");
        var scene = Vignettes.Scene(Vignettes.ConcertIndex, 1);
        Check.That(scene.Roles.Length > Vignettes.Band + 20 && scene.Roles.Length <= Vignettes.MaxFigures, "a band and a crowd");
        Check.That(scene.Roles.SequenceEqual(Vignettes.Scene(Vignettes.ConcertIndex, 1).Roles), "the same on every screen");
    }
}

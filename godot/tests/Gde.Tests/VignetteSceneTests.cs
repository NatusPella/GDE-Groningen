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

/// <summary>Issue 1694: the haze as seen from the air.</summary>
public static class AerialHazeTests
{
    [Test]
    public static void TheFieldsStayClearFromTheAirAndMistStays()
    {
        const float street = 0.00035f;
        Check.That(Gde.Linked.Atmosphere.MorningMist.FromAbove(street, 0, 0) == street, "unchanged on the street");
        var air = Gde.Linked.Atmosphere.MorningMist.FromAbove(street, 1, 0);
        Check.That(MathF.Exp(-air * 2000) > 0.8f, "clear at two kilometres");
        Check.That(Gde.Linked.Atmosphere.MorningMist.FromAbove(street, 1, 1) == street, "a misty day stays misty");
    }
}

/// <summary>Issue 1715: the busy places, the diving bird and what cyclists take along.</summary>
public static class BusyStreetTests
{
    [Test]
    public static void BusyPlacesFillAtRushHourAndEmptyAtNight()
    {
        var station = Vignettes.FirstBustle;
        Check.That(Vignettes.Bustle(station, 17, 0) == Vignettes.MostBustle && Vignettes.Bustle(station, 3, 0) == 0, "rush and night");
        Check.That(Vignettes.Bustle(station, 17, 1) < Vignettes.Bustle(station, 17, 0), "fewer in the rain");
        for (var spot = station; spot < Vignettes.Spots.Length; spot++)
        {
            var scene = Vignettes.Scene(Vignettes.BustleIndex(spot, 17, 0), 2);
            Check.That(scene.Roles.Length == Vignettes.Bustle(spot, 17, 0) && scene.Spot == spot, "the people of this spot");
        }
    }

    [Test]
    public static void TheBirdDivesToTheWaterAndComesBack()
    {
        Check.That(Vignettes.BirdFlight(0).Height > 5, "circling");
        Check.That(Vignettes.BirdFlight(9 * 0.875).Height < 0.1, "down at the water");
        Check.That(Vignettes.BirdFlight(9).Height > 5, "up again");
    }

    [Test]
    public static void SomeCyclistsTakeAFriendOrACrate()
    {
        var all = Enumerable.Range(0, 4000).Select(Gde.Traffic.RiderExtras.Of).ToArray();
        Check.That(all.Count(e => e == Gde.Traffic.RiderExtra.Passenger) is > 100 and < 600, "a friend now and then");
        Check.That(all.Count(e => e == Gde.Traffic.RiderExtra.Crate) is > 250 and < 900, "a crate more often");
        Check.That(all.Count(e => e == Gde.Traffic.RiderExtra.None) > 2500, "most ride alone");
    }
}

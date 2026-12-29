using Gde.Breakables;
using Gde.Forum;
using Gde.Vehicles;
using Gde.World;

namespace Gde.Tests;

public static class StandingBikeTests
{
    [Test]
    public static void ASpotHasTheSameBicycleOnEveryScreen()
    {
        // the position of a client differs below the decimetre only through the float of the tile
        Check.Equal(StandingBikes.At(368.84, 75.17), StandingBikes.At(368.8400001, 75.1699999));
        var seen = Enumerable.Range(0, 2000).Select(i => StandingBikes.At(i * 0.9, i * 0.37)).ToList();
        var catalog = VehicleTests.Catalog();
        Check.That(seen.All(b => catalog[b.Model].Family == VehicleFamily.Bicycle), "not a bicycle");
        Check.That(seen.Select(b => b.Model).Distinct().Count() >= 8, "too few models");
        Check.That(seen.Select(b => b.Paint).Distinct().Count() >= 8, "too few colours");
    }

    [Test]
    public static void NoBicycleOrPostStandsBeforeTheForumEntrance()
    {
        // where the baked world has one lying before the main door and a lantern before the name
        Check.That(Clearance.Blocks(InstanceKind.BikeDown, 334.16, 75.90), "the fallen bicycle stays");
        Check.That(Clearance.Blocks(InstanceKind.Lantern, 336.21, 74.93), "the lantern stays");
        // a row beside the café and a lantern across the square are left alone
        var (x, y) = ForumPlan.ToWorld(8.6, 19.6);
        Check.That(!Clearance.Blocks(InstanceKind.Bike, x, y), "a bicycle away from the doors went");
        Check.That(!Clearance.Blocks(InstanceKind.Lantern, 365.16, 75.71), "a far lantern went");
        Check.That(!Clearance.Blocks(InstanceKind.Bench, 334.16, 75.90), "a bench went");
    }
}

using Gde.Core;
using Gde.Vehicles;

namespace Gde.Tests;

public static class FleetTests
{
    [Test]
    public static void EveryVehicleOfTheStreetIsInTheRegisterWithAPaint()
    {
        var catalog = VehicleTests.Catalog();
        var seen = new HashSet<string>();
        for (var i = 0; i < 60000; i++)
        {
            var variant = TrafficLooks.Variant(i * 40503 * 256, i % 6, i % 24);
            foreach (var look in (ReadOnlySpan<TrafficLook>)[TrafficLooks.Of(false, variant), TrafficLooks.Of(true, variant), TrafficLooks.Of(false, variant, parked: true)])
            {
                seen.Add(look.Model);
                _ = catalog[look.Model];
                Check.That(look.Paint >= 1 && look.Paint <= TrafficLooks.Paints.Length, $"{look.Model}: paint {look.Paint}");
            }
        }
        // the force only drives its newest cars
        var missing = catalog.All.Select(s => s.Id)
            .Where(id => (id.EndsWith("-oud") || id.StartsWith("truck-")) && !id.StartsWith("achtervolger") && !id.StartsWith("surveillant") && !seen.Contains(id));
        Check.Equal("", string.Join(" ", missing));
        foreach (var id in new[] { "herenfiets", "bezorgfiets", "tokkie", "nieuwsbus", "ambulance", "poen", "dorpsgek", "stadsritje" })
            Check.That(seen.Contains(id), "never seen: " + id);
    }

    [Test]
    public static void TheSameVariantIsTheSameVehicleAndTheNeighbourhoodCounts()
    {
        var student = 0;
        var chic = 0;
        for (var i = 0; i < 4000; i++)
        {
            var random = i * 40503 * 256;
            Check.Equal(TrafficLooks.Of(false, TrafficLooks.Variant(random, 1, 14)), TrafficLooks.Of(false, TrafficLooks.Variant(random, 1, 14)));
            if (TrafficLooks.Of(false, TrafficLooks.Variant(random, 1, 14)).Kind == "roestbak") student++;
            if (TrafficLooks.Of(false, TrafficLooks.Variant(random, 2, 14)).Kind == "roestbak") chic++;
        }
        Check.That(student > 1000 && chic == 0, $"rust buckets: {student} in the student quarter, {chic} in the villas");
    }

    [Test]
    public static void ABusBringsItsRearAndCannotLoseIt()
    {
        var vehicles = new VehicleSystem(VehicleTests.Catalog(), new VehicleTests.TestWorld());
        var bus = vehicles.Spawn("stadsbus", 0, 0);
        Check.Equal(2, vehicles.Vehicles.Count);
        var rear = vehicles.Find(bus.Towing!.Value)!;
        Check.Equal("stadsbus-achter", rear.Spec.Id);
        Check.That(Math.Abs(rear.X + bus.Spec.Length / 2 + rear.Spec.Length / 2) < 1e-6, $"rear at {rear.X}");
        var saved = vehicles.Save();
        vehicles.Load(saved);
        Check.Equal(2, vehicles.Vehicles.Count);
        vehicles.Remove(bus.Id);
        Check.Equal(0, vehicles.Vehicles.Count);
    }
}

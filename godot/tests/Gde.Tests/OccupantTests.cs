using Gde.Traffic;
using Gde.Vehicles;

namespace Gde.Tests;

public static class OccupantTests
{
    private static readonly VehicleCatalog Catalog =
        VehicleCatalog.Parse(File.ReadAllText(Path.Combine(InteriorSupport.Root(), "data-src", "vehicles", "vehicles.json")));

    private static bool Road(VehicleSpec s) => s.Family is VehicleFamily.Car or VehicleFamily.Truck or VehicleFamily.Bus or VehicleFamily.Tractor;

    [Test]
    public static void EveryMovingVehicleHasADriver()
    {
        foreach (var spec in Catalog.All.Where(Road))
        {
            Check.That(Occupants.Manned(spec, 8, null, false), spec.Id + ": moving");
            Check.That(Occupants.Manned(spec, -2, null, false), spec.Id + ": reversing");
            Check.That(Occupants.Manned(spec, 0, true, false), spec.Id + ": waiting at a light");
        }
        for (var variant = 0; variant < 5000; variant++)
        {
            var rig = TrafficRigs.Of(variant);
            var spec = Catalog[rig.Model];
            Check.That(spec.TwoWheeled || Occupants.Manned(spec, 8, true, false), rig.Model + ": traffic without driver");
        }
        Check.That(!Occupants.Manned(Catalog["mug"], 0, null, false), "a parked car is empty");
        Check.That(!Occupants.Manned(Catalog["mug"], 4, false, false), "a car rolling on after its driver jumped out");
    }

    [Test]
    public static void OccupantsNeverExceedSeats()
    {
        foreach (var spec in Catalog.All)
        {
            var places = Occupants.Places(spec);
            Check.That(places.Length <= Math.Max(0, spec.Seats), spec.Id + ": more places than seats");
            foreach (var key in Enumerable.Range(0, 3000))
                Check.That(Occupants.Passengers(key, spec) + 1 <= Math.Max(1, spec.Seats), spec.Id + ": too many");
            foreach (var place in places)
                Check.That(Math.Abs(place.Right) <= spec.Width / 2 && Math.Abs(place.Along) <= spec.Length / 2, spec.Id + ": a seat outside the vehicle");
        }
    }

    [Test]
    public static void APaddlerStandsAndAPedalBoatIsSatOnAChair()
    {
        foreach (var id in (string[])["boot-sup", "boot-supWit"])
        {
            Check.That(Occupants.Places(Catalog[id])[0].Standing, id + ": stands on the board");
            Check.That(Boarding.Stands(Catalog[id]), id + ": stepped on, not sat on");
        }
        Check.That(Occupants.Places(Catalog["waterfiets"])[0].Right < -0.2, "on the left chair, not through the backrest between them");
        Check.That(!Occupants.Places(Catalog["kano"])[0].Standing, "a canoe is sat in");
    }

    [Test]
    public static void ACarIsSometimesFullAndMostlyNot()
    {
        foreach (var id in (string[])["mug", "escapade", "klusbus", "bakwagen", "stadsbus"])
        {
            var spec = Catalog[id];
            var most = Occupants.Places(spec).Length - 1;
            var all = Enumerable.Range(0, 12000).Select(k => Occupants.Passengers(k * 977 + 5, spec)).ToList();
            var full = all.Count(n => n == most) / 12000.0;
            Check.That(full is > 1.0 / 16 and < 1.0 / 8, $"{id}: full {full:0.000}");
            if (spec.Family != VehicleFamily.Bus) Check.That(all.Count(n => n == 0) > 12000 * 0.55, id + ": mostly the driver alone");
        }
        Check.Equal(Occupants.Passengers(77, Catalog["mug"]), Occupants.Passengers(77, Catalog["mug"]));
        Check.That(Enumerable.Range(0, 500).All(k => Occupants.Passengers(k, Catalog["stormvogel"]) == 0), "one seat, nobody behind");
    }
}

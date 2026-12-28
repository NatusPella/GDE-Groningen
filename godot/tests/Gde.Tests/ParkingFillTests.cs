using Gde.Vehicles;

namespace Gde.Tests;

public static class ParkingFillTests
{
    [Test]
    public static void TheStreetIsFullerAtNight()
    {
        var night = Enumerable.Range(1, 2000).Count(k => ParkingFill.Taken(k, 3, 2, false));
        var noon = Enumerable.Range(1, 2000).Count(k => ParkingFill.Taken(k, 3, 13, false));
        Check.That(night > 1850 && noon is > 1000 and < 1400, $"night {night}, noon {noon}");
        Check.That(Enumerable.Range(1, 2000).All(k => !ParkingFill.Taken(k, 3, 13, false) || ParkingFill.Taken(k, 3, 2, false)), "cars only leave during the day");
    }
}

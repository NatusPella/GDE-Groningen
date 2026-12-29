using Gde.Linked.Driving;
using Gde.Vehicles;

namespace Gde.Tests;

internal static class CarTelemetryTests
{
    [Test]
    public static void SlipAngleShowsHowFarItSlides()
    {
        var vehicles = new VehicleSystem(VehicleTests.Catalog(), new VehicleTests.TestWorld());
        var v = vehicles.Spawn("mug", 0, 0);
        v.Speed = 20;
        var straight = CarTelemetry.Of(v, 1, 40, 0);
        v.DriftY = 20;
        var sliding = CarTelemetry.Of(v, 0.5, 40, 0.5);
        Check.That(straight.Slip == 0 && Math.Abs(sliding.Slip - 45) < 0.01 && sliding.Kmh == 72, "45 degrees to the right");
        Check.That(sliding.MaxYaw < straight.MaxYaw && sliding.Text("mug").Contains("sliphoek 45.0"), "less grip, less turning");
    }
}

using Gde.Core;
using Gde.Economy;
using Gde.Vehicles;

namespace Gde.Tests;

public static class ImplementTests
{
    [Test]
    public static void ImplementStateFitsAboveTheArmCode()
    {
        var code = VehicleWear.ArmCode(0.7, 1.8) | VehicleWear.ImplementCode(1 + (int)FarmTask.Spray, 0.4, true);
        var (work, load, broken) = VehicleWear.Implement(code);
        Check.That(work == 1 + (int)FarmTask.Spray && Math.Abs(load - 0.4) < 0.05 && broken, "the implement comes back");
        Check.Equal(VehicleWear.ArmCode(0.7, 1.8), code & 4095);
    }

    [Test]
    public static void ImplementStateIsSaved()
    {
        var vehicles = new VehicleSystem(VehicleTests.Catalog(), new VehicleTests.TestWorld());
        var tractor = vehicles.Spawn("trekker", 0, 0);
        (tractor.Work, tractor.Load, tractor.ImplementBroken) = (3, 0.4f, true);
        var copy = new VehicleSystem(VehicleTests.Catalog(), new VehicleTests.TestWorld());
        copy.Load(vehicles.Save());
        var back = copy.Find(tractor.Id)!;
        Check.That(back.Work == 3 && Math.Abs(back.Load - 0.4f) < 0.001f && back.ImplementBroken, "type, level and damage come back");
    }
}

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
}

using Gde.Ui;

namespace Gde.Tests;

public static class CargoHoldTests
{
    [Test]
    public static void EveryKindOfHoldIsFilledWithinItsOpening()
    {
        Check.Equal(HoldKind.Van, CargoHold.KindOf("klusbus", false, true));
        Check.Equal(HoldKind.None, CargoHold.KindOf("tankwagen", true, false));
        foreach (var kind in new[] { HoldKind.Van, HoldKind.Truck, HoldKind.Trunk, HoldKind.CashVan })
        {
            var boxes = CargoHold.Boxes(kind, 2, 7);
            var (sill, high) = CargoHold.Opening(kind);
            Check.That(boxes.Count > 1, "filled");
            Check.That(boxes.All(b => b.Y - b.High / 2 >= sill - 0.001f && b.Y + b.High / 2 <= sill + high && Math.Abs(b.X) + b.Wide / 2 <= 1), "inside");
            Check.That(boxes.SequenceEqual(CargoHold.Boxes(kind, 2, 7)), "the same every time");
        }
    }
}

using Gde.Pedestrians;

namespace Gde.Tests;

public static class TerraceTests
{
    [Test]
    public static void TwoChairsFaceEachOtherAndATakenOneIsSkipped()
    {
        var seats = TerraceSeats.At(10, 10, 0);
        Check.That(Math.Abs(seats[0].Heading + Math.PI - seats[1].Heading) < 1e-9, "not face to face");
        var terraces = new TerraceSeats([(10, 10, 0)]);
        var first = terraces.Free(seats[0].X, seats[0].Y, 3, _ => false);
        Check.That(first is { } a && a == seats[0], "nearest chair");
        var other = terraces.Free(seats[0].X, seats[0].Y, 3, seat => seat == seats[0]);
        Check.That(other is { } b && b == seats[1], "the other chair");
        Check.That(!TerraceSeats.Open(9, 0) && !TerraceSeats.Open(14, 0.8) && TerraceSeats.Open(14, 0), "opening");
    }
}

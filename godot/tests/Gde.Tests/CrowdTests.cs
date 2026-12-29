using Gde.Interiors;

namespace Gde.Tests;

public static class CrowdTests
{
    [Test]
    public static void RoomsFillWithTheHourAndStaffStay()
    {
        Check.That(Crowd.At("winkel", "bakker", 8) > Crowd.At("winkel", "bakker", 2), "a bakery is busy at breakfast");
        Check.That(Crowd.At("kerk", null, 10) == 1, "full on the key point");
        Check.That(Crowd.Present(new Person("barman", 0, 0, Face.Door, true), 7, 3, 0), "staff are always there");
        var guest = new Person("klant", 0, 0, Face.Door, false);
        Check.That(!Crowd.Present(guest, 7, 3, 0), "nobody at level 0");
        Check.That(Crowd.Present(guest, 7, 3, 1), "everybody at level 1");
    }
}

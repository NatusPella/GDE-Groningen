namespace Gde.Interiors;

public enum DoorAnswer { Open, Empty, Night, Refused, Cleaning, Busy }

/// <summary>
/// Who opens the door of a flat or a hotel room (interiorflat.js aptAccess, hotelAccess): fixed per door and per hour,
/// so every player gets the same answer.
/// </summary>
public static class FlatAccess
{
    private const double EmptyShare = 0.12, Cleaned = 0.3;

    public static DoorAnswer Ring(ulong building, int floor, int number, double hour)
    {
        var door = DoorSeed((uint)building, floor, number);
        if (First(door ^ 0x3c6ef372) < EmptyShare) return DoorAnswer.Empty;
        if (hour < 8 || hour >= 22) return DoorAnswer.Night;
        return First(door ^ unchecked((uint)((int)Math.Floor(hour) + 1) * 0x9e3779b1)) < 0.6 ? DoorAnswer.Open : DoorAnswer.Refused;
    }

    public static DoorAnswer HotelRoom(ulong building, int floor, int number) =>
        First(DoorSeed((uint)building, floor, number) ^ 0x85ebca6b) < Cleaned ? DoorAnswer.Cleaning : DoorAnswer.Busy;

    private static uint DoorSeed(uint seed, int floor, int number) =>
        unchecked(seed ^ (uint)(floor + 3) * 0x27d4eb2f ^ (uint)number * 0x165667b1);

    // the first number of mulberry32 (rng.js)
    private static double First(uint seed)
    {
        unchecked
        {
            var a = seed + 0x6D2B79F5;
            var t = (a ^ (a >> 15)) * (a | 1);
            t ^= t + (t ^ (t >> 7)) * (t | 61);
            return (t ^ (t >> 14)) / 4294967296.0;
        }
    }
}

namespace Gde.Vehicles;

/// <summary>
/// The lamps of a vehicle that can break, one bit each. World state: the same for every player, sent with the vehicle,
/// saved with it and whole again after a repair.
/// </summary>
[Flags]
public enum LampParts : ushort
{
    None = 0,
    HeadLeft = 1,
    HeadRight = 2,
    TailLeft = 4,
    TailRight = 8,
    BrakeLeft = 16,
    BrakeRight = 32,
    IndicatorFrontLeft = 64,
    IndicatorFrontRight = 128,
    IndicatorRearLeft = 256,
    IndicatorRearRight = 512,
    Reverse = 1024,
    Beacons = 2048,
    All = 4095,
}

/// <summary>What a crash or a bullet breaks. Positions are relative to the middle of the vehicle, in its own frame.</summary>
public static class VehicleLamps
{
    // from this far towards an end a hit reaches the lamps there
    private const double End = 0.45, Centre = 0.15;

    /// <param name="ahead">Where the hit was: 1 the nose, -1 the tail.</param>
    /// <param name="right">1 the right flank, -1 the left.</param>
    /// <param name="closing">Closing speed in m/s.</param>
    public static LampParts Crash(double ahead, double right, double closing)
    {
        if (closing < 4) return LampParts.None;
        if (closing >= 16) return LampParts.All;
        var hit = LampParts.None;
        if (ahead > End)
        {
            hit |= Sides(right, LampParts.HeadLeft, LampParts.HeadRight);
            if (closing >= 6) hit |= Sides(right, LampParts.IndicatorFrontLeft, LampParts.IndicatorFrontRight);
        }
        else if (ahead < -End)
        {
            hit |= Sides(right, LampParts.TailLeft, LampParts.TailRight);
            if (closing >= 6) hit |= Sides(right, LampParts.BrakeLeft | LampParts.IndicatorRearLeft, LampParts.BrakeRight | LampParts.IndicatorRearRight);
            if (closing >= 8) hit |= LampParts.Reverse;
        }
        else if (closing >= 11) hit |= LampParts.Beacons;
        return hit;
    }

    /// <summary>One bullet breaks one lamp where it struck: the first that is still whole there.</summary>
    public static LampParts Shot(double ahead, double right, LampParts broken)
    {
        var left = right < 0;
        ReadOnlySpan<LampParts> at = ahead > End
            ? [left ? LampParts.HeadLeft : LampParts.HeadRight, left ? LampParts.IndicatorFrontLeft : LampParts.IndicatorFrontRight]
            : ahead < -End
                ? [left ? LampParts.TailLeft : LampParts.TailRight, left ? LampParts.BrakeLeft : LampParts.BrakeRight,
                    left ? LampParts.IndicatorRearLeft : LampParts.IndicatorRearRight, LampParts.Reverse]
                : [LampParts.Beacons];
        foreach (var part in at)
            if ((broken & part) == 0) return part;
        return LampParts.None;
    }

    // dead centre takes both
    private static LampParts Sides(double right, LampParts left, LampParts other) =>
        right < -Centre ? left : right > Centre ? other : left | other;
}

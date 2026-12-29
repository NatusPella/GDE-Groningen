namespace Gde.Vehicles;

/// <summary>
/// How full the kerb is (game/js/parkeerbezetting.js, the residential curve): full at night, half empty during a
/// working day. Fixed by place, day and hour, so every player sees the same street.
/// </summary>
public static class ParkingFill
{
    private const double Full = 0.92;
    private static readonly (double Hour, double Share)[] Week = [(0, 0.92), (6, 0.9), (8, 0.72), (11, 0.55), (16, 0.55), (18, 0.72), (21, 0.86), (24, 0.92)];
    private static readonly (double Hour, double Share)[] Weekend = [(0, 0.9), (8, 0.82), (12, 0.66), (17, 0.68), (21, 0.84), (24, 0.9)];

    public static double Share(double hour, bool weekend)
    {
        var curve = weekend ? Weekend : Week;
        var h = (hour % 24 + 24) % 24;
        var i = 1;
        while (i < curve.Length - 1 && curve[i].Hour < h) i++;
        var (from, to) = (curve[i - 1], curve[i]);
        return from.Share + (to.Share - from.Share) * (h - from.Hour) / (to.Hour - from.Hour);
    }

    /// <summary>Whether the place is taken now; a place keeps its own number for the whole day.</summary>
    public static bool Taken(long key, int day, double hour, bool weekend)
    {
        var mixed = unchecked(((ulong)key ^ ((ulong)day * 0x9E3779B97F4A7C15ul)) * 0xff51afd7ed558ccdul);
        return (mixed >> 11) * (1.0 / (1ul << 53)) * Full < Share(hour, weekend);
    }
}

namespace Gde.Town;

/// <summary>
/// The lorries of your own chain on the road (game/js/chaintrucks.js): each link with lorries has some driving to the
/// next one and back, from seven in the morning. Where one is follows from the clock, so nothing is stored or sent.
/// </summary>
public static class ChainTrucks
{
    public const double Speed = 12, Loading = 20, ShiftStart = 7;
    public const int MostPerLink = 3, MostSeen = 4;
    public const double ShowRange = 230, DropRange = 330;

    /// <summary>How far along the way (0 at the start, 1 at the end) and whether it is on the way back; null off duty.</summary>
    public static (double Along, bool Back)? At(double distance, double daySeconds, double hour, int index, int count)
    {
        if (hour < ShiftStart || distance <= 0 || count <= 0) return null;
        var drive = distance / Speed;
        var cycle = 2 * (drive + Loading);
        var t = (daySeconds + cycle * index / count) % cycle;
        if (t < Loading) return (0, false);
        if (t < Loading + drive) return ((t - Loading) / drive, false);
        if (t < 2 * Loading + drive) return (1, true);
        return (1 - (t - 2 * Loading - drive) / drive, true);
    }
}

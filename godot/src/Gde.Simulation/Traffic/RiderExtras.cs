namespace Gde.Traffic;

public enum RiderExtra : byte { None, Passenger, Crate }

/// <summary>
/// Who on a city bicycle in traffic has somebody on the luggage rack or a crate on it. From the seed of the rider alone,
/// so every screen shows the same.
/// </summary>
public static class RiderExtras
{
    public static RiderExtra Of(int seed)
    {
        var roll = ((uint)seed * 2654435761u >> 16) % 40;
        return roll < 3 ? RiderExtra.Passenger : roll < 8 ? RiderExtra.Crate : RiderExtra.None;
    }
}

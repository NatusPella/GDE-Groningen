namespace Gde.Services;

/// <summary>
/// The public of an event stays a while after it is over and drifts off in thirds (issue 1681). Every screen counts
/// this for itself from the moment the agenda, which is the same for everyone, says the event ended.
/// </summary>
public static class EventLinger
{
    public const double Seconds = 90;
    private const int Waves = 3;

    /// <summary>How many of <paramref name="crowd"/> still stand <paramref name="since"/> seconds after the end.</summary>
    public static int Remaining(int crowd, double since) =>
        since >= Seconds ? 0 : crowd - (int)(Math.Max(0, since) / (Seconds / Waves)) * crowd / Waves;
}

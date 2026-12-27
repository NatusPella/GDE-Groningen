namespace Gde.Activities;

/// <summary>
/// An egg that has not been found calls softly, more often and higher as you come closer (#1641,
/// game/js/lokgeluid.js). Local to each player's own screen; nothing goes over the network.
/// </summary>
public struct Lure
{
    public const double Range = 40, Closest = 2.5;

    private double _left;

    /// <summary>The call for this frame: null between calls and out of reach. Strength 0..1, Tone 0 to 2.</summary>
    public (double Strength, int Tone)? Tick(double delta, double distance)
    {
        if (!(distance <= Range && distance >= Closest))
        {
            _left = 0;
            return null;
        }
        if ((_left -= delta) > 0) return null;
        var near = 1 - (distance - Closest) / (Range - Closest);
        _left = 3.6 - 2.7 * near;
        return (0.2 + 0.8 * near * near, Math.Min(2, (int)(near * 3)));
    }
}

namespace Gde.Game.Effects;

/// <summary>
/// Decorative traffic in the sky (skyprops.js): the trauma helicopter that calls at the UMCG and balloons drifting
/// over the city. A pure function of the time since the world started, so everybody in a session sees the same.
/// Positions are world metres (x east, y south) with the height above the ground.
/// </summary>
public static class SkyTraffic
{
    public const double PadX = 762.5, PadY = -301.6, RoofHeight = 36;
    public const double HeliCycle = 300, Approach = 45, Descend = 8, Wait = 45, Lift = 7, Leave = 45;
    private const double Far = 1700, Cruise = 130, Hover = 11;

    public const int Balloons = 3;
    public const double BalloonCycle = 660, BalloonSpan = 2600;

    public readonly record struct Pose(double X, double Y, double Height, double Heading, bool Rotor);

    /// <summary>Null while the helicopter is away.</summary>
    public static Pose? Helicopter(double time)
    {
        var call = Math.Floor(time / HeliCycle);
        var t = time - call * HeliCycle;
        // another way in and out every call
        var from = call * 2.39996;
        var to = from + 2.1;
        if (t < Approach)
        {
            var k = Smooth(t / Approach);
            var left = Far * (1 - k);
            return new Pose(PadX + Math.Cos(from) * left, PadY + Math.Sin(from) * left,
                RoofHeight + Hover + (Cruise - RoofHeight - Hover) * (1 - k), from + Math.PI, true);
        }
        t -= Approach;
        if (t < Descend) return new Pose(PadX, PadY, RoofHeight + Hover * (1 - Smooth(t / Descend)), from + Math.PI, true);
        t -= Descend;
        if (t < Wait) return new Pose(PadX, PadY, RoofHeight, from + Math.PI, true);
        t -= Wait;
        if (t < Lift) return new Pose(PadX, PadY, RoofHeight + Hover * Smooth(t / Lift), to, true);
        t -= Lift;
        if (t >= Leave) return null;
        var away = Smooth(t / Leave);
        return new Pose(PadX + Math.Cos(to) * Far * away, PadY + Math.Sin(to) * Far * away,
            RoofHeight + Hover + (Cruise - RoofHeight - Hover) * away, to, true);
    }

    /// <summary>A balloon on the wind from the west-south-west; null while it is beyond the horizon.</summary>
    public static Pose? Balloon(int index, double time)
    {
        var t = time + index * BalloonCycle / Balloons + 60;
        var flight = Math.Floor(t / BalloonCycle);
        var k = t / BalloonCycle - flight;
        var side = ((flight * 0.618 + index * 0.37) % 1 - 0.5) * 1400;
        var height = 150 + (flight * 0.414 + index * 0.29) % 1 * 230;
        return new Pose(-BalloonSpan / 2 + BalloonSpan * k, side - 350 * (k - 0.5), height + Math.Sin(time * 0.11 + index) * 6, 0, false);
    }

    private static double Smooth(double t)
    {
        t = Math.Clamp(t, 0, 1);
        return t * t * (3 - 2 * t);
    }
}

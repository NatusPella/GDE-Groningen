namespace Gde.Traffic;

/// <summary>The car of a player that shows a turn signal: -1 left, 1 right; heading as the vehicle's.</summary>
public readonly record struct Blinking(int Side, double X, double Y, double Heading, double Speed);

/// <summary>
/// What a turn signal does to the traffic (game/js/lichtreactie.js): the car behind keeps more room, and a car beside
/// or slightly behind on the side of the signal eases off to let it in. No fine and no reward.
/// </summary>
public static class Blinkers
{
    public const double Room = 1.2, Seconds = 2.2, Pace = 0.7, MinSpeed = 2.5, Back = 26, Ahead = 3, NearSide = 1.2, FarSide = 5.5, SameWay = 0.8;

    /// <summary>Whether the car at this place and heading is the one that has to let the signalling car in.</summary>
    public static bool LetsIn(in Blinking other, double x, double y, double heading, double speed)
    {
        if (other.Side == 0 || other.Speed < MinSpeed || speed < MinSpeed * 0.5) return false;
        if (Math.Cos(heading - other.Heading) < SameWay) return false;
        double fx = Math.Cos(other.Heading), fy = Math.Sin(other.Heading), dx = x - other.X, dy = y - other.Y;
        var forward = dx * fx + dy * fy;
        if (forward > Ahead || forward < -Back) return false;
        var side = (dy * fx - dx * fy) * Math.Sign(other.Side);
        return side is >= NearSide and <= FarSide;
    }
}

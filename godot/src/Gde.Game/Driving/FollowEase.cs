using System.Numerics;

namespace Gde.Game.Driving;

/// <summary>
/// The camera trails the point where it wants to be. Solved for a point that moves evenly during the frame, so the
/// distance behind it does not depend on how long the frame took: a plain share of the gap per frame makes that
/// distance grow and shrink with every uneven frame, by up to half a metre at speed.
/// </summary>
public static class FollowEase
{
    public const double Rate = 8;
    // a wanted point that jumps this far is another view, not movement
    private const float Cut = 20;

    public static Vector3 Step(Vector3 camera, Vector3 wantedBefore, Vector3 wanted, double delta, double rate = Rate)
    {
        if (!(delta > 0)) return camera;
        var moved = wanted - wantedBefore;
        if (moved.LengthSquared() > Cut * Cut) (wantedBefore, moved) = (wanted, default);
        var lag = moved / (float)(rate * delta);
        return wanted - lag + (camera - wantedBefore + lag) * (float)Math.Exp(-rate * delta);
    }
}

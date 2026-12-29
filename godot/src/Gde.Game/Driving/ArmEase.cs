namespace Gde.Game.Driving;

/// <summary>
/// How much of its arm the follow camera uses while something stands in the way. It draws in quickly and out again
/// slowly instead of jumping there in one frame. The caller also asks how much will be free a moment later, so that
/// it has mostly moved by the time a corner is between.
/// </summary>
public sealed class ArmEase
{
    public const double In = 9, Out = 2.5;

    public double Share { get; private set; } = 1;

    public void Reset(double share = 1) => Share = share;

    /// <param name="clear">Part of the arm that is free now, 0 to 1.</param>
    /// <param name="ahead">The same where the camera is about to be.</param>
    public double Step(double clear, double ahead, double delta)
    {
        if (!(delta > 0)) return Share;
        var target = Math.Min(clear, ahead);
        return Share += (target - Share) * (1 - Math.Exp(-(target < Share ? In : Out) * delta));
    }
}

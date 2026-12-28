namespace Gde.Vehicles;

/// <summary>
/// A helicopter without its engine does not fall like a stone (heliauto.js): with speed it sinks calmer, the steering works
/// at half and pulling up once, close above the ground, gives a short brake.
/// </summary>
public static class Autorotation
{
    public const double SinkStill = 10, SinkMoving = 6, FullAt = 12, Steering = 0.5;
    public const double FlareBelow = 8, FlareSeconds = 3.2, FlareSink = 2.2;

    public static double Sink(double speed, bool flaring) =>
        flaring ? FlareSink : SinkStill + (SinkMoving - SinkStill) * Math.Clamp(speed / FullAt, 0, 1);

    /// <summary>The flare left after this step; it can be pulled once per fall.</summary>
    public static (double Left, bool Used) Flare(double left, bool used, bool pull, double above, double dt) =>
        pull && !used && above < FlareBelow ? (FlareSeconds, true) : (Math.Max(0, left - dt), used);
}

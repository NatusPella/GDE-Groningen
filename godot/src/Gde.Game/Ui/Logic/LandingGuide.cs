namespace Gde.Ui;

/// <summary>The one line of advice above a landing pad (heligrade.js); the value names a text key.</summary>
public static class LandingGuide
{
    public const double MaxSink = 4.5, MaxSpeed = 7, Slow = 3, Radius = 6;

    public static string Advice(double distance, double above, double speed, double sink) =>
        distance > Radius * 4 ? "approach" : distance > Radius ? speed > Slow ? "easy" : "centre"
        : speed > MaxSpeed ? "fast" : above > 12 ? "descend" : sink > MaxSink ? "hard" : "good";
}

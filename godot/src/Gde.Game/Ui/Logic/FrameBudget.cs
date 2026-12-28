namespace Gde.Ui;

/// <summary>
/// The design budget per part of a frame in milliseconds (framebudget.js, ADR 0075): the sum stays under what a healthy
/// frame may cost, and the benchmark says how often each part goes over.
/// </summary>
public static class FrameBudget
{
    public const double Total = 14;

    public static double Of(string part) => part switch
    {
        "Net" => 0.2, "Extras" => 0.4, "Tick" => 2.0, "World" => 1.0, "Fill" => 0.8, "Tiles" => 2.5, "Camera" => 0.2,
        "Sky" => 0.5, "Actors" => 2.4, "Views" => 1.6, "Modules" => 1.0, "Hud" => 1.0, "Sound" => 0.4, _ => 0,
    };

    /// <summary>How many of the frames went over; a part without a budget never does.</summary>
    public static int Over(string part, IEnumerable<float> milliseconds) =>
        Of(part) is > 0 and var budget ? milliseconds.Count(ms => ms > budget) : 0;
}

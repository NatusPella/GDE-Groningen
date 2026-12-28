namespace Gde.Interiors;

/// <summary>
/// What the game thinks, shown during a burglary (inbraakmeter.js): how close the resident is to waking, seeing or
/// having called. Null when there is nothing to measure. Multiplayer: the resident is per home; everyone reads it for
/// the home they stand in, nothing extra goes over the network.
/// </summary>
public static class BurglaryMeter
{
    public const int Cells = 10;

    public static string Bar(double share)
    {
        var filled = (int)Math.Round(Math.Clamp(double.IsFinite(share) ? share : 0, 0, 1) * Cells);
        return new string('▮', filled) + new string('▯', Cells - filled);
    }

    public static string? Read(in Resident r, BurglaryData data) => r.State switch
    {
        ResidentState.Asleep => $"{Bar(r.Sleep)} {(r.Sleep >= 0.66 ? "De bewoner wordt bijna wakker" : r.Sleep >= 0.33 ? "De bewoner slaapt onrustig" : "De bewoner slaapt diep")}",
        ResidentState.Calling => $"{Bar(r.CallLeft / data.Resident.Call)} De bewoner belt: nog {Math.Ceiling(Math.Max(0, r.CallLeft))} s",
        ResidentState.Called => "De politie is onderweg",
        ResidentState.Awake when r.Seeing > 0 => $"{Bar(r.Seeing / data.Resident.Reaction)} De bewoner heeft je bijna gezien",
        ResidentState.Awake when r.Alert > 0 => $"{Bar(r.Alert / 6)} De bewoner hoorde iets",
        ResidentState.Awake => "De bewoner is wakker",
        _ => null,
    };
}

namespace Gde.Ui;

/// <summary>Where a diver is: metres under the surface, breath from 0 to 1, and whether the empty breath sends them up.</summary>
public record struct DiveState(double Depth, double Air, bool Forced)
{
    public static DiveState Start => new(0, 1, false);
}

/// <summary>
/// Free diving in any deep water (dive.js): hold to sink, press to rise. Arcade breath: at zero you come up by yourself,
/// without harm.
/// </summary>
public static class DiveRules
{
    public const double Sink = 1.5, Rise = 2.2, PanicRise = 3.4, Breath = 28, Refill = 8, Surface = 0.25, Again = 0.3, MaxDepth = 12;

    public static DiveState Step(DiveState s, bool down, bool up, double maxDepth, double dt)
    {
        var atTop = s.Depth <= Surface;
        if (s.Forced && atTop) s.Forced = false;
        if (s.Forced) s.Depth -= PanicRise * dt;
        else if (down && maxDepth > 0 && (s.Air >= Again || !atTop && s.Air > 0)) s.Depth += Sink * dt;
        else if (s.Depth > 0) s.Depth -= (up ? Rise : Rise * 0.45) * dt;
        s.Depth = Math.Clamp(s.Depth, 0, Math.Min(MaxDepth, Math.Max(0, maxDepth)));
        s.Air = Math.Clamp(s.Depth > Surface ? s.Air - dt / Breath : s.Air + dt * Refill / Breath, 0, 1);
        if (s.Air <= 0) s.Forced = true;
        return s;
    }
}

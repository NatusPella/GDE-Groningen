namespace Gde.Ui;

/// <summary>What somebody who stands waiting does now and then (idleclips.js).</summary>
public enum IdleGesture { None, Look, Watch, Coffee, Read }

public static class IdleGestures
{
    public const double Every = 8, Lasts = 3.5;

    /// <summary>The same person at the same moment does the same thing; most of the time nothing.</summary>
    public static IdleGesture Of(int person, double time)
    {
        var shifted = time + (uint)person % 80 * 0.1;
        if (shifted % Every >= Lasts) return IdleGesture.None;
        var h = unchecked((uint)(person * 31 + (int)(shifted / Every)) * 2654435761u) >> 16;
        return (h % 6) switch { 0 => IdleGesture.Look, 1 => IdleGesture.Watch, 2 => IdleGesture.Coffee, 3 => IdleGesture.Read, _ => IdleGesture.None };
    }
}

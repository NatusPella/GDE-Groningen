namespace Gde.Game.Controls;

public enum HintSource { Auto, Keys, Pad }

/// <summary>Auto follows the connected pad; the others fix the glyphs. Swapped has confirm on the right button.</summary>
public enum PadLayout { Auto, Letters, Shapes, Swapped, Handheld }

/// <summary>Device settings for handling; not part of the saved game.</summary>
public sealed class InputOptions
{
    public bool LatchRun { get; set; }
    public bool LatchAim { get; set; }
    public bool LatchSneak { get; set; }
    public bool Rumble { get; set; } = true;
    public double RumbleStrength { get; set; } = 1;
    public bool ReduceMotion { get; set; }
    public bool InvertY { get; set; }
    public bool InvertPadY { get; set; }
    public double MouseSensitivity { get; set; } = 1;
    public double LookSensitivity { get; set; } = 1;
    public double Deadzone { get; set; } = 0.2;
    public double SteerCurve { get; set; } = 0.45;
    public HintSource Hints { get; set; }
    public PadLayout Layout { get; set; }

    public bool Latched(Latch latch) => latch switch { Latch.Run => LatchRun, Latch.Aim => LatchAim, Latch.Sneak => LatchSneak, _ => false };

    /// <summary>Factor for every vibration; 0 is off.</summary>
    public double RumbleScale => Rumble && !ReduceMotion ? RumbleStrength : 0;

    /// <summary>Puts values from a damaged or hand-edited file back in range.</summary>
    public InputOptions Clean()
    {
        static double In(double v, double low, double high, double fallback) => v >= low && v <= high ? v : fallback;
        RumbleStrength = In(RumbleStrength, 0, 1.5, 1);
        MouseSensitivity = In(MouseSensitivity, 0.3, 2.5, 1);
        LookSensitivity = In(LookSensitivity, 0.3, 2.5, 1);
        Deadzone = In(Deadzone, 0.05, 0.35, 0.2);
        SteerCurve = In(SteerCurve, 0, 1, 0.45);
        if (!Enum.IsDefined(Hints)) Hints = HintSource.Auto;
        if (!Enum.IsDefined(Layout)) Layout = PadLayout.Auto;
        return this;
    }
}

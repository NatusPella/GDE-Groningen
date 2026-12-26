using Gde.Ui;

namespace Gde.Settings;

/// <summary>The choices of one player on this machine. Never shared and never part of a save.</summary>
public sealed record GameSettings
{
    public const double MinScale = 0.8, MaxScale = 1.4;

    public bool Fullscreen { get; init; }
    public bool VSync { get; init; } = true;
    public double Volume { get; init; } = 1;
    public double UiScale { get; init; } = 1;
    public HudMode Hud { get; init; } = HudMode.Slim;
    public bool Minimap { get; init; } = true;
    public double MouseSensitivity { get; init; } = 1;
    public bool InvertLook { get; init; }

    public GameSettings Clamped() => this with
    {
        Volume = Clamp(Volume, 0, 1, 1),
        UiScale = Clamp(UiScale, MinScale, MaxScale, 1),
        MouseSensitivity = Clamp(MouseSensitivity, 0.25, 3, 1),
        Hud = Enum.IsDefined(Hud) ? Hud : HudMode.Slim,
    };

    private static double Clamp(double value, double min, double max, double fallback) =>
        double.IsFinite(value) ? Math.Clamp(value, min, max) : fallback;
}

using Gde.Ui;

namespace Gde.Settings;

/// <summary>The choices of one player on this machine. Never shared and never part of a save.</summary>
public sealed record GameSettings
{
    public const double MinScale = 0.8, MaxScale = 1.4, DefaultSfx = 0.75;

    public bool Fullscreen { get; init; }
    public bool VSync { get; init; } = true;
    /// <summary>The master volume; the others are on top of it.</summary>
    public double Volume { get; init; } = 1;
    public double Music { get; init; } = 1;
    public double Sfx { get; init; } = DefaultSfx;
    public double Voice { get; init; } = 1;
    public bool Muted { get; init; }
    public bool Autosave { get; init; } = true;
    /// <summary>Explanation cards for new players, and the ones already seen (ids, comma separated).</summary>
    public bool Lessons { get; init; } = true;
    public string SeenLessons { get; init; } = "";
    public double UiScale { get; init; } = 1;
    public HudMode Hud { get; init; } = HudMode.Slim;
    public bool Minimap { get; init; } = true;
    public double MouseSensitivity { get; init; } = 1;
    public bool InvertLook { get; init; }
    /// <summary>Read the public positions and delays of real buses and trains (constitution 4f).</summary>
    public bool LiveTransit { get; init; } = true;

    public GameSettings Clamped() => this with
    {
        Volume = Clamp(Volume, 0, 1, 1),
        Music = Clamp(Music, 0, 1, 1),
        Sfx = Clamp(Sfx, 0, 1, DefaultSfx),
        Voice = Clamp(Voice, 0, 1, 1),
        SeenLessons = SeenLessons ?? "",
        UiScale = Clamp(UiScale, MinScale, MaxScale, 1),
        MouseSensitivity = Clamp(MouseSensitivity, 0.25, 3, 1),
        Hud = Enum.IsDefined(Hud) ? Hud : HudMode.Slim,
    };

    private static double Clamp(double value, double min, double max, double fallback) =>
        double.IsFinite(value) ? Math.Clamp(value, min, max) : fallback;
}

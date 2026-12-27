using Gde.Ui;

namespace Gde.Settings;

public enum HudMargin { Normal, Wide, Extra }
public enum SubtitleSize { Normal, Large, Larger }
public enum SubtitleBack { None, Soft, Full }
public enum ColorMode { Off, Deuteranopia, Protanopia, Tritanopia }
public enum ShakeMode { On, Less, Off }
public enum RageLevel { Off, Little, Normal, Often }
public enum GraphicsLevel { Laag, Middel, Hoog, Ultra }
public enum ViewDistance { Near, Normal, Far }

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
    /// <summary>Extra distance of the HUD to the screen edge, for a television with overscan.</summary>
    public HudMargin HudMargin { get; init; }
    /// <summary>An ultrawide screen moves the HUD in by itself.</summary>
    public bool HudAutoWide { get; init; } = true;
    /// <summary>Read the public positions and delays of real buses and trains (constitution 4f).</summary>
    public bool LiveTransit { get; init; } = true;

    public const double MinFov = 50, MaxFov = 90, DefaultFov = 64;
    public double Fov { get; init; } = DefaultFov;
    /// <summary>What a fresh install starts with; the game sets it from the graphics card before the settings are read.</summary>
    public static GraphicsLevel DefaultGraphics { get; set; } = GraphicsLevel.Hoog;
    public GraphicsLevel Graphics { get; init; } = DefaultGraphics;
    public ViewDistance ViewDistance { get; init; } = ViewDistance.Normal;

    public bool Subtitles { get; init; } = true;
    public SubtitleSize SubtitleSize { get; init; }
    public SubtitleBack SubtitleBack { get; init; }
    /// <summary>The Dutch under a Gronings or Frisian line.</summary>
    public bool DialectHelp { get; init; } = true;
    /// <summary>Short words for sounds that matter.</summary>
    public bool Captions { get; init; }
    public NoticeLevel Notices { get; init; }

    /// <summary>How often an angry driver gets out of the car.</summary>
    public RageLevel Rage { get; init; } = RageLevel.Normal;
    public double RageFactor => Rage switch { RageLevel.Off => 0, RageLevel.Little => 0.5, RageLevel.Often => 1.8, _ => 1 };

    public ColorMode Colors { get; init; }
    /// <summary>No shaking and no flashes.</summary>
    public bool ReduceMotion { get; init; }
    public ShakeMode Shake { get; init; }
    /// <summary>Read notices, prompts and menu choices aloud with the voice of the computer.</summary>
    public bool Narration { get; init; }

    public double ShakeFactor => ReduceMotion || Shake == ShakeMode.Off ? 0 : Shake == ShakeMode.Less ? 0.35 : 1;

    public GameSettings Clamped() => this with
    {
        Volume = Clamp(Volume, 0, 1, 1),
        Music = Clamp(Music, 0, 1, 1),
        Sfx = Clamp(Sfx, 0, 1, DefaultSfx),
        Voice = Clamp(Voice, 0, 1, 1),
        SeenLessons = SeenLessons ?? "",
        UiScale = Clamp(UiScale, MinScale, MaxScale, 1),
        HudMargin = Enum.IsDefined(HudMargin) ? HudMargin : HudMargin.Normal,
        Hud = Enum.IsDefined(Hud) ? Hud : HudMode.Slim,
        Fov = Clamp(Fov, MinFov, MaxFov, DefaultFov),
        Graphics = Enum.IsDefined(Graphics) ? Graphics : DefaultGraphics,
        ViewDistance = Enum.IsDefined(ViewDistance) ? ViewDistance : ViewDistance.Normal,
        SubtitleSize = Enum.IsDefined(SubtitleSize) ? SubtitleSize : SubtitleSize.Normal,
        SubtitleBack = Enum.IsDefined(SubtitleBack) ? SubtitleBack : SubtitleBack.None,
        Notices = Enum.IsDefined(Notices) ? Notices : NoticeLevel.All,
        Colors = Enum.IsDefined(Colors) ? Colors : ColorMode.Off,
        Shake = Enum.IsDefined(Shake) ? Shake : ShakeMode.On,
        Rage = Enum.IsDefined(Rage) ? Rage : RageLevel.Normal,
    };

    private static double Clamp(double value, double min, double max, double fallback) =>
        double.IsFinite(value) ? Math.Clamp(value, min, max) : fallback;
}

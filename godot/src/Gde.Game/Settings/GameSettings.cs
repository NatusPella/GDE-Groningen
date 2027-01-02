using Gde.Ui;

namespace Gde.Settings;

public enum HudMargin { Normal, Wide, Extra }
public enum SubtitleSize { Normal, Large, Larger, Small, Huge }
public enum SubtitleBack { None, Soft, Full }
public enum ColorMode { Off, Deuteranopia, Protanopia, Tritanopia }
public enum ShakeMode { On, Less, Off }
public enum RageLevel { Off, Little, Normal, Often }
public enum DrunkEffects { On, Mild, Off }
public enum GraphicsLevel { Laag, Middel, Hoog, Ultra }
/// <summary>
/// How a picture drawn smaller is brought to the size of the screen. In the menu: Fsr1 is "Snel", Fsr2 "Scherp"; which
/// technique that is depends on the machine (<see cref="Upscaling"/>). The names are kept, settings files hold them.
/// </summary>
public enum Upscaler { Off, Fsr1, Fsr2, Auto }
/// <summary>How jagged edges are smoothed: not, by SMAA alone, or with MSAA 2x or 4x on top.</summary>
public enum EdgeMode { Off, Soft, Sharp, Extra }

/// <summary>
/// When "Gladste randen" (8x MSAA, owner 02-01-2027) does something: from graphics level Middel, with edges at Extra and
/// on a machine that has room for it. A card without 8 samples gets the most it has, Godot sees to that.
/// </summary>
public static class EightSamples
{
    /// <summary>The text key of why this machine never gets it (a phone, OpenGL, little memory), or null; set by the game.</summary>
    public static string? Machine { get; set; }

    public static string? Why(EdgeMode edges, GraphicsLevel level) =>
        Machine ?? (level == GraphicsLevel.Laag ? "ui.why.low_graphics" : edges != EdgeMode.Extra ? "ui.why.eight_edges" : null);
}
public enum StreetDensity { Quiet, Normal, Busy }
public enum ViewDistance { Near, Normal, Far, Max }
public enum WorldColourMode { Off, Subtle, Print }
public enum GearMode { Automatic, Manual, Clutch }
/// <summary>The camera of a ride in a taxi or train (game/js/ritpad.js): in the cab, behind, beside or above.</summary>
public enum RideCamera { Cab, Behind, Side, Above }
public enum FlightMode { Follow, Relaxed, Sharp }
public enum RecenterSpeed { Normal, Fast, Slow, Off }
public enum HeliStick { Soft, Linear, Sharp }
public enum HeliDeadZone { Small, Normal, Large }
public enum TouchMode { Auto, On, Off }
public enum TouchSize { Normal, Large, Huge }
public enum TouchFade { Solid, Light, Strong }
public enum NorthUp { Never, InTheAir, Always }
public enum ReadingTime { Normal, Long, NoTimer }
public enum TextSize { Normal, Large, Larger, Double }

/// <summary>The choices of one player on this machine. Never shared and never part of a save.</summary>
public sealed record GameSettings
{
    public const double MinScale = 0.8, MaxScale = 1.4, DefaultSfx = 0.75;

    /// <summary>
    /// The player chose a window over the full screen. Stored as the choice against it: the old key "Fullscreen" was
    /// false in every file, chosen or not.
    /// </summary>
    public bool Windowed { get; init; }
    public bool VSync { get; init; } = true;
    /// <summary>A computer only: Vulkan or OpenGL, from the next start (#2047).</summary>
    public Gde.Launcher.RendererChoice Renderer { get; init; }
    /// <summary>The master volume; the others are on top of it.</summary>
    public double Volume { get; init; } = 1;
    public double Music { get; init; } = 1;
    public double Sfx { get; init; } = DefaultSfx;
    public double Voice { get; init; } = 1;
    public bool Muted { get; init; }
    public bool Autosave { get; init; } = true;
    /// <summary>Offer the light help after failing a mission twice.</summary>
    public bool HelpOffer { get; init; } = true;
    /// <summary>The short films of career moments.</summary>
    public bool CareerFilms { get; init; } = true;
    /// <summary>Small arrows in the world over the next turns of the route.</summary>
    public bool RouteArrows { get; init; } = true;
    /// <summary>Camera cuts in a football match (game/js/footballcam.js).</summary>
    public Gde.Football.CameraCuts FootballCuts { get; init; } = Gde.Football.CameraCuts.DeadBall;
    /// <summary>Shops, cafés and offices are open day and night, for this player.</summary>
    public bool ShopsAlwaysOpen { get; init; }
    /// <summary>The homes of others open without ringing, for this player (accessibility).</summary>
    public bool AllDoorsOpen { get; init; }
    /// <summary>Explanation cards for new players, and the ones already seen (ids, comma separated).</summary>
    public bool Lessons { get; init; } = true;
    public string SeenLessons { get; init; } = "";
    /// <summary>The last day the game ran on this machine (days since 1970); 0 for never.</summary>
    public long LastPlayed { get; init; }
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
    /// <summary>The player picked the level in the settings: then the game never changes it (#2068).</summary>
    public bool GraphicsChosen { get; init; }
    /// <summary>Set from the graphics card, like <see cref="DefaultGraphics"/>.</summary>
    public static EdgeMode DefaultEdges { get; set; } = EdgeMode.Extra;
    public EdgeMode Edges { get; init; } = DefaultEdges;
    /// <summary>8x MSAA where <see cref="EightSamples"/> allows it; on, also for a settings file from before it.</summary>
    public bool Msaa8 { get; init; } = true;
    /// <summary>A phone starts lighter (other defaults only; every choice stays open).</summary>
    public static bool Phone { get; set; }
    public ViewDistance ViewDistance { get; init; } = Phone ? ViewDistance.Near : ViewDistance.Normal;
    /// <summary>What a fresh install starts with on a small handheld screen (deck.js); a player's own choice always wins.</summary>
    public static TextSize DefaultTextSize { get; set; }

    public bool Subtitles { get; init; } = true;
    public SubtitleSize SubtitleSize { get; init; }
    public SubtitleBack SubtitleBack { get; init; } = SubtitleBack.Soft;
    /// <summary>The Dutch under a Gronings or Frisian line.</summary>
    public bool DialectHelp { get; init; } = true;
    /// <summary>Short words for sounds that matter.</summary>
    public bool Captions { get; init; }
    public NoticeLevel Notices { get; init; }

    /// <summary>How often an angry driver gets out of the car.</summary>
    public RageLevel Rage { get; init; } = RageLevel.Normal;
    public double RageFactor => Rage switch { RageLevel.Off => 0, RageLevel.Little => 0.5, RageLevel.Often => 1.8, _ => 1 };

    /// <summary>The swaying picture and legs after a drink (game/js/drunk.js).</summary>
    public DrunkEffects DrunkFx { get; init; }
    /// <summary>Blood and violence shown (constitution 6b, 6c, 6d). Off: the same fall, without blood.</summary>
    public bool Gore { get; init; } = true;
    /// <summary>The little scenes at real places; with others it counts on the computer that runs the world.</summary>
    public bool LivingScenes { get; init; } = true;
    /// <summary>Paid parking with a warden, for this player.</summary>
    public bool PaidParking { get; init; } = true;
    /// <summary>The tower talks along while flying.</summary>
    public bool TowerRadio { get; init; } = true;
    /// <summary>The small things inside: plates, cushions, plants.</summary>
    public bool InteriorDetail { get; init; } = true;
    /// <summary>Driving and rest times of the truck twice as long, closer to the real hours.</summary>
    public bool TruckRealistic { get; init; }
    /// <summary>J K L in a football match, beside the usual buttons.</summary>
    public bool ClassicFootball { get; init; }

    /// <summary>Holding jump after a fall of at least four metres glides down softly (game/js/zweefstand.js).</summary>
    public bool Glide { get; init; } = true;
    /// <summary>Off: one sits at once, without a door and a step.</summary>
    public bool BoardAnimation { get; init; } = true;
    /// <summary>The look back and the short scene in the flat when a game is taken up again.</summary>
    public bool ReturnScene { get; init; } = true;
    /// <summary>A game loaded at home, or "Naar huis", starts inside the flat.</summary>
    public bool StartInside { get; init; } = true;
    /// <summary>The headlines of Kiekdoar also show as a notice; off, they are only in the phone.</summary>
    public bool NewsCards { get; init; }
    /// <summary>One word about what the group does beside an open session (constitution 4b); off by default.</summary>
    public bool ListActivity { get; init; }
    /// <summary>Shift and click on the map puts you there at once.</summary>
    public bool MapTeleport { get; init; }
    public RideCamera RideCamera { get; init; }

    public ColorMode Colors { get; init; }
    /// <summary>No shaking and no flashes.</summary>
    public bool ReduceMotion { get; init; }
    public ShakeMode Shake { get; init; }
    /// <summary>Read notices, prompts and menu choices aloud with the voice of the computer.</summary>
    public bool Narration { get; init; }
    /// <summary>A screen reader also speaks messages and subtitles.</summary>
    public bool Announce { get; init; } = true;

    // ---- picture
    public const double MinBrightness = 0.6, MaxBrightness = 1.4, MinResolution = 0.5;
    public double Brightness { get; init; } = 1;
    /// <summary>Off takes the shadows away at any graphics level; the same for the glow.</summary>
    public bool Shadows { get; init; } = true;
    public bool Bloom { get; init; } = true;
    /// <summary>A phone too: the low level already draws at three quarters, and a share of that again was a smear.</summary>
    public double Resolution { get; init; } = 1;
    public bool AutoResolution { get; init; } = true;
    /// <summary>Soft dust, smoke, spray and water from the graphics card.</summary>
    public bool Particles { get; init; } = true;
    /// <summary>Mist over fields and water on summer mornings.</summary>
    public bool MorningMist { get; init; } = true;
    /// <summary>The street mirrored in windows and car paint.</summary>
    public bool Reflections { get; init; } = true;
    /// <summary>The game chooses, unless this player chose; a file from before this holds its own value.</summary>
    public Upscaler Upscaling { get; init; } = Upscaler.Auto;
    public bool TemporalSmoothing { get; init; }
    /// <summary>Thirty pictures a second, for the battery and the heat.</summary>
    public bool Saver { get; init; } = Phone;
    public bool FarSkyline { get; init; } = !Phone;
    public WorldColourMode WorldColour { get; init; } = WorldColourMode.Subtle;

    // ---- sound and subtitles
    public bool Mono { get; init; }
    public bool Ambience { get; init; } = true;
    public bool SubtitleContrast { get; init; }

    // ---- riding and flying
    public GearMode Gears { get; init; }
    /// <summary>The picture widens at speed.</summary>
    public bool SpeedFeel { get; init; } = true;
    public bool DriftAssist { get; init; } = true;
    public bool BikeAssist { get; init; } = true;
    public FlightMode Flight { get; init; }
    public bool LiveTrains { get; init; } = true;

    // ---- handling
    public const double MinSteer = 0.5, MaxSteer = 1.5, MinCameraDistance = 0.8, MaxCameraDistance = 1.6;
    public double SteerSensitivity { get; init; } = 1;
    public RecenterSpeed CameraBack { get; init; }
    public HeliStick HeliStick { get; init; }
    public HeliDeadZone HeliDeadZone { get; init; } = HeliDeadZone.Normal;
    public TouchMode Touch { get; init; }
    public TouchSize TouchSize { get; init; } = Phone ? TouchSize.Large : TouchSize.Normal;
    public TouchFade TouchFade { get; init; }
    public bool FirstPerson { get; init; }
    /// <summary>The follow camera as before 0.75.0: higher, closer and looking at the player.</summary>
    public bool ClassicCamera { get; init; }
    public bool AutoHorizon { get; init; } = true;
    public double CameraDistance { get; init; } = 1;

    // ---- aids
    /// <summary>Holding aim locks softly onto a target.</summary>
    public bool AutoAim { get; init; } = true;
    /// <summary>The camera leans and sways with speed and bends; shaking is its own choice.</summary>
    public bool CameraSway { get; init; } = true;
    /// <summary>How much traffic and how many walkers, where the world is simulated: with others, on the computer that runs it.</summary>
    public StreetDensity StreetDensity { get; init; } = Phone ? StreetDensity.Normal : StreetDensity.Busy;
    public double StreetShare => StreetDensity switch { StreetDensity.Quiet => 0.6, StreetDensity.Normal => 0.8, _ => 1 };
    /// <summary>Pictures that took long are written down on this computer.</summary>
    public bool HitchLog { get; init; } = true;
    /// <summary>The version whose news was last seen.</summary>
    public string SeenNews { get; init; } = "";

    // ---- map and hints
    public const double MinMapZoom = 0.6, MaxMapZoom = 1.6;
    public double MinimapZoom { get; init; } = 1;
    public NorthUp MinimapNorth { get; init; } = NorthUp.InTheAir;
    public bool MinimapRoute { get; init; } = true;
    public bool WholeMap { get; init; }
    public bool KeyHints { get; init; } = true;
    /// <summary>The prompt hangs on the thing itself; off puts the words low in the middle, as before.</summary>
    public bool WorldPrompts { get; init; } = true;
    /// <summary>A small dot on what can be used nearby.</summary>
    public bool PromptMarkers { get; init; } = true;
    /// <summary>Holding the key opens the choices on a wheel; off: the key only does the first one.</summary>
    public bool PromptWheel { get; init; } = true;
    /// <summary>At the start of the game: join the busiest public session, or else play a private one that friends can enter.</summary>
    public bool JoinAtStart { get; init; }
    public bool LessonIcons { get; init; } = true;
    public ReadingTime ReadingTime { get; init; }
    public double ReadingFactor => ReadingTime == ReadingTime.Long ? 1.8 : 1;

    // ---- access
    public TextSize TextSize { get; init; } = DefaultTextSize;
    public double TextFactor => TextSize switch { TextSize.Large => 1.15, TextSize.Larger => 1.3, TextSize.Double => 2, _ => 1 };
    public bool MarkerShapes { get; init; }
    public bool CalmPrint { get; init; }
    public bool CentreDot { get; init; }
    public bool ReduceFlash { get; init; }
    public bool NoFlashes => ReduceMotion || ReduceFlash;
    /// <summary>Nothing slides, fades or counts.</summary>
    public bool StillInterface => ReduceMotion || CalmPrint;

    public double ShakeFactor => ReduceMotion || Shake == ShakeMode.Off ? 0 : Shake == ShakeMode.Less ? 0.35 : 1;

    public GameSettings Clamped() => this with
    {
        Volume = Clamp(Volume, 0, 1, 1),
        Music = Clamp(Music, 0, 1, 1),
        Sfx = Clamp(Sfx, 0, 1, DefaultSfx),
        Voice = Clamp(Voice, 0, 1, 1),
        SeenLessons = SeenLessons ?? "",
        SeenNews = SeenNews ?? "",
        StreetDensity = Known(StreetDensity, Phone ? StreetDensity.Normal : StreetDensity.Busy),
        FootballCuts = Known(FootballCuts, Gde.Football.CameraCuts.DeadBall),
        UiScale = Clamp(UiScale, MinScale, MaxScale, 1),
        HudMargin = Enum.IsDefined(HudMargin) ? HudMargin : HudMargin.Normal,
        Hud = Enum.IsDefined(Hud) ? Hud : HudMode.Slim,
        Fov = Clamp(Fov, MinFov, MaxFov, DefaultFov),
        Graphics = Enum.IsDefined(Graphics) ? Graphics : DefaultGraphics,
        Edges = Known(Edges, DefaultEdges),
        Upscaling = Known(Upscaling, Upscaler.Auto),
        ViewDistance = Enum.IsDefined(ViewDistance) ? ViewDistance : ViewDistance.Normal,
        SubtitleSize = Enum.IsDefined(SubtitleSize) ? SubtitleSize : SubtitleSize.Normal,
        SubtitleBack = Enum.IsDefined(SubtitleBack) ? SubtitleBack : SubtitleBack.None,
        Notices = Enum.IsDefined(Notices) ? Notices : NoticeLevel.All,
        Colors = Enum.IsDefined(Colors) ? Colors : ColorMode.Off,
        Shake = Enum.IsDefined(Shake) ? Shake : ShakeMode.On,
        Rage = Enum.IsDefined(Rage) ? Rage : RageLevel.Normal,
        DrunkFx = Known(DrunkFx, DrunkEffects.On),
        Brightness = Clamp(Brightness, MinBrightness, MaxBrightness, 1),
        Resolution = Clamp(Resolution, MinResolution, 1, 1),
        SteerSensitivity = Clamp(SteerSensitivity, MinSteer, MaxSteer, 1),
        CameraDistance = Clamp(CameraDistance, MinCameraDistance, MaxCameraDistance, 1),
        MinimapZoom = Clamp(MinimapZoom, MinMapZoom, MaxMapZoom, 1),
        WorldColour = Known(WorldColour, WorldColourMode.Subtle),
        Gears = Known(Gears, GearMode.Automatic),
        RideCamera = Known(RideCamera, RideCamera.Cab),
        Flight = Known(Flight, FlightMode.Follow),
        CameraBack = Known(CameraBack, RecenterSpeed.Normal),
        HeliStick = Known(HeliStick, HeliStick.Soft),
        HeliDeadZone = Known(HeliDeadZone, HeliDeadZone.Normal),
        Touch = Known(Touch, TouchMode.Auto),
        TouchSize = Known(TouchSize, TouchSize.Normal),
        TouchFade = Known(TouchFade, TouchFade.Solid),
        MinimapNorth = Known(MinimapNorth, NorthUp.InTheAir),
        ReadingTime = Known(ReadingTime, ReadingTime.Normal),
        TextSize = Known(TextSize, TextSize.Normal),
    };

    private static T Known<T>(T value, T fallback) where T : struct, Enum => Enum.IsDefined(value) ? value : fallback;

    private static double Clamp(double value, double min, double max, double fallback) =>
        double.IsFinite(value) ? Math.Clamp(value, min, max) : fallback;
}

using Gde.Game.Controls;
using Gde.Settings;
using Gde.Ui;

namespace Gde.Game.Settings;

public enum SettingKind { Toggle, Choice, Slider }

/// <summary>How the number beside a slider reads.</summary>
public enum SliderUnit { Percent, Times, Degrees }

/// <summary>
/// One line of the settings page: what it is, where it lives and how to read and write it. Every value is a number
/// (0/1 for a toggle, the index for a choice), so one row control draws them all. Texts: ui.set.{Id} and
/// ui.set.{Id}.help; a choice adds ui.set.{Id}.{option}.
/// </summary>
public sealed class SettingRow
{
    public required string Id { get; init; }
    public required string Group { get; init; }
    public required string Icon { get; init; }
    public required SettingKind Kind { get; init; }
    public required Func<double> Get { get; init; }
    public required Action<double> Set { get; init; }
    public required double Default { get; init; }
    public string[] Options { get; init; } = [];
    public double Min { get; init; }
    public double Max { get; init; } = 1;
    public double Step { get; init; } = 0.05;
    public SliderUnit Unit { get; init; }
    /// <summary>Applied when the slider is let go: the change moves what is under the pointer.</summary>
    public bool OnRelease { get; init; }
    /// <summary>The text key of why this does nothing right now, or null.</summary>
    public Func<string?> Why { get; init; } = () => null;
    /// <summary>Other words the search of the menu finds it with.</summary>
    public string Words { get; init; } = "";

    public string Label => $"ui.set.{Id}";
    public string Help => $"ui.set.{Id}.help";
    public string Option(int i) => $"ui.set.{Id}.{Options[i]}";
    public bool Changed => Math.Abs(Get() - Default) > 1e-9;
    public void Reset() { if (Changed) Set(Default); }
}

/// <summary>The radio station of this player: the id of the channel, null for off.</summary>
public sealed record RadioChoice(Func<string?> Get, Action<string?> Set);

/// <summary>Every setting with a row, in the groups of the JavaScript game (settingsui.js). No Godot, so tests read it.</summary>
public static class SettingsCatalog
{
    public static readonly (string Id, string Icon)[] Groups =
    [
        ("video", "camera"), ("sound", "geluid"), ("game", "streken"), ("controls", "besturing"),
        ("camera", "plek"), ("screen", "thuis"), ("access", "hulp"),
    ];

    /// <summary>The stations that are no secret (radio.json), and off.</summary>
    public static readonly string[] Stations = ["gmusic", "nachtstreek", "nachtjazz", "wierde", "tokkie", "noordkust", "veenvuur", "stadion", "off"];

    /// <summary>The rows a category shows at once; the rest stands behind "Meer".</summary>
    public static readonly HashSet<string> Basic =
    [
        "graphics", "renderer", "brightness", "shadows", "bloom", "fullscreen", "saver",
        "volume", "music", "radiostation", "sfx", "voice", "muted", "subtitles",
        "autosave", "rage", "gears", "flight", "livebuses", "livetrains",
        "mouse", "invert", "padlayout", "rumble", "steersens", "touch",
        "firstperson", "fov", "cameradistance", "autoaim",
        "hud", "minimap", "keyhints", "worldprompts", "promptmarkers", "promptwheel", "lessons", "readingtime", "notices",
        "textsize", "scale", "colors", "reducemotion", "shake", "narration",
    ];

    /// <param name="input">The options of this device's input, when there is input; <paramref name="inputChanged"/> saves them.</param>
    public static List<SettingRow> Build(SettingsStore store, InputOptions? input = null, Action? inputChanged = null, RadioChoice? radio = null)
    {
        var rows = new List<SettingRow>();
        var fresh = new GameSettings();
        var group = "video";

        void Toggle(string id, string icon, Func<GameSettings, bool> get, Func<GameSettings, bool, GameSettings> set, Func<GameSettings, string?>? why = null, string words = "") =>
            rows.Add(new SettingRow
            {
                Id = id, Group = group, Icon = icon, Kind = SettingKind.Toggle, Words = words, Default = get(fresh) ? 1 : 0,
                Get = () => get(store.Current) ? 1 : 0, Set = v => store.Set(s => set(s, v > 0.5)), Why = () => why?.Invoke(store.Current),
            });

        void Choice<T>(string id, string icon, T[] values, Func<GameSettings, T> get, Func<GameSettings, T, GameSettings> set, Func<GameSettings, string?>? why = null, string words = "")
            where T : struct, Enum =>
            rows.Add(new SettingRow
            {
                Id = id, Group = group, Icon = icon, Kind = SettingKind.Choice, Words = words,
                Options = [.. values.Select(v => v.ToString().ToLowerInvariant())], Max = values.Length - 1,
                Default = Array.IndexOf(values, get(fresh)),
                Get = () => Array.IndexOf(values, get(store.Current)),
                Set = v => store.Set(s => set(s, values[(int)v])), Why = () => why?.Invoke(store.Current),
            });

        void Slider(string id, string icon, double min, double max, Func<GameSettings, double> get, Func<GameSettings, double, GameSettings> set,
            Func<GameSettings, string?>? why = null, double step = 0.05, SliderUnit unit = SliderUnit.Percent, bool onRelease = false, string words = "") =>
            rows.Add(new SettingRow
            {
                Id = id, Group = group, Icon = icon, Kind = SettingKind.Slider, Words = words, Min = min, Max = max, Step = step, Unit = unit,
                OnRelease = onRelease, Default = get(fresh), Get = () => get(store.Current), Set = v => store.Set(s => set(s, v)),
                Why = () => why?.Invoke(store.Current),
            });

        static string? Low(GameSettings s) => s.Graphics == GraphicsLevel.Laag ? "ui.why.low_graphics" : null;
        static string? Simple(GameSettings s) => s.Graphics is GraphicsLevel.Laag or GraphicsLevel.Middel ? "ui.why.needs_high" : null;
        static string? NoSubtitles(GameSettings s) => s.Subtitles ? null : "ui.why.subtitles_off";
        static string? NoMinimap(GameSettings s) => s.Minimap ? null : "ui.why.minimap_off";
        static string? Still(GameSettings s) => s.ReduceMotion ? "ui.why.reduce_motion" : null;

        Toggle("fullscreen", "overzicht", s => !s.Windowed, (s, v) => s with { Windowed = !v }, words: "volledig scherm venster");
        Toggle("vsync", "omdraaien", s => s.VSync, (s, v) => s with { VSync = v }, words: "beeld tearing");
        if (!GameSettings.Phone)
            Choice("renderer", "overzicht", [Gde.Launcher.RendererChoice.Auto, Gde.Launcher.RendererChoice.Vulkan, Gde.Launcher.RendererChoice.OpenGl],
                s => s.Renderer, (s, v) => s with { Renderer = v }, words: "renderer vulkan opengl videokaart stuurprogramma driver zwart beeld crash");
        Choice("graphics", "ster", [GraphicsLevel.Laag, GraphicsLevel.Middel, GraphicsLevel.Hoog, GraphicsLevel.Ultra],
            s => s.Graphics, (s, v) => s with { Graphics = v, GraphicsChosen = true }, words: "kwaliteit licht prestaties");
        Choice("edges", "ster", [EdgeMode.Off, EdgeMode.Soft, EdgeMode.Sharp, EdgeMode.Extra],
            s => s.Edges, (s, v) => s with { Edges = v }, words: "kartels anti-aliasing msaa smaa gladde randen scherp");
        Toggle("msaa8", "ster", s => s.Msaa8, (s, v) => s with { Msaa8 = v },
            s => EightSamples.Why(s.Edges, s.Graphics) ?? (s.Upscaling == Upscaler.Fsr2 || s.TemporalSmoothing ? "ui.why.eight_temporal" : null),
            "msaa 8x anti-aliasing kartels gladde randen");
        Choice("worldcolour", "gewas", [WorldColourMode.Off, WorldColourMode.Subtle, WorldColourMode.Print],
            s => s.WorldColour, (s, v) => s with { WorldColour = v }, words: "kleuren drukwerk raster");
        Choice("distance", "zoek", [ViewDistance.Near, ViewDistance.Normal, ViewDistance.Far, ViewDistance.Max],
            s => s.ViewDistance, (s, v) => s with { ViewDistance = v }, words: "ver kijken zicht");
        Slider("brightness", "zon", GameSettings.MinBrightness, GameSettings.MaxBrightness, s => s.Brightness, (s, v) => s with { Brightness = v }, words: "donker licht");
        Toggle("shadows", "maan", s => s.Shadows, (s, v) => s with { Shadows = v }, Low);
        Toggle("bloom", "energie", s => s.Bloom, (s, v) => s with { Bloom = v }, Low, "gloed");
        Slider("resolution", "vraag", GameSettings.MinResolution, 1, s => s.Resolution, (s, v) => s with { Resolution = v }, words: "scherpte snelheid");
        Toggle("autoresolution", "tijd", s => s.AutoResolution, (s, v) => s with { AutoResolution = v }, words: "haperen fps");
        Toggle("particles", "energie", s => s.Particles, (s, v) => s with { Particles = v }, Low, "stof rook water vonken deeltjes uitlaat");
        Toggle("morningmist", "maan", s => s.MorningMist, (s, v) => s with { MorningMist = v }, Low, "mist nevel ochtend velden");
        Toggle("reflections", "zon", s => s.Reflections, (s, v) => s with { Reflections = v }, Simple, "ramen lak weerspiegeling spiegeling glans");
        Choice("upscaling", "zoek", [Upscaler.Auto, Upscaler.Off, Upscaler.Fsr1, Upscaler.Fsr2],
            s => s.Upscaling, (s, v) => s with { Upscaling = v }, words: "opschalen automatisch snel scherp scherpte fsr metalfx");
        Toggle("taa", "tijd", s => s.TemporalSmoothing, (s, v) => s with { TemporalSmoothing = v },
            s => s.Upscaling == Upscaler.Fsr2 ? "ui.why.sharp_upscaling" : null, "temporeel anti-aliasing flikkeren kartels");
        Toggle("saver", "blad", s => s.Saver, (s, v) => s with { Saver = v }, words: "zuinig accu batterij warmte 30");
        Toggle("farskyline", "gebouw", s => s.FarSkyline, (s, v) => s with { FarSkyline = v }, words: "horizon verte");

        Choice("density", "samen", [StreetDensity.Quiet, StreetDensity.Normal, StreetDensity.Busy],
            s => s.StreetDensity, (s, v) => s with { StreetDensity = v }, words: "drukte verkeer voetgangers wereld dichtheid");

        group = "sound";
        Slider("volume", "geluid", 0, 1, s => s.Volume, (s, v) => s with { Volume = v }, words: "hoofdvolume");
        Slider("music", "koffer", 0, 1, s => s.Music, (s, v) => s with { Music = v }, words: "radio");
        // the station can be picked at any time, on foot too; it plays in a vehicle
        if (radio is not null)
            rows.Add(new SettingRow
            {
                Id = "radiostation", Group = group, Icon = "koffer", Kind = SettingKind.Choice, Words = "radio zender station",
                Options = Stations, Max = Stations.Length - 1, Default = 0,
                Get = () => radio.Get() is { } on ? Math.Max(0, Array.IndexOf(Stations, on)) : Stations.Length - 1,
                Set = v => radio.Set((int)v == Stations.Length - 1 ? null : Stations[(int)v]),
            });
        Slider("sfx", "waarschuwing", 0, 1, s => s.Sfx, (s, v) => s with { Sfx = v }, words: "effecten");
        Slider("voice", "solo", 0, 1, s => s.Voice, (s, v) => s with { Voice = v }, words: "stemmen spraak");
        Toggle("muted", "geluid_uit", s => s.Muted, (s, v) => s with { Muted = v }, words: "stil dempen");
        Toggle("mono", "spelers", s => s.Mono, (s, v) => s with { Mono = v }, words: "eenzijdig gehoor");
        Toggle("ambience", "boom", s => s.Ambience, (s, v) => s with { Ambience = v }, words: "omgeving vogels wind");
        Toggle("subtitles", "verhaal", s => s.Subtitles, (s, v) => s with { Subtitles = v }, words: "ondertitels");
        Choice("subsize", "nieuw", [SubtitleSize.Small, SubtitleSize.Normal, SubtitleSize.Large, SubtitleSize.Larger, SubtitleSize.Huge],
            s => s.SubtitleSize, (s, v) => s with { SubtitleSize = v }, NoSubtitles, "ondertitels groter");
        Choice("subback", "telefoon", [SubtitleBack.None, SubtitleBack.Soft, SubtitleBack.Full],
            s => s.SubtitleBack, (s, v) => s with { SubtitleBack = v },
            s => NoSubtitles(s) ?? (s.SubtitleContrast ? "ui.why.high_contrast" : null), "ondertitels achtergrond vlak");
        Toggle("subcontrast", "info", s => s.SubtitleContrast, (s, v) => s with { SubtitleContrast = v }, NoSubtitles, "ondertitels contrast");
        Toggle("captions", "nieuws", s => s.Captions, (s, v) => s with { Captions = v }, words: "doof slechthorend geluidstekst");
        Toggle("dialect", "samen", s => s.DialectHelp, (s, v) => s with { DialectHelp = v }, NoSubtitles, "gronings fries vertaling");

        group = "game";
        Toggle("autosave", "opslaan", s => s.Autosave, (s, v) => s with { Autosave = v });
        Toggle("shopsopen", "thuis", s => s.ShopsAlwaysOpen, (s, v) => s with { ShopsAlwaysOpen = v }, words: "winkels altijd open openingstijden horeca");
        Toggle("alldoors", "thuis", s => s.AllDoorsOpen, (s, v) => s with { AllDoorsOpen = v }, words: "deuren open woningen aanbellen sleutel toegankelijkheid");
        Choice("footballcuts", "camera", [Gde.Football.CameraCuts.Off, Gde.Football.CameraCuts.DeadBall, Gde.Football.CameraCuts.Broadcast],
            s => s.FootballCuts, (s, v) => s with { FootballCuts = v }, words: "voetbal camera wissels wedstrijd");
        Toggle("helpoffer", "hulp", s => s.HelpOffer, (s, v) => s with { HelpOffer = v }, words: "hulp aanbieden mislukt makkelijker");
        Toggle("careerfilms", "camera", s => s.CareerFilms, (s, v) => s with { CareerFilms = v }, words: "filmmomenten loopbaan filmpjes");
        Choice("rage", "waarschuwing", [RageLevel.Off, RageLevel.Little, RageLevel.Normal, RageLevel.Often],
            s => s.Rage, (s, v) => s with { Rage = v }, words: "ruzie boze bestuurder");
        Choice("gears", "auto", [GearMode.Automatic, GearMode.Manual, GearMode.Clutch], s => s.Gears, (s, v) => s with { Gears = v }, words: "schakelen versnelling handbak koppeling");
        Toggle("glide", "vliegtuig", s => s.Glide, (s, v) => s with { Glide = v }, words: "zweven val vallen");
        Toggle("boardanimation", "auto", s => s.BoardAnimation, (s, v) => s with { BoardAnimation = v }, words: "instappen animatie deur");
        Toggle("returnscene", "herstart", s => s.ReturnScene, (s, v) => s with { ReturnScene = v }, words: "terugkeer terugblik waar waren we");
        Toggle("startinside", "thuis", s => s.StartInside, (s, v) => s with { StartInside = v }, words: "binnen starten flat woning");
        Toggle("newscards", "nieuws", s => s.NewsCards, (s, v) => s with { NewsCards = v }, words: "nieuws kiekdoar kaartje");
        Toggle("listactivity", "samen", s => s.ListActivity, (s, v) => s with { ListActivity = v }, words: "sessielijst lobby activiteit");
        Toggle("mapteleport", "kaart", s => s.MapTeleport, (s, v) => s with { MapTeleport = v }, words: "kaartsprong shift klik verplaatsen");
        Toggle("gore", "waarschuwing", s => s.Gore, (s, v) => s with { Gore = v }, words: "bloed geweld ragdoll letsel gore");
        Choice("drunkfx", "waarschuwing", [DrunkEffects.On, DrunkEffects.Mild, DrunkEffects.Off], s => s.DrunkFx, (s, v) => s with { DrunkFx = v },
            words: "dronken effecten wiebelen bier");
        Toggle("livingscenes", "boom", s => s.LivingScenes, (s, v) => s with { LivingScenes = v }, words: "wereld leeft vignetten tafereeltjes terras picknick");
        Toggle("paidparking", "auto", s => s.PaidParking, (s, v) => s with { PaidParking = v }, words: "parkeerbeleid betaald parkeren boete");
        Toggle("towerradio", "vliegtuig", s => s.TowerRadio, (s, v) => s with { TowerRadio = v }, words: "luchtverkeersleiding verkeerstoren");
        Toggle("interiordetail", "gebouw", s => s.InteriorDetail, (s, v) => s with { InteriorDetail = v }, words: "interieur binnen detail zwakke computer");
        Toggle("truckrealistic", "tijd", s => s.TruckRealistic, (s, v) => s with { TruckRealistic = v }, words: "vrachtwagen echte rijtijden tachograaf rusttijden");
        Toggle("classicfootball", "besturing", s => s.ClassicFootball, (s, v) => s with { ClassicFootball = v }, words: "voetbal wedstrijdtoetsen klassiek jkl");
        Toggle("speedfeel", "navigatie", s => s.SpeedFeel, (s, v) => s with { SpeedFeel = v }, words: "snelheidsgevoel beeld wijder");
        Toggle("driftassist", "route", s => s.DriftAssist, (s, v) => s with { DriftAssist = v }, words: "drifthulp slip");
        Toggle("bikeassist", "motor", s => s.BikeAssist, (s, v) => s with { BikeAssist = v }, words: "motorhulp brommer");
        Choice("flight", "vliegtuig", [FlightMode.Follow, FlightMode.Relaxed, FlightMode.Sharp], s => s.Flight, (s, v) => s with { Flight = v }, words: "vliegen hulp");
        Toggle("livebuses", "bus", s => s.LiveTransit, (s, v) => s with { LiveTransit = v }, words: "live bussen echt");
        Toggle("livetrains", "trein", s => s.LiveTrains, (s, v) => s with { LiveTrains = v }, words: "live treinen vertraging");

        Toggle("hitchlog", "tijd", s => s.HitchLog, (s, v) => s with { HitchLog = v }, words: "haperlog haperingen vastleggen");

        group = "controls";
        if (input is not null)
        {
            var blank = new InputOptions();
            void Option(string id, string icon, SettingKind kind, Func<InputOptions, double> get, Action<InputOptions, double> set,
                double min = 0, double max = 1, string[]? options = null, Func<InputOptions, string?>? why = null, double step = 0.05, string words = "") =>
                rows.Add(new SettingRow
                {
                    Id = id, Group = group, Icon = icon, Kind = kind, Words = words, Min = min, Max = options is null ? max : options.Length - 1,
                    Step = step, Unit = SliderUnit.Times, Options = options ?? [], Default = get(blank), Get = () => get(input),
                    Set = v => { set(input, v); inputChanged?.Invoke(); }, Why = () => why?.Invoke(input),
                });

            Option("mouse", "doel", SettingKind.Slider, o => o.MouseSensitivity, (o, v) => o.MouseSensitivity = v, 0.3, 2.5, words: "muis camera");
            Option("invert", "omdraaien", SettingKind.Toggle, o => o.InvertY ? 1 : 0, (o, v) => o.InvertY = v > 0.5, words: "omhoog omlaag");
            Option("latchrun", "pijl_rechts", SettingKind.Toggle, o => o.LatchRun ? 1 : 0, (o, v) => o.LatchRun = v > 0.5, words: "rennen tikken vasthouden");
            Option("latchaim", "doel", SettingKind.Toggle, o => o.LatchAim ? 1 : 0, (o, v) => o.LatchAim = v > 0.5, words: "richten tikken");
            Option("latchsneak", "pijl_omlaag", SettingKind.Toggle, o => o.LatchSneak ? 1 : 0, (o, v) => o.LatchSneak = v > 0.5, words: "bukken sluipen tikken");
            Option("hints", "besturing", SettingKind.Choice, o => (int)o.Hints, (o, v) => o.Hints = (HintSource)(int)v,
                options: ["auto", "keys", "pad"], words: "toetshints controller");
            Option("padlayout", "spel", SettingKind.Choice, o => (int)o.Layout, (o, v) => o.Layout = (PadLayout)(int)v,
                options: ["auto", "letters", "shapes", "swapped", "handheld"], words: "controller knoppen");
            Option("looksens", "vraag", SettingKind.Slider, o => o.LookSensitivity, (o, v) => o.LookSensitivity = v, 0.3, 2.5, words: "stick camera");
            Option("deadzone", "plek", SettingKind.Slider, o => o.Deadzone, (o, v) => o.Deadzone = v, 0.05, 0.35, step: 0.01, words: "stick drift");
            Option("steercurve", "route", SettingKind.Slider, o => o.SteerCurve, (o, v) => o.SteerCurve = v);
            Option("invertpad", "herstart", SettingKind.Toggle, o => o.InvertPadY ? 1 : 0, (o, v) => o.InvertPadY = v > 0.5);
            Option("rumble", "telefoon", SettingKind.Toggle, o => o.Rumble ? 1 : 0, (o, v) => o.Rumble = v > 0.5, words: "trillen");
            Option("rumblestrength", "energie", SettingKind.Slider, o => o.RumbleStrength, (o, v) => o.RumbleStrength = v, 0.25, 1.5,
                why: o => o.Rumble ? null : "ui.why.rumble_off", words: "trillen");
        }
        Slider("steersens", "auto", GameSettings.MinSteer, GameSettings.MaxSteer, s => s.SteerSensitivity, (s, v) => s with { SteerSensitivity = v },
            unit: SliderUnit.Times, words: "stuurgevoeligheid");
        Choice("cameraback", "herstart", [RecenterSpeed.Normal, RecenterSpeed.Fast, RecenterSpeed.Slow, RecenterSpeed.Off],
            s => s.CameraBack, (s, v) => s with { CameraBack = v }, words: "camera terug rijden");
        Choice("helistick", "helikopter", [HeliStick.Soft, HeliStick.Linear, HeliStick.Sharp], s => s.HeliStick, (s, v) => s with { HeliStick = v });
        Choice("helidead", "kruis", [HeliDeadZone.Small, HeliDeadZone.Normal, HeliDeadZone.Large], s => s.HeliDeadZone, (s, v) => s with { HeliDeadZone = v });
        Choice("touch", "telefoon", [TouchMode.Auto, TouchMode.On, TouchMode.Off], s => s.Touch, (s, v) => s with { Touch = v }, words: "aanraken tablet");
        static string? NoTouch(GameSettings s) => s.Touch == TouchMode.Off ? "ui.why.touch_off" : null;
        Choice("touchsize", "nieuw", [TouchSize.Normal, TouchSize.Large, TouchSize.Huge], s => s.TouchSize, (s, v) => s with { TouchSize = v }, NoTouch);
        Choice("touchfade", "vraag", [TouchFade.Solid, TouchFade.Light, TouchFade.Strong], s => s.TouchFade, (s, v) => s with { TouchFade = v }, NoTouch);

        group = "camera";
        Toggle("firstperson", "solo", s => s.FirstPerson, (s, v) => s with { FirstPerson = v }, words: "ogen ik");
        Slider("fov", "zoek", GameSettings.MinFov, GameSettings.MaxFov, s => s.Fov, (s, v) => s with { Fov = v }, step: 1, unit: SliderUnit.Degrees,
            words: "beeldhoek gezichtsveld");
        Slider("cameradistance", "plek", GameSettings.MinCameraDistance, GameSettings.MaxCameraDistance, s => s.CameraDistance,
            (s, v) => s with { CameraDistance = v }, s => s.FirstPerson ? "ui.why.first_person" : null, unit: SliderUnit.Times, words: "camera afstand");

        Toggle("classiccamera", "herstart", s => s.ClassicCamera, (s, v) => s with { ClassicCamera = v },
            words: "oude camera klassiek afstand hoogte");
        Toggle("autohorizon", "herstart", s => s.AutoHorizon, (s, v) => s with { AutoHorizon = v },
            words: "horizon vergezicht uitzicht automatisch camera kantelen");
        Choice("ridecamera", "trein", [RideCamera.Cab, RideCamera.Behind, RideCamera.Side, RideCamera.Above], s => s.RideCamera, (s, v) => s with { RideCamera = v },
            words: "ritcamera taxi trein");
        Toggle("autoaim", "doel", s => s.AutoAim, (s, v) => s with { AutoAim = v }, words: "richthulp richten mikken aim");

        group = "screen";
        Choice("hud", "overzicht", [HudMode.Slim, HudMode.All, HudMode.Minimal], s => s.Hud, (s, v) => s with { Hud = v });
        Toggle("routearrows", "route", s => s.RouteArrows, (s, v) => s with { RouteArrows = v }, words: "route pijlen afslag navigatie");
        Toggle("minimap", "kaart", s => s.Minimap, (s, v) => s with { Minimap = v }, words: "kaartje");
        Slider("mapzoom", "zoek", GameSettings.MinMapZoom, GameSettings.MaxMapZoom, s => s.MinimapZoom, (s, v) => s with { MinimapZoom = v }, NoMinimap,
            unit: SliderUnit.Times, words: "kaartzoom");
        Toggle("maproute", "route", s => s.MinimapRoute, (s, v) => s with { MinimapRoute = v }, NoMinimap, "routelijn");
        Choice("mapnorth", "kompas", [NorthUp.Never, NorthUp.InTheAir, NorthUp.Always], s => s.MinimapNorth, (s, v) => s with { MinimapNorth = v }, NoMinimap, "noord boven");
        Toggle("wholemap", "kaart", s => s.WholeMap, (s, v) => s with { WholeMap = v }, words: "hele kaart ontdekken mist");
        Toggle("joinstart", "spelers", s => s.JoinAtStart, (s, v) => s with { JoinAtStart = v }, words: "samen spelen meedoen start");
        Toggle("keyhints", "info", s => s.KeyHints, (s, v) => s with { KeyHints = v }, words: "toetshints uitleg onderin");
        Toggle("worldprompts", "info", s => s.WorldPrompts, (s, v) => s with { WorldPrompts = v }, words: "interactieknoppen voorwerp persoon voertuig");
        Toggle("promptmarkers", "zoek", s => s.PromptMarkers, (s, v) => s with { PromptMarkers = v }, words: "stippen merktekens interactie");
        Toggle("promptwheel", "besturing", s => s.PromptWheel, (s, v) => s with { PromptWheel = v }, words: "keuzewiel vasthouden interactie");
        Toggle("lessons", "hulp", s => s.Lessons, (s, v) => s with { Lessons = v }, words: "beginnerstips");
        Toggle("lessonicons", "ster", s => s.LessonIcons, (s, v) => s with { LessonIcons = v }, s => s.Lessons ? null : "ui.why.lessons_off", "uitlegplaatjes");
        Choice("readingtime", "tijd", [ReadingTime.Normal, ReadingTime.Long, ReadingTime.NoTimer], s => s.ReadingTime, (s, v) => s with { ReadingTime = v }, words: "leestijd");
        Choice("notices", "duif", [NoticeLevel.All, NoticeLevel.Important], s => s.Notices, (s, v) => s with { Notices = v }, words: "meldingen rust");

        group = "access";
        Choice("colors", "vraag", [ColorMode.Off, ColorMode.Deuteranopia, ColorMode.Protanopia, ColorMode.Tritanopia],
            s => s.Colors, (s, v) => s with { Colors = v }, words: "kleurenblind");
        Toggle("markershapes", "ster", s => s.MarkerShapes, (s, v) => s with { MarkerShapes = v },
            s => s.Colors != ColorMode.Off ? "ui.why.colour_mode" : null, "kleurvormen");
        Slider("scale", "zoek", GameSettings.MinScale, GameSettings.MaxScale, s => s.UiScale, (s, v) => s with { UiScale = v }, onRelease: true,
            words: "interfacegrootte groter");
        Choice("textsize", "verhaal", [TextSize.Normal, TextSize.Large, TextSize.Larger, TextSize.Double], s => s.TextSize, (s, v) => s with { TextSize = v }, words: "tekstgrootte letters");
        Choice("hudmargin", "overzicht", [HudMargin.Normal, HudMargin.Wide, HudMargin.Extra], s => s.HudMargin, (s, v) => s with { HudMargin = v },
            words: "schermrand overscan tv marge");
        Toggle("hudwide", "pijl_rechts", s => s.HudAutoWide, (s, v) => s with { HudAutoWide = v }, words: "ultrabreed 21:9");
        Toggle("reducemotion", "stop", s => s.ReduceMotion, (s, v) => s with { ReduceMotion = v }, words: "misselijk bewegingsziekte minder beweging");
        Choice("shake", "energie", [ShakeMode.On, ShakeMode.Less, ShakeMode.Off], s => s.Shake, (s, v) => s with { Shake = v }, Still, "camera schudden");
        Toggle("camerasway", "omdraaien", s => s.CameraSway, (s, v) => s with { CameraSway = v }, Still, "camera deinen hellen misselijk");
        Toggle("calmprint", "bord", s => s.CalmPrint, (s, v) => s with { CalmPrint = v }, words: "rustig drukwerk contrast");
        Toggle("centredot", "doel", s => s.CentreDot, (s, v) => s with { CentreDot = v }, words: "middenstip");
        Toggle("reduceflash", "zon", s => s.ReduceFlash, (s, v) => s with { ReduceFlash = v }, Still, "flitsen");
        Toggle("narration", "geluid", s => s.Narration, (s, v) => s with { Narration = v }, words: "voorlezen blind");
        Toggle("announce", "nieuws", s => s.Announce, (s, v) => s with { Announce = v }, words: "schermlezer screenreader ondertitels meldingen blind");
        return rows;
    }
}

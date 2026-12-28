using System.Text.Json;
using System.Text.Json.Nodes;
using Gde.Net;
using Gde.Ui;

namespace Gde.Settings;

/// <summary>
/// The choices of the JavaScript game (localStorage gde-settings and gde-muted) that have a counterpart here.
/// What is missing or of another shape keeps the current choice.
/// </summary>
public static class JsSettings
{
    /// <summary>The stored choices; empty when there are none or they cannot be read.</summary>
    public static JsonObject Read(IReadOnlyDictionary<string, string> localStorage)
    {
        try { return JsonNode.Parse(localStorage.GetValueOrDefault("gde-settings") ?? "{}") as JsonObject ?? []; }
        catch (JsonException) { return []; }
    }

    /// <summary>
    /// The count and the update question of the downloaded game (constitution 4c and 4e). A refusal comes along;
    /// an old "on" never turns on again what was refused here.
    /// </summary>
    public static ReleaseChoices Release(ReleaseChoices current, IReadOnlyDictionary<string, string> localStorage)
    {
        var js = Read(localStorage);
        bool Refused(string key) => js[key] is JsonValue v && v.TryGetValue(out bool on) && !on;
        return current with
        {
            CountStart = current.CountStart && !Refused("webTelling"),
            CheckForUpdate = current.CheckForUpdate && !Refused("updateControle"),
        };
    }

    /// <summary>Blood was switched off in the old game; it then stays off here too.</summary>
    public static bool GoreRefused(IReadOnlyDictionary<string, string> localStorage) =>
        Read(localStorage)["gore"] is JsonValue v && v.TryGetValue(out bool on) && !on;

    public static GameSettings Apply(GameSettings current, IReadOnlyDictionary<string, string> localStorage)
    {
        var js = Read(localStorage);

        double Number(string key, double now) => js[key] is JsonValue v && v.TryGetValue(out double x) ? x : now;
        bool Flag(string key, bool now) => js[key] is JsonValue v && v.TryGetValue(out bool x) ? x : now;
        T Choice<T>(string key, T now, params (string Js, T Value)[] map)
        {
            var text = js[key] is JsonValue v && v.TryGetValue(out string? s) ? s : null;
            foreach (var (name, value) in map)
                if (name == text) return value;
            return now;
        }

        var back = current.SubtitleBack;
        if (js.ContainsKey("subtitleBox"))
            back = !Flag("subtitleBox", false) ? SubtitleBack.None
                : Choice("subtitleVlak", SubtitleBack.Full, ("zacht", SubtitleBack.Soft), ("licht", SubtitleBack.Soft));

        return (current with
        {
            Volume = Number("masterVolume", current.Volume),
            Music = Number("musicVolume", current.Music),
            Sfx = Number("sfxVolume", current.Sfx),
            Voice = Number("voiceVolume", current.Voice),
            Muted = localStorage.TryGetValue("gde-muted", out var muted) ? muted == "1" : current.Muted,
            Lessons = Flag("onboardingTips", current.Lessons),
            UiScale = Number("uiScale", current.UiScale),
            Hud = Choice("hudMode", current.Hud, ("slim", HudMode.Slim), ("alles", HudMode.All), ("minimaal", HudMode.Minimal)),
            Minimap = Flag("showMinimap", current.Minimap),
            RouteArrows = Flag("routeArrows", current.RouteArrows),
            FootballCuts = Choice("footballCameraCuts", current.FootballCuts, ("uit", Gde.Football.CameraCuts.Off),
                ("dodebal", Gde.Football.CameraCuts.DeadBall), ("uitzending", Gde.Football.CameraCuts.Broadcast)),
            ShopsAlwaysOpen = Flag("winkelsAltijdOpen", current.ShopsAlwaysOpen),
            AllDoorsOpen = Flag("alleDeurenOpen", current.AllDoorsOpen),
            HudMargin = Choice("hudMarge", current.HudMargin, ("normaal", HudMargin.Normal), ("ruim", HudMargin.Wide), ("extra", HudMargin.Extra)),
            HudAutoWide = Flag("hudAutoBreed", current.HudAutoWide),
            // one switch here for two there: off when either was off, so nothing is read that was refused
            LiveTransit = js.ContainsKey("liveBussen") || js.ContainsKey("liveTreinen")
                ? Flag("liveBussen", true) && Flag("liveTreinen", true)
                : current.LiveTransit,
            Fov = Number("fov", current.Fov),
            Graphics = Choice("quality", current.Graphics, ("laag", GraphicsLevel.Laag), ("middel", GraphicsLevel.Middel), ("hoog", GraphicsLevel.Hoog)),
            ViewDistance = Choice("drawDistance", current.ViewDistance, ("kort", ViewDistance.Near), ("normaal", ViewDistance.Normal),
                ("ver", ViewDistance.Far), ("heelver", ViewDistance.Far)),
            Subtitles = Flag("showSubtitles", current.Subtitles),
            SubtitleSize = Choice("subtitleSize", current.SubtitleSize, ("klein", SubtitleSize.Normal), ("normaal", SubtitleSize.Normal),
                ("groot", SubtitleSize.Large), ("extragroot", SubtitleSize.Larger), ("reuze", SubtitleSize.Larger)),
            SubtitleBack = back,
            Captions = Flag("soundCaptions", current.Captions),
            Notices = Choice("notifyLevel", current.Notices, ("veel", NoticeLevel.All), ("normaal", NoticeLevel.All),
                ("weinig", NoticeLevel.All), ("belangrijk", NoticeLevel.Important)),
            Rage = Choice("ruzie", current.Rage, ("uit", RageLevel.Off), ("weinig", RageLevel.Little), ("normaal", RageLevel.Normal), ("veel", RageLevel.Often)),
            Colors = Choice("colorBlind", current.Colors, ("uit", ColorMode.Off), ("deuteranopie", ColorMode.Deuteranopia),
                ("protanopie", ColorMode.Protanopia), ("tritanopie", ColorMode.Tritanopia)),
            Gore = Flag("gore", current.Gore),
            DrunkFx = Choice("drunkFx", current.DrunkFx, ("aan", DrunkEffects.On), ("mild", DrunkEffects.Mild), ("uit", DrunkEffects.Off)),
            LivingScenes = Flag("levendeVignetten", current.LivingScenes),
            PaidParking = Flag("parkeerbeleid", current.PaidParking),
            TowerRadio = Flag("luchtverkeersleiding", current.TowerRadio),
            InteriorDetail = Choice("interieurDetail", current.InteriorDetail, ("laag", false), ("middel", true), ("hoog", true)),
            TruckRealistic = Flag("truckRealistic", current.TruckRealistic),
            ClassicFootball = Choice("voetbalIndeling", current.ClassicFootball, ("standaard", false), ("klassiek", true)),
            ReduceMotion = Flag("reduceMotion", current.ReduceMotion),
            Shake = Choice("screenShake", current.Shake, ("aan", ShakeMode.On), ("minder", ShakeMode.Less), ("uit", ShakeMode.Off)),
            Narration = Flag("screenNarration", current.Narration),
            Glide = Flag("zweven", current.Glide),
            BoardAnimation = Flag("stapAnimatie", current.BoardAnimation),
            ReturnScene = Flag("terugkeerScene", current.ReturnScene),
            StartInside = Flag("startBinnen", current.StartInside),
            NewsCards = Flag("nieuwsInBeeld", current.NewsCards),
            ListActivity = Flag("lijstActiviteit", current.ListActivity),
            MapTeleport = Flag("mapShiftTeleport", current.MapTeleport),
            RideCamera = Choice("ritCamera", current.RideCamera, ("cabine", RideCamera.Cab), ("achter", RideCamera.Behind), ("zij", RideCamera.Side), ("boven", RideCamera.Above)),
            Gears = Choice("shiftMode", current.Gears, ("auto", GearMode.Automatic), ("manual", GearMode.Manual), ("clutch", GearMode.Clutch)),
            AutoAim = Flag("autoAim", current.AutoAim),
            CameraSway = Flag("cameraDeinen", current.CameraSway),
            HitchLog = Flag("haperlog", current.HitchLog),
            StreetDensity = Choice("worldDensity", current.StreetDensity, ("rustig", StreetDensity.Quiet), ("normaal", StreetDensity.Normal), ("druk", StreetDensity.Busy)),
            Brightness = Number("brightness", current.Brightness),
            Saver = Flag("zuinig", current.Saver),
            Mono = Flag("monoGeluid", current.Mono),
            ReduceFlash = Flag("reduceFlash", current.ReduceFlash),
            CalmPrint = Flag("rustigDrukwerk", current.CalmPrint),
            CentreDot = Flag("middenstip", current.CentreDot),
            MarkerShapes = Flag("markerVormen", current.MarkerShapes),
            TextSize = Choice("textSize", current.TextSize, ("normaal", TextSize.Normal), ("groot", TextSize.Large), ("extragroot", TextSize.Larger)),
        }).Clamped();
    }
}

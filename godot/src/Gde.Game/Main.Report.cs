using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Game.Reporting;
using Gde.Saving;
using Godot;

namespace Gde.Game;

/// <summary>
/// "Meld dit" (F10, or the button in the pause menu): picture and facts are taken at the moment of asking, the report
/// is written under user://meldingen. Alone the game stands still meanwhile; with others it goes on.
/// </summary>
public partial class Main
{
    private const string ReportFolder = "user://meldingen";

    private readonly FrameHistory _frameHistory = new();
    private ReportPanel? _reportScreen;
    private bool _reporting, _mouseWas;

    private bool CanReport => _ready && !_reporting && _hud is not null && _rebind is null;

    // heard before the screens: what is wrong may be on the map, the phone or the menu
    public override void _Input(InputEvent happened)
    {
        if (!CanReport || _input is null || happened is InputEventKey { Echo: true } || !_input.Pressed(happened, "report_problem")) return;
        GetViewport().SetInputAsHandled();
        StartReport(false);
    }

    /// <param name="fromButton">Chosen on the menu or the pause sheet: the picture is of the game behind it. With the
    /// key the picture is of what was on screen, also a menu or the map.</param>
    private async void StartReport(bool fromButton)
    {
        if (!CanReport) return;
        _reporting = true;
        var screen = fromButton ? null : _hud!.MenuPlace;
        if (fromButton)
        {
            if (_hud!.MenuOpen) _hud.SetMenu(false);
            for (var i = 0; i < 2; i++) await ToSignal(RenderingServer.Singleton, RenderingServer.SignalName.FramePostDraw);
        }

        // with others the names over their heads and in the notices stay out of the picture
        var together = Online;
        var picture = together ? PictureWithoutNames() : GetViewport().GetTexture().GetImage();
        var scrubber = new Scrubber([.. _session.Simulation.Players.Select(p => p.Name), System.Environment.UserName, System.Environment.MachineName]);
        var context = ReportContext(scrubber);
        context["screen"] = screen;
        var png = picture is null || picture.GetWidth() == 0 ? null : picture.SavePngToBuffer();
        var save = ReportSave();

        _reportScreen = new ReportPanel(_texts, png is null ? null : ImageTexture.CreateFromImage(picture!))
        {
            Keep = (category, note) => KeepReport(category, note, context, png, save, scrubber),
            OpenFolder = () => OS.ShellOpen(ProjectSettings.GlobalizePath(ReportFolder)),
        };
        _reportScreen.Closed += EndReport;
        AddChild(_reportScreen);
        _hud!.Reporting = true;
        _input.Suppressed = true;
        _mouseWas = MouseGrab.Wanted;
        MouseGrab.Release();
        // alone the whole game waits; a session cannot, the others play on
        GetTree().Paused = !together;
    }

    private void EndReport()
    {
        GetTree().Paused = false;
        _reportScreen = null;
        _reporting = false;
        _hud!.Reporting = false;
        // the time the screen stood there is no hitch
        _frameAt = 0;
        // as it was: the map and the screens keep their pointer
        MouseGrab.Set(_mouseWas);
    }

    private Image? PictureWithoutNames()
    {
        var hidden = new List<Node3D>();
        foreach (var label in FindChildren("*", nameof(Label3D), true, false).OfType<Label3D>())
            if (label.Visible && label.GetParent() is Multiplayer.RemotePlayers)
            {
                label.Visible = false;
                hidden.Add(label);
            }
        var image = _hud!.WorldPicture();
        foreach (var label in hidden) label.Visible = true;
        return image;
    }

    private string? KeepReport(string category, string note, JsonObject context, byte[]? picture, byte[]? save, Scrubber scrubber)
    {
        try
        {
            return ProblemReport.Write(ProjectSettings.GlobalizePath(ReportFolder), DateTime.Now, category, T("report.category." + category),
                note, context, picture, save, scrubber);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            GD.PushWarning($"report not written: {e.GetType().Name}");
            return null;
        }
    }

    // a copy of the save as a slot file; a guest gives the own game, never the world of the group
    private byte[]? ReportSave()
    {
        try
        {
            var state = Guest ? _lan!.OwnWithEarnings() : _session.Simulation.Save();
            if (state is null) return null;
            if (!Guest) state["local"] = Me.Value;
            var names = _session.Simulation.Players.Select(p => p.Name).Append(System.Environment.UserName).Append(System.Environment.MachineName);
            return SaveFormat.Current.Write(T("report.title"), DateTimeOffset.Now, Scrubber.Save(state, names));
        }
        catch (Exception e)
        {
            // the report is still worth having without it
            GD.PushError($"report without a save: {e}");
            return null;
        }
    }

    private JsonObject ReportContext(Scrubber scrubber)
    {
        var (x, y) = (FocusX, FocusY);
        var clock = _session.Clock;
        var compass = (90 - ArrowHeading() * 180 / Math.PI) % 360;
        var minutes = (int)(clock.Hour * 60);
        var version = Path.Combine(GamePaths.Root, "VERSION");
        var errors = ProjectSettings.GlobalizePath("user://fouten.log");
        string[] lines = [];
        try
        {
            if (File.Exists(errors)) lines = File.ReadAllLines(errors);
        }
        catch (IOException)
        {
        }

        JsonObject? vehicle = null;
        if (MyVehicle is { } mine)
            vehicle = new() { ["id"] = mine.Spec.Id, ["kind"] = mine.Spec.Family.ToString(), ["kmh"] = Math.Round(Math.Abs(mine.Speed) * 3.6) };
        else if (_session.Trains?.Driving(Me) is { } speed) vehicle = new() { ["id"] = "train", ["kind"] = "Train", ["kmh"] = Math.Round(Math.Abs(speed) * 3.6) };

        JsonObject? story = null;
        if (_session.Story.CurrentStep(Me) is { } step)
            story = new()
            {
                ["step"] = step.Id, ["title"] = T(step.Title), ["stage"] = _session.Story.MissionOf(Me)?.Stage,
                ["running"] = _session.Story.MissionOf(Me) is not null,
            };

        JsonObject? job = null;
        if (_sideJobs?.Controller is { Working: true } shift)
            job = new() { ["job"] = shift.View.Job, ["name"] = shift.NameOf(shift.View.Job), ["goal"] = shift.Goal?.Title, ["done"] = shift.View.Done, ["total"] = shift.View.Total };

        var window = DisplayServer.WindowGetSize();
        var o = _options;
        return new JsonObject
        {
            ["version"] = File.Exists(version) ? File.ReadAllText(version).Trim() : ProjectSettings.GetSetting("application/config/version").AsString(),
            ["system"] = new JsonObject { ["os"] = OS.GetName(), ["engine"] = Engine.GetVersionInfo()["string"].AsString() },
            ["position"] = new JsonObject
            {
                ["x"] = Math.Round(x, 1), ["y"] = Math.Round(y, 1), ["height"] = Math.Round(FocusZ, 1),
                ["heading"] = Math.Round((compass + 360) % 360), ["indoors"] = UnderRoof,
            },
            ["district"] = PlaceName(x, y), ["town"] = TownName(x, y),
            ["day"] = clock.Day, ["time"] = $"{minutes / 60 % 24:00}:{minutes % 60:00}",
            ["vehicle"] = vehicle, ["story"] = story, ["sideJob"] = job, ["activity"] = _session.Activities.ActivityOf(Me),
            ["multiplayer"] = new JsonObject
            {
                ["role"] = !Online ? "solo" : Guest ? "guest" : "host",
                ["players"] = _session.Simulation.Players.Count(p => p.Connected),
            },
            ["graphics"] = new JsonObject
            {
                ["quality"] = _atmosphere.Quality.ToString(), ["adapter"] = RenderingServer.GetVideoAdapterName(),
                ["renderer"] = RenderingServer.GetCurrentRenderingMethod(), ["window"] = $"{window.X}x{window.Y}",
                ["windowMode"] = DisplayServer.WindowGetMode().ToString(), ["vsync"] = DisplayServer.WindowGetVsyncMode().ToString(),
                ["resolution"] = o.Resolution, ["autoResolution"] = o.AutoResolution, ["autoScale"] = Math.Round(_autoResolution.Scale, 2), ["upscaling"] = o.Upscaling.ToString(),
                ["upscalingActive"] = _atmosphere.Upscaled.Method.ToString(), ["renderScale"] = Math.Round(_atmosphere.Upscaled.Scale, 2),
                ["temporalSmoothing"] = o.TemporalSmoothing, ["particles"] = o.Particles, ["reflections"] = o.Reflections,
                ["morningMist"] = o.MorningMist, ["farSkyline"] = o.FarSkyline, ["saver"] = o.Saver,
                ["streetDensity"] = o.StreetDensity.ToString(), ["textSize"] = o.TextSize.ToString(),
            },
            ["frameTimes"] = _frameHistory.Summary(),
            // where the time of this start went (user://laadtijden.log)
            ["loading"] = new JsonArray([.. LoadClock.Lines.Select(l => (JsonNode)l.Trim())]),
            ["errors"] = ProblemReport.Errors(lines, System.Environment.UserName, scrubber),
        };
    }
}

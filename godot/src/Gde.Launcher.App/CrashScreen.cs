using Gde.Launcher;
using Gde.Telemetry;
using Godot;

namespace Gde.LauncherApp;

/// <summary>
/// What the player sees when the game stops with an error (#2047): what happened, what to do about it, and for what they
/// cannot solve a button that sends one report, after showing it and a yes.
/// </summary>
public partial class Main
{
    private void ShowCrash(Version version, int? exitCode, int? startError = null) =>
        ShowCrash(version, _core!.Facts(version, _startedAt, exitCode, _openGl, startError));

    internal void ShowCrash(Version version, CrashFacts facts)
    {
        var cause = CrashAdvice.Classify(facts);
        var key = "crash." + cause.ToString().ToLowerInvariant();
        var (body, buttons) = OpenDialog(T(key + ".title"), "x-circle");
        Wide(body);
        Look.Text(body, T(key + ".text"));
        Look.Text(body, T("crash.steps"));
        Look.Text(body, T(key + ".steps"));
        if (facts.ExitCode is { } code) Look.Text(body, T("crash.code", $"0x{code:X8}"), Look.SoftInk).AddThemeFontSizeOverride("font_size", 16);

        Look.Button(buttons, T("crash.back"), Redraw);
        Look.Button(buttons, T("logs"), () => OS.ShellOpen(_core!.GameFolder), "newspaper");
        var windows = _core!.Platform == Platform.Windows;
        Button? main = null;
        switch (cause)
        {
            case CrashCause.VideoDriver:
                if (windows) Look.Button(buttons, T("crash.updates"), () => OS.ShellOpen("ms-settings:windowsupdate"));
                main = Look.Button(buttons, T("crash.opengl"), () => { Redraw(); Start(version, openGl: true); }, "play");
                break;
            case CrashCause.NoGraphics when windows:
                main = Look.Button(buttons, T("crash.updates"), () => OS.ShellOpen("ms-settings:windowsupdate"));
                break;
            case CrashCause.DiskFull when windows:
                main = Look.Button(buttons, T("crash.storage"), () => OS.ShellOpen("ms-settings:storagesense"));
                break;
            case CrashCause.Memory when windows:
                main = Look.Button(buttons, T("crash.pagefile"), () => OS.CreateProcess("SystemPropertiesPerformance.exe", []));
                break;
            case CrashCause.Damaged or CrashCause.Blocked when _core.Releases.FirstOrDefault(r => r.Version == version) is { } release:
                main = Look.Button(buttons, T("crash.reinstall"), () => Reinstall(release));
                break;
            case CrashCause.Unknown when CanReport():
                main = Look.Button(buttons, T("crash.report"), () => AskReport(version, facts));
                break;
        }
        if (main is not null) Look.Primary(main);
        (main ?? buttons.GetChild<Button>(0)).CallDeferred(Control.MethodName.GrabFocus);
    }

    private void Reinstall(Release release)
    {
        Redraw();
        try
        {
            _core!.Remove(release.Version);
        }
        catch (Exception e) when (e is LauncherException or IOException or UnauthorizedAccessException)
        {
            Report(e);
            return;
        }
        Install(release);
    }

    // development and test starts send nothing; a picture of the screen still shows the button
    private bool CanReport()
    {
        var pictured = false;
#if TOOLS
        pictured = System.Environment.GetEnvironmentVariable("GDE_LAUNCHER_SHOT") is { Length: > 0 };
#endif
        return _telemetry is { Active: true } || pictured;
    }

    private void AskReport(Version version, CrashFacts facts)
    {
        var memory = $"{GC.GetGCMemoryInfo().TotalAvailableMemoryBytes / (1024.0 * 1024 * 1024):0} GB";
        var gpu = CrashAdvice.Gpu(facts.Log);
        var extra = new Dictionary<string, string>
        {
            ["exit_code"] = facts.ExitCode is { } code ? $"0x{code:X8}" : $"start {facts.StartError}",
            ["memory"] = memory,
            ["log"] = string.Join('\n', CrashAdvice.Excerpt(facts.Log)),
        };
        var app = new TelemetryApp("game", version.ToString(3), OS.GetName(), "production", OS.GetVersion(), gpu);
        var report = new CrashReport("GameExit", "Het spel stopte: " + extra["exit_code"], [], Fatal: true) { Extra = extra };

        var (body, buttons) = OpenDialog(T("report.title"), "info");
        Wide(body);
        Look.Text(body, T("report.text"));
        var shown = new TextEdit
        {
            Editable = false,
            CustomMinimumSize = new Vector2(0, 220),
            WrapMode = TextEdit.LineWrappingMode.Boundary,
            AccessibilityName = T("report.title"),
            Text = $"versie {version.ToString(3)}\n{app.Platform} {app.OsVersion}\n{gpu}\n"
                + string.Join('\n', extra.Select(e => $"{e.Key}: {e.Value}")),
        };
        shown.AddThemeFontSizeOverride("font_size", 14);
        shown.AddThemeColorOverride("font_readonly_color", Look.Ink);
        shown.AddThemeStyleboxOverride("read_only", Look.Box(Look.Paper2, 0));
        body.AddChild(shown);
        var no = Look.Button(buttons, T("report.not"), () => ShowCrash(version, facts));
        var yes = Look.Button(buttons, T("report.send"), () =>
        {
            _ = _telemetry?.Report(report, app);
            Redraw();
            Say(T("report.sent"), "check");
        });
        no.CustomMinimumSize = yes.CustomMinimumSize = new Vector2(240, 52);
        no.CallDeferred(Control.MethodName.GrabFocus);
    }

    private static void Wide(Control body) => body.CustomMinimumSize = new Vector2(760, 0);
}

using System.Diagnostics;
using Gde.Launcher;
using Gde.Telemetry;
using Gde.Privacy;
using Godot;

namespace Gde.LauncherApp;

/// <summary>
/// Crash reports and play statistics of the launcher (AGENTS.md 4k, ADR 0130): the question, the two switches and what
/// is said. The answer is the file in the user folder of the game, so the game does not ask again.
/// </summary>
public partial class Main
{
    private TelemetryClient? _telemetry;
    private CheckBox _crashSwitch = null!, _statisticsSwitch = null!;

    private void PrivacySwitches(Container column)
    {
        _crashSwitch = Switch("privacy.crashes", on => (_telemetry?.Consent ?? new()) with { Crashes = on });
        _statisticsSwitch = Switch("privacy.statistics", on => (_telemetry?.Consent ?? new()) with { Statistics = on });

        CheckBox Switch(string key, Func<bool, Consent> next)
        {
            var box = new CheckBox { Text = T(key), CustomMinimumSize = new Vector2(0, 36) };
            box.Toggled += on => _telemetry?.Answer(next(on));
            column.AddChild(box);
            return box;
        }
    }

    private void SetupPrivacy(string userData)
    {
        var version = ProjectSettings.GetSetting("application/config/version").AsString();
        var allowed = TelemetryGate.Allows(OS.HasFeature("template"), DisplayServer.GetName() == "headless", OS.GetCmdlineUserArgs(), version);
        var app = new TelemetryApp("launcher", version, OS.GetName(), OS.IsDebugBuild() ? "debug" : "production", OS.GetVersion());
        var client = _telemetry = new TelemetryClient(allowed ? new HttpTelemetryTransport() : null, app, Path.Combine(userData, ConsentFile.Name));
        ShowSwitches();
        if (!allowed) return;
        client.Answered = consent => NativeCrashes.Set(consent.Crashes, app, client.Session);
        NativeCrashes.Set(client.Consent is { Crashes: true }, app, client.Session);
        OS.AddLogger(new Errors(client));
        AppDomain.CurrentDomain.UnhandledException += (_, e) =>
        {
            client.Error(e.ExceptionObject.ToString() ?? "", fatal: true);
            client.Flush(TimeSpan.FromSeconds(2));
        };
        TaskScheduler.UnobservedTaskException += (_, e) => client.Error(e.Exception.InnerException?.ToString() ?? e.Exception.ToString());
        Started();
    }

    private void Started()
    {
        _telemetry?.Track("launcher_started");
        _telemetry?.Log("info", "launcher.started");
    }

    private void ShowSwitches()
    {
        var consent = _telemetry?.Consent ?? new();
        _crashSwitch.SetPressedNoSignal(consent.Crashes);
        _statisticsSwitch.SetPressedNoSignal(consent.Statistics);
    }

    /// <summary>Asks once; a test or development start asks nothing, except for a picture of the question.</summary>
    private void AskPrivacy()
    {
        var pictured = false;
#if TOOLS
        pictured = System.Environment.GetEnvironmentVariable("GDE_LAUNCHER_ASK") is { Length: > 0 };
#endif
        if (_telemetry is null || !pictured && (!_telemetry.Active || _telemetry.Consent is not null)) return;
        var (body, buttons) = OpenDialog(T("consent.title"), "info");
        foreach (var key in new[] { "consent.crashes", "consent.statistics", "consent.never" }) Look.Text(body, T(key));
        var no = Look.Button(buttons, T("consent.no"), () => Choose(false));
        var yes = Look.Button(buttons, T("consent.yes"), () => Choose(true));
        no.CustomMinimumSize = yes.CustomMinimumSize = new Vector2(280, 52);
        no.CallDeferred(Control.MethodName.GrabFocus);

        void Choose(bool answer)
        {
            _telemetry.Answer(new Consent(answer, answer));
            ShowSwitches();
            Started();
            Redraw();
        }
    }

    private void GameStarted(Version version)
    {
        _telemetry?.Track("version_started", ("game_version", version.ToString(3)));
        _telemetry?.Log("info", "game.launched");
    }

    /// <summary>The times of one install, for the timing and the events.</summary>
    private sealed class InstallTimer(Version version, bool update)
    {
        public Version Version { get; } = version;
        public bool Update { get; } = update;
        public DateTime Start { get; } = DateTime.UtcNow;
        private readonly List<(string Step, DateTime At)> _steps = [];

        public void Step(string step)
        {
            lock (_steps)
                if (_steps.Count == 0 || _steps[^1].Step != step) _steps.Add((step, DateTime.UtcNow));
        }

        public TimedWork Work(string status)
        {
            var end = DateTime.UtcNow;
            lock (_steps)
                return new TimedWork("launcher.install", Start, end,
                    [.. _steps.Select((s, i) => new SpanPart("install." + s.Step, s.At, i + 1 < _steps.Count ? _steps[i + 1].At : end))], status);
        }
    }

    private InstallTimer InstallStarted(Version version) => new(version, _core!.Installer.Installed().Count > 0);

    private void InstallDone(InstallTimer timer)
    {
        var version = timer.Version.ToString(3);
        _telemetry?.Track(timer.Update ? "game_updated" : "game_installed", ("game_version", version));
        _telemetry?.Log("info", "version.installed");
        _telemetry?.Sample("launcher.install_time", (DateTime.UtcNow - timer.Start).TotalSeconds, "second");
        _telemetry?.Timed(timer.Work("ok"));
    }

    private void InstallFailed(InstallTimer timer, Exception e)
    {
        var reason = e switch { LauncherException l => l.Reason, IOException or UnauthorizedAccessException => "disk", _ => "other" };
        _telemetry?.Track("download_failed", ("game_version", timer.Version.ToString(3)), ("reason", reason));
        _telemetry?.Count("launcher.download_failed", ("reason", reason));
        _telemetry?.Log("error", $"download.failed {reason}");
        _telemetry?.Timed(timer.Work("internal_error"));
    }

    /// <summary>What Godot logs as an error or a warning, also the exceptions of this program.</summary>
    private sealed partial class Errors(TelemetryClient client) : Logger
    {
        public override void _LogError(string function, string file, int line, string code, string rationale, bool editorNotify, int errorType,
            Godot.Collections.Array<ScriptBacktrace> scriptBacktraces)
        {
            var message = rationale.Length > 0 ? rationale : code;
            if ((ErrorType)errorType == ErrorType.Warning)
            {
                client.Log("warn", message);
                return;
            }
            var text = message + string.Concat(scriptBacktraces.Select(b => "\n" + b.Format()));
            client.Log("error", text);
            client.Error(text, new CrashFrame(function, file, line));
        }
    }
}

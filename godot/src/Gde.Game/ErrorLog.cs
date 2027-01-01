using Gde.Telemetry;
using Godot;

namespace Gde.Game;

/// <summary>
/// Errors and crashes in a local file (user://fouten.log), to send along with a report; --no-error-log turns it off.
/// The file stays on this computer. <see cref="Reported"/> hands each error to the crash reports, which send only with
/// the consent of the player (Privacy/GameTelemetry.cs).
/// </summary>
public sealed partial class ErrorLog : Logger
{
    private const int MaxLines = 500;

    private static ErrorLog? _installed;

    /// <summary>The error with its stack, where it was raised and whether the program ends. Called from any thread.</summary>
    public static Action<string, CrashFrame?, bool>? Reported { get; set; }
    private readonly string _path;
    private readonly Lock _gate = new();
    private readonly HashSet<string> _seen = [];
    private int _lines;

    private ErrorLog(string path) => _path = path;

    public static void Install()
    {
        if (_installed is not null || OS.GetCmdlineUserArgs().Contains("--no-error-log")) return;
        var path = ProjectSettings.GlobalizePath("user://fouten.log");
        _installed = new ErrorLog(path);
        // one earlier run is kept
        if (File.Exists(path)) File.Move(path, path + ".vorige", true);
        OS.AddLogger(_installed);
        AppDomain.CurrentDomain.UnhandledException += (_, e) =>
        {
            var text = e.ExceptionObject.ToString() ?? "";
            _installed.Write(text);
            Reported?.Invoke(text, null, e.IsTerminating);
        };
        TaskScheduler.UnobservedTaskException += (_, e) =>
        {
            _installed.Write(e.Exception.ToString());
            Reported?.Invoke(e.Exception.InnerException?.ToString() ?? e.Exception.ToString(), null, false);
        };
    }

    /// <summary>A warning, for the logs of the crash reports. Called from any thread.</summary>
    public static Action<string>? Warned { get; set; }

    public override void _LogError(string function, string file, int line, string code, string rationale, bool editorNotify, int errorType,
        Godot.Collections.Array<ScriptBacktrace> scriptBacktraces)
    {
        if ((ErrorType)errorType == ErrorType.Warning)
        {
            Warned?.Invoke(rationale.Length > 0 ? rationale : code);
            return;
        }
        if (Gde.Launcher.RendererFallback.PipelinesFailed(rationale.Length > 0 ? rationale : code)) Rendering.RendererSwitch.NoteFailure();
        var trace = string.Concat(scriptBacktraces.Select(b => "\n" + b.Format()));
        var message = rationale.Length > 0 ? rationale : code;
        Write($"{message} ({Path.GetFileName(file)}:{line}){trace}");
        Reported?.Invoke(message + trace, new CrashFrame(function, file, line), false);
    }

    // the same error every frame is written once
    private void Write(string text)
    {
        lock (_gate)
        {
            if (_lines >= MaxLines || !_seen.Add(text)) return;
            _lines += 1 + text.Count(c => c == '\n');
            try
            {
                File.AppendAllText(_path, $"{DateTime.Now:yyyy-MM-dd HH:mm:ss} {text}\n");
            }
            catch (IOException)
            {
                // a full or locked disk must not break the game
            }
        }
    }
}

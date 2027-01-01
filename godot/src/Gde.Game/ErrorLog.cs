using Godot;

namespace Gde.Game;

/// <summary>
/// Errors and crashes in a local file (user://fouten.log), to send along with a report. Nothing leaves the computer
/// by itself; --no-error-log turns it off.
/// </summary>
public sealed partial class ErrorLog : Logger
{
    private const int MaxLines = 500;

    private static ErrorLog? _installed;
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
        AppDomain.CurrentDomain.UnhandledException += (_, e) => _installed.Write(e.ExceptionObject.ToString() ?? "");
        TaskScheduler.UnobservedTaskException += (_, e) => _installed.Write(e.Exception.ToString());
    }

    public override void _LogError(string function, string file, int line, string code, string rationale, bool editorNotify, int errorType,
        Godot.Collections.Array<ScriptBacktrace> scriptBacktraces)
    {
        if ((ErrorType)errorType == ErrorType.Warning) return;
        if (Gde.Launcher.RendererFallback.PipelinesFailed(rationale.Length > 0 ? rationale : code)) Rendering.RendererSwitch.NoteFailure();
        var trace = string.Concat(scriptBacktraces.Select(b => "\n" + b.Format()));
        Write($"{(rationale.Length > 0 ? rationale : code)} ({Path.GetFileName(file)}:{line}){trace}");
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

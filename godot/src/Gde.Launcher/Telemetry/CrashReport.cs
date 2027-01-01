using System.Globalization;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;

namespace Gde.Telemetry;

/// <summary>One line of a stack: the method, the file without its folders, the line.</summary>
public sealed record CrashFrame(string Function, string? File, int Line);

/// <summary>
/// An error as Sentry gets it. Made from text, because that is how Godot hands the exceptions of the game to its logger
/// (with the stack in it or in a backtrace of its own). The newest frame comes first here.
/// </summary>
public sealed partial record CrashReport(string Type, string Message, IReadOnlyList<CrashFrame> Frames, bool Fatal = false)
{
    private const int MaxFrames = 50;

    /// <summary>More about the error, already free of anything personal; only reports the player sends themselves have it.</summary>
    public IReadOnlyDictionary<string, string> Extra { get; init; } = new Dictionary<string, string>();

    [GeneratedRegex(@"^\s*(?:---> )?([A-Za-z_][\w.+`]*(?:Exception|Error))\s*:\s?(.*)$")]
    private static partial Regex Header();

    // .NET: "at Ns.Type.Method(Args) in C:\dir\File.cs:line 12"
    [GeneratedRegex(@"^\s*at (.+?\))(?: in (.+):line (\d+))?\s*$")]
    private static partial Regex NetFrame();

    // Godot's backtrace: "[0] Ns.Type.Method (res://dir/File.cs:12)"
    [GeneratedRegex(@"^\s*\[\d+\] (.+?) \((.+):(\d+)\)\s*$")]
    private static partial Regex GodotFrame();

    /// <param name="origin">Where Godot says the error was raised, used when the text has no stack.</param>
    public static CrashReport Parse(string text, CrashFrame? origin = null, bool fatal = false, IEnumerable<string>? names = null)
    {
        var known = (names ?? Scrub.OwnNames()).ToArray();
        string? type = null, message = null;
        // Godot adds a backtrace of its own, which for an exception shows only its logger: the stack of .NET wins
        List<CrashFrame> stack = [], logger = [];
        foreach (var line in text.Split('\n', StringSplitOptions.RemoveEmptyEntries))
        {
            var clean = line.TrimEnd('\r');
            var net = NetFrame().Match(clean);
            var frame = net.Success ? net : GodotFrame().Match(clean);
            if (frame.Success)
            {
                var into = net.Success ? stack : logger;
                if (into.Count < MaxFrames)
                    into.Add(new CrashFrame(Scrub.Names(frame.Groups[1].Value, known), FileName(frame.Groups[2].Value, known),
                        int.TryParse(frame.Groups[3].Value, CultureInfo.InvariantCulture, out var at) ? at : 0));
                continue;
            }
            if (type is null && Header().Match(clean) is { Success: true } header)
                (type, message) = (header.Groups[1].Value, header.Groups[2].Value);
            else message ??= clean;
        }
        var frames = stack.Count > 0 ? stack : logger;
        if (frames.Count == 0 && origin is not null)
            frames.Add(origin with { Function = Scrub.Names(origin.Function, known), File = FileName(origin.File, known) });
        return new CrashReport(type ?? "GodotError", Scrub.Message(message ?? "", known), frames, fatal);
    }

    private static string? FileName(string? path, string[] names)
    {
        if (string.IsNullOrEmpty(path)) return null;
        return Scrub.Names(path[(path.LastIndexOfAny(['/', '\\']) + 1)..], names);
    }

    /// <summary>The same error over and over is one.</summary>
    public string Key => $"{Type}|{Message}|{(Frames.Count > 0 ? $"{Frames[0].Function}:{Frames[0].Line}" : "")}";

    /// <summary>The envelope of the Sentry ingest API: no identity, no server name and a null address.</summary>
    public byte[] Envelope(TelemetryApp app, Guid id, DateTime now)
    {
        var frames = new JsonArray();
        // Sentry wants the oldest call first
        foreach (var frame in Frames.Reverse())
        {
            var item = new JsonObject { ["function"] = frame.Function, ["in_app"] = frame.Function.Contains("Gde.", StringComparison.Ordinal) };
            if (frame.File is not null) item["filename"] = frame.File;
            if (frame.Line > 0) item["lineno"] = frame.Line;
            frames.Add(item);
        }
        var exception = new JsonObject { ["type"] = Type, ["value"] = Message, ["mechanism"] = new JsonObject { ["type"] = "generic", ["handled"] = !Fatal } };
        if (frames.Count > 0) exception["stacktrace"] = new JsonObject { ["frames"] = frames };
        var contexts = new JsonObject { ["os"] = new JsonObject { ["name"] = app.Platform, ["version"] = app.OsVersion } };
        if (app.Gpu.Length > 0) contexts["gpu"] = new JsonObject { ["name"] = app.Gpu };
        var extra = new JsonObject();
        foreach (var (key, value) in Extra) extra[key] = value;
        var payload = new JsonObject
        {
            ["event_id"] = id.ToString("N"),
            ["timestamp"] = now.ToUniversalTime().ToString("o", CultureInfo.InvariantCulture),
            ["platform"] = "csharp",
            ["level"] = Fatal ? "fatal" : "error",
            ["release"] = app.Release,
            ["environment"] = app.Environment,
            ["tags"] = new JsonObject { ["program"] = app.Program, ["platform"] = app.Platform },
            ["contexts"] = contexts,
            ["extra"] = extra,
            ["sdk"] = app.Sdk(),
            ["user"] = TelemetryApp.NoAddress(),
            ["exception"] = new JsonObject { ["values"] = new JsonArray(exception) },
        }.ToJsonString();
        return SentryData.Envelope(new JsonObject { ["event_id"] = id.ToString("N") }, new JsonObject { ["type"] = "event" }, payload);
    }
}

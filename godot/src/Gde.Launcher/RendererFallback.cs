using System.Globalization;
using System.Text.RegularExpressions;

namespace Gde.Launcher;

/// <summary>What the player chose in the settings.</summary>
public enum RendererChoice { Auto, Vulkan, OpenGl }

/// <summary>Whether and why the game restarts itself with OpenGL.</summary>
public enum RendererSwitchReason { None, Chosen, Broken }

/// <summary>What renderer.cfg holds: OpenGL from now on, the video driver it was decided with, a failure to act on.</summary>
public sealed record RendererState(bool OpenGl = false, string Driver = "", bool Failed = false);

/// <summary>
/// The fall back to OpenGL on a video driver too old for the shaders (#2047), without anything of Godot: used by the
/// game, the launcher and the tests. The file user://renderer.cfg is read by the engine itself before the first shader
/// (project setting application/config/project_settings_override). It only says OpenGL once an OpenGL run has drawn:
/// a renderer that does not work can so never lock a player out.
/// </summary>
public static partial class RendererFallback
{
    public const string FileName = "renderer.cfg";
    /// <summary>The user argument of the run that tries OpenGL.</summary>
    public const string Trial = "--renderer-trial";

    /// <summary>The engine arguments for a run on OpenGL.</summary>
    public static readonly string[] OpenGlArguments = ["--rendering-driver", "opengl3"];

    [GeneratedRegex(@"Couldn't create Vulkan \w+ pipelines \(VkResult error (-?\d+)\)")]
    private static partial Regex PipelineError();

    /// <summary>A driver from before Vulkan 1.1 (2018). An unreadable version says nothing.</summary>
    public static bool TooOld(string apiVersion)
    {
        var parts = apiVersion.Split('.');
        return parts.Length >= 2 && int.TryParse(parts[0], NumberStyles.None, CultureInfo.InvariantCulture, out var major)
            && int.TryParse(parts[1], NumberStyles.None, CultureInfo.InvariantCulture, out var minor) && major == 1 && minor < 1;
    }

    /// <summary>The engine could not make its pipelines; not for lack of memory (-1, -2), which a driver is not to blame for.</summary>
    public static bool PipelinesFailed(string log) => PipelineError().Matches(log).Any(m => m.Groups[1].Value is not ("-1" or "-2"));

    /// <summary>
    /// For a game that now draws with Vulkan. Forcing Vulkan skips the guess by version, never a real failure: the
    /// setting cannot keep a player in a game that does not start.
    /// </summary>
    public static RendererSwitchReason Decide(RendererChoice choice, string apiVersion, bool pipelinesFailed, RendererState state) =>
        choice == RendererChoice.OpenGl ? RendererSwitchReason.Chosen
        : pipelinesFailed || state.Failed || choice == RendererChoice.Auto && TooOld(apiVersion) ? RendererSwitchReason.Broken
        : RendererSwitchReason.None;

    /// <summary>A newer driver than the one OpenGL was chosen for: Vulkan gets another chance.</summary>
    public static bool DriverChanged(RendererChoice choice, RendererState state, string driver) =>
        choice == RendererChoice.Auto && state.OpenGl && state.Driver.Length > 0 && driver.Length > 0 && state.Driver != Plain(driver);

    public static RendererState Parse(string text) => new(
        text.Contains("rendering_method=\"gl_compatibility\"", StringComparison.Ordinal),
        DriverLine().Match(text) is { Success: true } driver ? driver.Groups[1].Value : "",
        text.Contains("renderer/failed=true", StringComparison.Ordinal));

    [GeneratedRegex("renderer/driver=\"([^\"]*)\"")]
    private static partial Regex DriverLine();

    public static string Write(RendererState state) =>
        (state.OpenGl ? "[rendering]\n\nrenderer/rendering_method=\"gl_compatibility\"\n\n" : "")
        + $"[gde]\n\nrenderer/driver=\"{Plain(state.Driver)}\"\nrenderer/failed={(state.Failed ? "true" : "false")}\n";

    private static string Plain(string text) => text.Replace('"', ' ').Replace('\\', ' ').Replace('\n', ' ');

    public static RendererState Load(string path) => Parse(ReadShared(path));

    /// <summary>False when the file could not be written.</summary>
    public static bool Save(string path, RendererState state)
    {
        try
        {
            if (Path.GetDirectoryName(path) is { Length: > 0 } folder) Directory.CreateDirectory(folder);
            File.WriteAllText(path, Write(state));
            return true;
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            return false;
        }
    }

    public static void Forget(string path)
    {
        try
        {
            File.Delete(path);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
        }
    }

    /// <summary>The text of a file that may be open elsewhere, such as the log of a running game; empty when there is none.</summary>
    public static string ReadShared(string path)
    {
        try
        {
            using var reader = new StreamReader(new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete));
            return reader.ReadToEnd();
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            return "";
        }
    }

    /// <summary>The log of the last run, in the user folder of the game.</summary>
    public static string Log(string userData) => Path.Combine(userData, "logs", "godot.log");
}

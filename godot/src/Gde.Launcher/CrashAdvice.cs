using System.Text.RegularExpressions;
using Gde.Telemetry;

namespace Gde.Launcher;

/// <summary>Why a game stopped, as far as the launcher can tell. Only <see cref="Unknown"/> is not for the player to solve.</summary>
public enum CrashCause { VideoDriver, NoGraphics, Memory, DiskFull, Damaged, Blocked, NoWriteAccess, Unsupported, Unknown }

/// <summary>
/// What is known after a run: the exit code (or the error of the system when it could not be started at all), the log of
/// this run, and what the launcher saw of the installation and the disk.
/// </summary>
public sealed record CrashFacts(int? ExitCode = null, string Log = "", bool OpenGl = false, bool FilesMissing = false,
    long? FreeBytes = null, int? StartError = null, bool CanWrite = true);

/// <summary>Sorts a crash into something the player can act on (#2047). Nothing of the screen, so the tests can read it.</summary>
public static partial class CrashAdvice
{
    /// <summary>Under this the game cannot even write its saves and logs.</summary>
    private const long LittleRoom = 300_000_000;

    public static CrashCause Classify(CrashFacts facts)
    {
        var log = facts.Log;
        bool Says(params string[] any) => any.Any(text => log.Contains(text, StringComparison.OrdinalIgnoreCase));

        switch (facts.StartError)
        {
            // access denied, a virus found, or a rule that forbids the program
            case 5 or 225 or 226 or 1260: return CrashCause.Blocked;
            case 2 or 3 or 126: return CrashCause.Damaged;
            case 8 or 14 or 1455: return CrashCause.Memory;
            case 112: return CrashCause.DiskFull;
            case 193 or 216: return CrashCause.Unsupported;
        }
        if (RendererFallback.PipelinesFailed(log))
            return facts.OpenGl || Says("- Compatibility -") ? CrashCause.NoGraphics : CrashCause.VideoDriver;
        if (Says("required OpenGL", "required Vulkan version", "Unable to initialize OpenGL", "Unable to initialize Vulkan"))
            return CrashCause.NoGraphics;
        // STATUS_NO_MEMORY and STATUS_COMMITMENT_LIMIT (the page file)
        if (facts.ExitCode is unchecked((int)0xC0000017) or unchecked((int)0xC000012D)
            || Says("System.OutOfMemoryException", "Out of memory", "paging file is too small", "VkResult error -1)", "VkResult error -2)"))
            return CrashCause.Memory;
        if (facts.FreeBytes is < LittleRoom || Says("not enough space on the disk", "No space left on device"))
            return CrashCause.DiskFull;
        // a DLL that is not there or broken
        if (facts.FilesMissing || facts.ExitCode is unchecked((int)0xC0000135) or unchecked((int)0xC000007B) or unchecked((int)0xC0000142)
            || Says("beschadigd of van een andere versie", "De wereld ontbreekt", "De wereld is niet compleet"))
            return CrashCause.Damaged;
        if (!facts.CanWrite || Says("Access to the path")) return CrashCause.NoWriteAccess;
        // an instruction this processor does not have
        if (facts.ExitCode is unchecked((int)0xC000001D)) return CrashCause.Unsupported;
        return CrashCause.Unknown;
    }

    private const int ExcerptLines = 40;

    /// <summary>
    /// What of a log may go along with a report: the versions of engine and video driver, errors and warnings with their
    /// stacks, and nothing else the game printed. Every line is scrubbed of paths, names, addresses and quoted text.
    /// </summary>
    public static IReadOnlyList<string> Excerpt(string log, IEnumerable<string>? names = null)
    {
        var known = (names ?? Scrub.OwnNames()).ToArray();
        return [.. log.Split('\n').Select(line => line.TrimEnd('\r')).Where(line => Telling().IsMatch(line))
            .Select(line => Scrub.Message(line, known)).TakeLast(ExcerptLines)];
    }

    [GeneratedRegex(@"^(Godot Engine |Vulkan \d|OpenGL API |ERROR:|WARNING:|SCRIPT ERROR|USER ERROR|\s+at:? |Unhandled )|Exception\b")]
    private static partial Regex Telling();

    /// <summary>The name of the video card as the engine wrote it at the top of its log; empty when it did not get there.</summary>
    public static string Gpu(string log) => Device().Match(log) is { Success: true } found ? found.Groups[1].Value.Trim() : "";

    [GeneratedRegex(@"^(?:Vulkan|OpenGL API) [^\r\n]*Using Device[^:\r\n]*: ([^\r\n]+)", RegexOptions.Multiline)]
    private static partial Regex Device();
}

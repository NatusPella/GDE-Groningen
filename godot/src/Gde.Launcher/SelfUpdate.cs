using System.Diagnostics;
using System.Formats.Tar;
using System.IO.Compression;

namespace Gde.Launcher;

/// <summary>A newer launcher in the newest release, with the checksums of that release.</summary>
public sealed record LauncherOffer(Version Version, ReleaseFile File, ReleaseFile Sums);

/// <summary>Installer: Windows, installed with the setup. Replace: the unpacked archive. Manual: anything else.</summary>
public enum UpdateKind { Installer, Replace, Manual }

/// <summary>
/// How the launcher puts a newer one in its own place (ADR 0130), after the file has been checked. Until the swap is
/// done the old one stays whole; on a failure it is put back.
/// </summary>
public static class SelfUpdate
{
    /// <summary>Where a player gets the launcher by hand.</summary>
    public const string Page = "https://github.com/NatusPella/GDE-Groningen/releases";
    private const string Program = "gde-groningen-launcher", Fresh = ".launcher-new", Former = ".launcher-old";

    public static UpdateKind Kind(Platform platform, string program)
    {
        var folder = Path.GetDirectoryName(program)!;
        return platform switch
        {
            // only a launcher of the setup: the setup would put a second one next to an unpacked zip
            Platform.Windows => File.Exists(Path.Combine(folder, "unins000.exe")) ? UpdateKind.Installer : UpdateKind.Manual,
            Platform.Linux => Path.GetFileName(program) == Program ? UpdateKind.Replace : UpdateKind.Manual,
            _ => Bundle(program) is null ? UpdateKind.Manual : UpdateKind.Replace,
        };
    }

    /// <summary>The .app folder a program of macOS sits in (X.app/Contents/MacOS/x), or null.</summary>
    private static string? Bundle(string program) =>
        Path.GetDirectoryName(Path.GetDirectoryName(Path.GetDirectoryName(program))) is { } app && app.EndsWith(".app", StringComparison.Ordinal) ? app : null;

    /// <summary>
    /// The setup over the installed folder. With /relaunch=1 it starts the launcher again afterwards, also the old
    /// one when it could not finish (installer/launcher.iss).
    /// </summary>
    public static ProcessStartInfo Setup(string setup, string program)
    {
        var start = new ProcessStartInfo(setup) { UseShellExecute = false };
        foreach (var argument in new[] { "/SILENT", "/SUPPRESSMSGBOXES", "/NORESTART", "/CLOSEAPPLICATIONS", "/NORESTARTAPPLICATIONS",
            "/relaunch=1",
            "/DIR=" + Path.GetDirectoryName(program) })
            start.ArgumentList.Add(argument);
        return start;
    }

    /// <summary>Puts the content of the archive in place of the running launcher.</summary>
    /// <returns>The program to start.</returns>
    public static string Replace(Platform platform, string archive, string program)
    {
        var app = platform == Platform.MacOS ? Bundle(program) : null;
        var folder = Path.GetDirectoryName(app ?? program)!;
        var fresh = Path.Combine(folder, Fresh);
        var former = Path.Combine(folder, Former);
        var moved = new List<(string From, string To)>();
        try
        {
            Delete(fresh);
            Delete(former);
            Directory.CreateDirectory(fresh);
            using (var file = File.OpenRead(archive))
            using (var plain = new GZipStream(file, CompressionMode.Decompress))
                TarFile.ExtractToDirectory(plain, fresh, overwriteFiles: true);
            // of the Mac only the program folder: next to it may be anything (/Applications)
            var names = app is null ? Directory.EnumerateFileSystemEntries(fresh).Select(e => Path.GetFileName(e)).ToArray()
                : [.. Directory.EnumerateDirectories(fresh, "*.app").Select(e => Path.GetFileName(e))];
            var complete = app is null ? names.Contains(Program)
                : names.Length == 1 && Directory.Exists(Path.Combine(fresh, names[0], "Contents", "MacOS"));
            if (!complete) throw new LauncherException("incomplete");
            Directory.CreateDirectory(former);
            foreach (var name in names)
            {
                // the player may have given the .app another name
                var target = app ?? Path.Combine(folder, name);
                if (Path.Exists(target)) Move(target, Path.Combine(former, name), moved);
                Move(Path.Combine(fresh, name), target, moved);
            }
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or InvalidDataException or LauncherException)
        {
            // back to how it was, the last step first
            foreach (var (from, to) in Enumerable.Reverse(moved)) Directory.Move(to, from);
            Delete(former);
            throw e as LauncherException ?? new LauncherException("update", e);
        }
        finally
        {
            Delete(fresh);
        }
        return program;
    }

    /// <summary>What an update left next to the program; only for a launcher that runs, so the update worked or was undone.</summary>
    public static void CleanUp(Platform platform, string program)
    {
        var folder = Path.GetDirectoryName((platform == Platform.MacOS ? Bundle(program) : null) ?? program)!;
        Delete(Path.Combine(folder, Fresh));
        Delete(Path.Combine(folder, Former));
    }

    // Directory.Move moves a file too
    private static void Move(string from, string to, List<(string, string)> moved)
    {
        Directory.Move(from, to);
        moved.Add((from, to));
    }

    private static void Delete(string folder)
    {
        try
        {
            if (Directory.Exists(folder)) Directory.Delete(folder, recursive: true);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            // cleaned up at a later start
        }
    }
}

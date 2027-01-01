using System.Diagnostics;
using System.Globalization;

namespace Gde.Launcher;

/// <summary>
/// The profile of the JavaScript game (Electron's userData) and what the launcher does to keep it safe (ADR 0115): a
/// backup before every start of an old version, a copy of its own per old version, and putting a backup back.
/// </summary>
public sealed class OldProfile(string real, string home)
{
    private const int Keep = 10;
    private const string Stamp = "yyyyMMdd-HHmmss-fff";

    // rebuilt by Chromium, or tied to the running process (the list of desktop/userdata.js of the JavaScript game)
    private static readonly HashSet<string> Skip = new(StringComparer.OrdinalIgnoreCase)
    {
        "Cache", "Code Cache", "GPUCache", "DawnCache", "DawnGraphiteCache", "DawnWebGPUCache", "GrShaderCache", "ShaderCache",
        "Crashpad", "SingletonLock", "SingletonSocket", "SingletonCookie", "lockfile",
    };

    private string Backups => Path.Combine(home, "old-backups");

    /// <summary>The folder of the profile of one old version; the game gets it through GDE_TEST_PROFILE.</summary>
    public string Own(Version version) => Path.Combine(home, "old-profiles", version.ToString(3));

    /// <summary>Where the installed JavaScript game keeps its saves and settings.</summary>
    public static string Real(Platform platform)
    {
        var user = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
        var parent = platform switch
        {
            Platform.Windows => Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),
            Platform.MacOS => Path.Combine(user, "Library", "Application Support"),
            _ => Environment.GetEnvironmentVariable("XDG_CONFIG_HOME") is { Length: > 0 } config ? config : Path.Combine(user, ".config"),
        };
        return Path.Combine(parent, "GDE Groningen");
    }

    /// <summary>A backup of the real profile, and the copy this version plays on (made once).</summary>
    /// <returns>The folder of that copy.</returns>
    public string Prepare(Version version)
    {
        var own = Own(version);
        try
        {
            Backup("voor-" + version.ToString(3));
            if (!Directory.Exists(own))
            {
                if (Directory.Exists(real)) Copy(real, own);
                else Directory.CreateDirectory(own);
            }
            return own;
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            // without the backup the old game does not start
            throw new LauncherException("saves", e);
        }
    }

    /// <summary>
    /// A version before 0.60.2 has no switch for its profile: 0.24.0 and later pin it to AppData, the earlier ones
    /// follow Chromium's --user-data-dir. It gets both, into its own folder: USERPROFILE moves AppData along, and with
    /// it every version of the JavaScript game. Nothing is copied in, so nothing of the real profile is read.
    /// </summary>
    public void Isolate(Version version, ProcessStartInfo start)
    {
        var own = Path.GetFullPath(Own(version));
        var user = Path.Combine(own, "home");
        var roaming = Path.Combine(user, "AppData", "Roaming");
        var local = Path.Combine(user, "AppData", "Local");
        try
        {
            Directory.CreateDirectory(roaming);
            Directory.CreateDirectory(local);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            throw new LauncherException("disk", e);
        }
        (start.Environment["USERPROFILE"], start.Environment["APPDATA"], start.Environment["LOCALAPPDATA"]) = (user, roaming, local);
        start.ArgumentList.Add("--user-data-dir=" + Path.Combine(own, "profile"));
    }

    /// <summary>Names of the backups, newest first: "yyyyMMdd-HHmmss-fff reason".</summary>
    public IReadOnlyList<string> List() => Directory.Exists(Backups)
        ? [.. Directory.GetDirectories(Backups).Select(d => Path.GetFileName(d)).Where(n => !n.EndsWith(".half", StringComparison.Ordinal))
            .OrderDescending(StringComparer.Ordinal)]
        : [];

    /// <summary>When a backup of <see cref="List"/> was made, or null.</summary>
    public static DateTime? MadeAt(string name) =>
        name.Length >= 15 && DateTime.TryParseExact(name[..15], "yyyyMMdd-HHmmss", CultureInfo.InvariantCulture, DateTimeStyles.None, out var at) ? at : null;

    private void Backup(string reason)
    {
        if (!Directory.Exists(real) || !Directory.EnumerateFileSystemEntries(real).Any()) return;
        // the name gives the order, also for the pruning below: always after the newest, also within one millisecond or
        // when the clock went back (end of summer time)
        var at = DateTime.Now;
        if (List() is [var newest, ..] && newest.Length >= Stamp.Length
            && DateTime.TryParseExact(newest[..Stamp.Length], Stamp, CultureInfo.InvariantCulture, DateTimeStyles.None, out var last)
            && at < last.AddMilliseconds(1))
            at = last.AddMilliseconds(1);
        var name = $"{at.ToString(Stamp, CultureInfo.InvariantCulture)} {reason}";
        Copy(real, Path.Combine(Backups, name));
        foreach (var old in List().Skip(Keep)) Directory.Delete(Path.Combine(Backups, old), true);
    }

    /// <summary>
    /// Puts a backup back in place of the real profile. What is there now is backed up first; on a failure it stays as
    /// it was. Refused while the game runs on it.
    /// </summary>
    public void Restore(string name)
    {
        var from = Path.Combine(Backups, name);
        if (!List().Contains(name)) throw new LauncherException("saves");
        if (InUse(real)) throw new LauncherException("busy");
        var aside = real + ".voor-herstellen";
        var fresh = real + ".herstellen";
        try
        {
            // the copy of the chosen backup comes first: the backup of the current state may push it out of the list
            if (Directory.Exists(fresh)) Directory.Delete(fresh, true);
            Copy(from, fresh);
            Backup("voor-herstellen");
            if (Directory.Exists(aside)) Directory.Delete(aside, true);
            if (Directory.Exists(real)) Directory.Move(real, aside);
            try
            {
                Directory.Move(fresh, real);
            }
            catch
            {
                if (Directory.Exists(aside)) Directory.Move(aside, real);
                throw;
            }
            if (Directory.Exists(aside)) Directory.Delete(aside, true);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            throw new LauncherException("disk", e);
        }
    }

    /// <summary>Whether a running game holds this profile.</summary>
    public static bool InUse(string profile)
    {
        // Windows: Chromium keeps this file open without sharing
        var file = Path.Combine(profile, "lockfile");
        if (File.Exists(file))
        {
            try
            {
                using var open = new FileStream(file, FileMode.Open, FileAccess.ReadWrite, FileShare.None);
            }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException)
            {
                return true;
            }
        }
        // macOS and Linux: a link to "host-pid"; it stays behind after a crash
        if (new FileInfo(Path.Combine(profile, "SingletonLock")).LinkTarget is not { } target) return false;
        if (!int.TryParse(target[(target.LastIndexOf('-') + 1)..], out var pid)) return true;
        try
        {
            using var process = Process.GetProcessById(pid);
            return !process.HasExited;
        }
        catch (ArgumentException)
        {
            return false;
        }
    }

    /// <summary>All or nothing, without caches. A running game makes it fail rather than copy half a database.</summary>
    private static void Copy(string from, string to)
    {
        if (InUse(from)) throw new LauncherException("busy");
        var half = to + ".half";
        if (Directory.Exists(half)) Directory.Delete(half, true);
        Directory.CreateDirectory(half);
        CopyInto(new DirectoryInfo(from), half);
        Directory.Move(half, to);
    }

    private static void CopyInto(DirectoryInfo from, string to)
    {
        foreach (var entry in from.EnumerateFileSystemInfos())
        {
            if (Skip.Contains(entry.Name) || entry.LinkTarget is not null) continue;
            var target = Path.Combine(to, entry.Name);
            if (entry is DirectoryInfo folder)
            {
                Directory.CreateDirectory(target);
                CopyInto(folder, target);
            }
            else File.Copy(entry.FullName, target);
        }
    }
}

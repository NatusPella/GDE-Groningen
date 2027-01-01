using System.Formats.Tar;
using System.IO.Compression;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text.Json;

namespace Gde.Launcher;

/// <summary>A data zip that was unpacked into a version, so that a later version with the same one can link its files.</summary>
public sealed record InstalledPart(string Sha, IReadOnlyList<string> Files);

public sealed record InstalledVersion(string Version, int? Protocol, IReadOnlyList<InstalledPart> Parts);

/// <summary>
/// Done, Total and Unpacked are bytes of what has to be downloaded: what has arrived and what is unpacked already.
/// Step is "download", "check" or "unpack"; while a download runs, Meanwhile says what happens beside it.
/// </summary>
public readonly record struct InstallProgress(string Step, long Done, long Total, long Unpacked = 0, string? Meanwhile = null);

/// <summary>
/// Versions side by side in {home}/versions/{version}. A new one is built in a staging folder and moved into place in
/// one step; until then the old one stays as it was.
/// </summary>
public sealed class Installer(string home, Platform platform, Downloads downloads)
{
    private const string Record = "install.json", Staging = ".staging-", Old = ".old-", Trash = ".trash-";
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    private string Versions => Path.Combine(home, "versions");
    public string FolderOf(Version version) => Path.Combine(Versions, version.ToString(3));

    /// <summary>The program of an installed version, or null when it is not there.</summary>
    public string? ProgramOf(Version version) => Program(FolderOf(version));

    private string? Program(string folder)
    {
        if (platform != Platform.MacOS)
        {
            var name = platform == Platform.Windows ? "GDE Groningen.exe" : "gde-groningen";
            if (!Directory.Exists(folder)) return null;
            // the archives of the JavaScript game may hold everything in one folder
            return Directory.EnumerateDirectories(folder).Order(StringComparer.Ordinal).Prepend(folder)
                .Select(f => Path.Combine(f, name)).FirstOrDefault(File.Exists);
        }
        var binaries = Path.Combine(folder, "GDE Groningen.app", "Contents", "MacOS");
        return Directory.Exists(binaries) ? Directory.EnumerateFiles(binaries).Order(StringComparer.Ordinal).FirstOrDefault() : null;
    }

    /// <summary>Whether the program or one of the unpacked data files of a version is gone.</summary>
    public bool Missing(Version version)
    {
        var folder = FolderOf(version);
        return Program(folder) is null || Read(folder) is { } record
            && record.Parts.Any(part => part.Files.Any(file => !File.Exists(Path.Combine(folder, file))));
    }

    /// <summary>Newest first.</summary>
    public IReadOnlyList<(Version Version, InstalledVersion Record)> Installed()
    {
        var all = new List<(Version, InstalledVersion)>();
        if (!Directory.Exists(Versions)) return all;
        foreach (var folder in Directory.EnumerateDirectories(Versions))
            if (ReleaseList.Parse(Path.GetFileName(folder)) is { } version && Read(folder) is { } record && Program(folder) is not null)
                all.Add((version, record));
        all.Sort((a, b) => b.Item1.CompareTo(a.Item1));
        return all;
    }

    private static InstalledVersion? Read(string folder)
    {
        try
        {
            return JsonSerializer.Deserialize<InstalledVersion>(File.ReadAllText(Path.Combine(folder, Record)), Json) is { Parts: not null } r ? r : null;
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or JsonException)
        {
            return null;
        }
    }

    /// <summary>Puts right what an interrupted install or removal left. Only call while holding the lock of the home folder.</summary>
    public void Recover()
    {
        if (!Directory.Exists(Versions)) return;
        foreach (var folder in Directory.GetDirectories(Versions))
        {
            var name = Path.GetFileName(folder);
            if (name.StartsWith(Old, StringComparison.Ordinal) && !Directory.Exists(Path.Combine(Versions, name[Old.Length..])))
                Directory.Move(folder, Path.Combine(Versions, name[Old.Length..]));
            else if (name.StartsWith('.')) Delete(folder);
        }
    }

    public void Remove(Version version)
    {
        var folder = FolderOf(version);
        if (!Directory.Exists(folder)) return;
        var trash = Path.Combine(Versions, Trash + version.ToString(3));
        Delete(trash);
        try
        {
            // fails on Windows while the game of this version runs, and then nothing is half removed
            Directory.Move(folder, trash);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            throw new LauncherException("busy", e);
        }
        Delete(trash);
    }

    public async Task Install(Release release, Action<InstallProgress>? progress = null, CancellationToken cancel = default)
    {
        var sums = release.Sums is { } list ? ReleaseList.Checksums(await downloads.Text(list.Url, cancel).ConfigureAwait(false)) : [];
        // a release that is still being uploaded lists parts in the checksums that are not there yet
        var stem = $"GDE-Groningen-{release.Version.ToString(3)}-data-";
        if (!release.Old && sums.Keys.Count(n => n.StartsWith(stem, StringComparison.Ordinal) && n.EndsWith(".zip", StringComparison.Ordinal)) > release.Data.Count)
            throw new LauncherException("incomplete");
        var files = release.Data.Prepend(release.Program).ToArray();
        var wanted = files.Select(f => Expected(f, sums, release.Old)).ToArray();
        var installed = Installed().Where(i => i.Version != release.Version).ToArray();
        // index 0 is the program, which is always fetched
        var reuse = wanted.Select((sha, i) => i == 0 ? null : Find(installed, sha)).ToArray();
        var total = files.Where((_, i) => reuse[i] is null).Sum(f => f.Size);

        var cache = Path.Combine(home, "downloads");
        var staging = Path.Combine(Versions, Staging + release.Version.ToString(3));
        Directory.CreateDirectory(cache);
        // downloads of other releases are of no use any more
        foreach (var file in Directory.EnumerateFiles(cache))
            if (!wanted.Contains(Path.GetFileNameWithoutExtension(file))) File.Delete(file);
        Delete(staging);
        Directory.CreateDirectory(staging);
        // the zips and what comes out of them; data is compressed already. What an earlier try fetched is there already
        var fetched = Directory.EnumerateFiles(cache).Sum(f => new FileInfo(f).Length);
        if (Free() is { } free && free < total * 2 + total / 5 - fetched) throw new LauncherException("space");

        try
        {
            await Build(release, files, wanted, reuse, total, cache, staging, progress, cancel).ConfigureAwait(false);
        }
        finally
        {
            // after a failure the half-built version would only take room; the downloads stay for the next try
            Delete(staging);
        }
    }

    private async Task Build(Release release, ReleaseFile[] files, string[] wanted, (string Folder, InstalledPart Part)?[] reuse, long total,
        string cache, string staging, Action<InstallProgress>? progress, CancellationToken cancel)
    {
        var parts = new List<InstalledPart>();
        // the download and the unpacking report from two threads
        var gate = new object();
        long arrived = 0, unpacked = 0, before = 0;
        var fetching = false;
        string? work = null;
        void Tell()
        {
            lock (gate)
                progress?.Invoke(fetching ? new("download", arrived, total, unpacked, work) : new(work ?? "download", arrived, total, unpacked));
        }
        void Now(Action change)
        {
            lock (gate)
            {
                change();
                Tell();
            }
        }
        string Part(int i) => Path.Combine(cache, wanted[i] + ".part");

        async Task Fetch(int i, CancellationToken token)
        {
            var done = before;
            before += files[i].Size;
            Now(() => fetching = true);
            await downloads.Fetch(files[i].Url, Part(i), files[i].Size, n => Now(() => arrived = done + n), token).ConfigureAwait(false);
            Now(() => (arrived, fetching) = (done + files[i].Size, false));
        }

        async Task Use(int i, CancellationToken token)
        {
            var (file, sha) = (files[i], wanted[i]);
            if (reuse[i] is { } from)
            {
                Now(() => work = "unpack");
                foreach (var name in from.Part.Files) Link(Path.Combine(from.Folder, name), Inside(staging, name));
                parts.Add(from.Part);
                Now(() => work = null);
                return;
            }
            var part = Part(i);
            Now(() => work = "check");
            await using (var stream = File.OpenRead(part))
                if (Convert.ToHexStringLower(await SHA256.HashDataAsync(stream, token).ConfigureAwait(false)) != sha)
                {
                    stream.Close();
                    File.Delete(part);
                    throw new LauncherException("checksum");
                }
            token.ThrowIfCancellationRequested();
            Now(() => work = "unpack");
            var names = Unpack(part, file.Name, staging);
            if (i > 0) parts.Add(new InstalledPart(sha, names));
            File.Delete(part);
            Now(() => (unpacked, work) = (unpacked + file.Size, null));
        }

        await Pipeline.Run(files.Length, i => reuse[i] is null, Fetch, Use, cancel).ConfigureAwait(false);
        cancel.ThrowIfCancellationRequested();
        if (Program(staging) is null) throw new LauncherException("incomplete");

        int? protocol = null;
        if (release.Info is { } info)
            protocol = ReleaseList.Protocol(await downloads.Text(info.Url, cancel).ConfigureAwait(false));
        File.WriteAllText(Path.Combine(staging, Record), JsonSerializer.Serialize(new InstalledVersion(release.Version.ToString(3), protocol, parts), Json));
        Swap(staging, release.Version);
    }

    /// <summary>
    /// The checksum of SHA256SUMS.txt; the one GitHub computed itself has to agree when the list gives it. An old
    /// release without the list has only the latter.
    /// </summary>
    internal static string Expected(ReleaseFile file, Dictionary<string, string> sums, bool old)
    {
        if (!sums.TryGetValue(file.Name, out var sha))
        {
            if (old && file.Digest is ['s', 'h', 'a', '2', '5', '6', ':', .. var hex] && hex.Length == 64 && hex.All(char.IsAsciiHexDigit))
                return hex.ToLowerInvariant();
            throw new LauncherException("checksum");
        }
        if (file.Digest is { } digest && !digest.Equals("sha256:" + sha, StringComparison.OrdinalIgnoreCase)) throw new LauncherException("checksum");
        return sha;
    }

    private (string Folder, InstalledPart Part)? Find((Version Version, InstalledVersion Record)[] installed, string sha)
    {
        foreach (var (version, record) in installed)
            foreach (var part in record.Parts)
                if (part.Sha == sha && part.Files.All(f => File.Exists(Path.Combine(FolderOf(version), f))))
                    return (FolderOf(version), part);
        return null;
    }

    private static List<string> Unpack(string archive, string name, string folder)
    {
        try
        {
            // the one program of an old version for Windows, under the name the launcher starts
            if (name.EndsWith(".exe", StringComparison.Ordinal))
            {
                File.Copy(archive, Path.Combine(folder, "GDE Groningen.exe"), overwrite: true);
                return [];
            }
            if (name.EndsWith(".zip", StringComparison.Ordinal))
            {
                using var zip = ZipFile.OpenRead(archive);
                // refuses entries that would end up outside the folder
                zip.ExtractToDirectory(folder, overwriteFiles: true);
                return [.. zip.Entries.Where(e => !e.FullName.EndsWith('/')).Select(e => e.FullName)];
            }
            using var file = File.OpenRead(archive);
            using var plain = new GZipStream(file, CompressionMode.Decompress);
            // refuses entries and links that would end up outside the folder, and keeps the run permission
            TarFile.ExtractToDirectory(plain, folder, overwriteFiles: true);
            return [];
        }
        catch (InvalidDataException e)
        {
            throw new LauncherException("incomplete", e);
        }
        catch (IOException e)
        {
            throw new LauncherException(LauncherException.Full(e) ? "space" : "disk", e);
        }
    }

    private void Swap(string staging, Version version)
    {
        var target = FolderOf(version);
        var old = Path.Combine(Versions, Old + version.ToString(3));
        Delete(old);
        try
        {
            if (Directory.Exists(target)) Directory.Move(target, old);
            try
            {
                Directory.Move(staging, target);
            }
            catch
            {
                if (Directory.Exists(old)) Directory.Move(old, target);
                throw;
            }
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            throw new LauncherException("busy", e);
        }
        Delete(old);
    }

    private long? Free()
    {
        try
        {
            return new DriveInfo(Path.GetFullPath(home)).AvailableFreeSpace;
        }
        catch (Exception e) when (e is IOException or ArgumentException or UnauthorizedAccessException)
        {
            return null;
        }
    }

    private static string Inside(string folder, string name)
    {
        var path = Path.GetFullPath(Path.Combine(folder, name));
        if (!path.StartsWith(Path.GetFullPath(folder) + Path.DirectorySeparatorChar, StringComparison.Ordinal)) throw new LauncherException("incomplete");
        return path;
    }

    /// <summary>A second name for the same file, so it takes no extra room; a copy where the disk cannot do that.</summary>
    private static void Link(string from, string to)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(to)!);
        var linked = OperatingSystem.IsWindows() ? CreateHardLink(to, from, IntPtr.Zero) : link(from, to) == 0;
        if (!linked) File.Copy(from, to, overwrite: true);
    }

    [DllImport("kernel32.dll", EntryPoint = "CreateHardLinkW", CharSet = CharSet.Unicode)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool CreateHardLink(string newName, string existing, IntPtr security);

    [DllImport("libc")]
    private static extern int link([MarshalAs(UnmanagedType.LPUTF8Str)] string existing, [MarshalAs(UnmanagedType.LPUTF8Str)] string newName);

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

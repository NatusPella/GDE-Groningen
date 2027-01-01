using System.Net;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text.RegularExpressions;
using Gde.Launcher;

namespace Gde.Game.Mobile;

/// <summary>A data zip the game needs: of the release of this version, or one an older release already has.</summary>
/// <param name="Audio">The audio of a phone, else a part of the world.</param>
/// <param name="Fresh">Nothing of the installed world or audio is part of this release: it goes before the download.</param>
public sealed record DataFile(string Name, Uri Url, long Size, string Sha, bool Audio = false, bool Fresh = true);

public enum DataStep { Download, Check, Unpack }

/// <summary>
/// Where the work is: which zip of how many, how much of all the zips has arrived and how much is unpacked. While a
/// download runs, Meanwhile is what happens beside it, with MeanwhilePart the zip it happens to.
/// </summary>
public sealed record DataProgress(DataStep Step, int Part, int Parts, long Done, long Total, long Unpacked = 0,
    DataStep? Meanwhile = null, int MeanwhilePart = 0);

/// <summary>
/// Fetches the data zips the game misses, checks them, unpacks them and throws them away (ADR 0126). Which zips those
/// are says data.json of the release of this version, else its SHA256SUMS.txt; a zip that was installed already (same
/// SHA-256) is not fetched again. Plain GET requests only, to the releases of this game. A stopped download goes on
/// where it was, also after the app was closed. The next zip comes in while the one before it is unpacked
/// (<see cref="Pipeline"/>). Engine free, so the tests run it.
/// </summary>
/// <param name="release">The folder of the release, ending in a slash; the releases folder is the one above it.</param>
/// <param name="folder">Where the zips are while they arrive; not inside <paramref name="root"/>.</param>
/// <param name="program">What came with the program, which says what data it wants; see <see cref="DataInstall.Missing"/>.</param>
/// <param name="audio">Whether the audio comes as a zip too (a phone).</param>
public sealed partial class DataDownload(Downloads downloads, Uri release, string version, string root, string folder,
    string? program = null, bool audio = true)
{
    private const long Margin = 200_000_000;
    private const int Tries = 5;

    /// <summary>The wait before trying again after the network dropped; the tests make it short.</summary>
    public TimeSpan Pause { get; init; } = TimeSpan.FromSeconds(3);

    public static Uri Release(string version) => new($"https://github.com/NatusPella/GDE-Groningen/releases/download/v{version}/");

    private string Part(DataFile file) => Path.Combine(folder, file.Name + ".part");

    private IReadOnlyList<string> Missing() => DataInstall.Missing(root, program, audio);

    /// <summary>
    /// The zips that are still needed: of the data parts when the world is missing or of another build, and of the
    /// audio zip when that is, those that are not installed.
    /// </summary>
    public async Task<IReadOnlyList<DataFile>> Plan(CancellationToken cancel = default)
    {
        var missing = Missing();
        if (missing.Count == 0) return [];
        var listed = await Listed(cancel).ConfigureAwait(false);
        var wanted = new List<ListedZip>();
        if (missing.Any(m => m.StartsWith("data/", StringComparison.Ordinal)))
        {
            var world = listed.Where(z => z.Part > 0).OrderBy(z => z.Part).ToList();
            if (world.Count == 0 || world.Where((z, i) => z.Part != i + 1).Any()) throw new LauncherException("missing");
            wanted.AddRange(world);
        }
        if (missing.Any(m => m.StartsWith("game/", StringComparison.Ordinal)))
            wanted.Add(listed.FirstOrDefault(z => z.Part == 0) ?? throw new LauncherException("missing"));
        var done = DataInstall.Installed(root);
        // all of them installed and still something missing: files were lost, fetch everything
        if (wanted.All(z => done.Contains(z.Sha)))
        {
            done = [];
            DataInstall.Forget(root);
        }
        var files = new List<DataFile>();
        foreach (var zip in wanted.Where(z => !done.Contains(z.Sha)))
        {
            var size = zip.Size > 0 ? zip.Size : await downloads.Size(zip.Url, cancel).ConfigureAwait(false);
            var fresh = !wanted.Any(w => (w.Part == 0) == (zip.Part == 0) && done.Contains(w.Sha));
            files.Add(new DataFile(zip.Name, zip.Url, size, zip.Sha, zip.Part == 0, fresh));
        }
        return files;
    }

    /// <param name="Part">The number of a data part; 0 is the audio.</param>
    private sealed record ListedZip(string Name, Uri Url, long Size, string Sha, int Part);

    private async Task<List<ListedZip>> Listed(CancellationToken cancel)
    {
        if (await Optional("data.json", cancel).ConfigureAwait(false) is { } manifest) return Manifest(manifest);
        var sums = await Optional("SHA256SUMS.txt", cancel).ConfigureAwait(false) ?? throw new LauncherException("missing");
        return [.. ReleaseList.Checksums(sums)
            .Where(s => s.Key.StartsWith($"GDE-Groningen-{version}-", StringComparison.Ordinal))
            .Select(s => Zip(s.Key, new Uri(release, s.Key), 0, s.Value)).OfType<ListedZip>()];
    }

    private async Task<string?> Optional(string name, CancellationToken cancel)
    {
        try
        {
            return await downloads.Text(new Uri(release, name), cancel).ConfigureAwait(false);
        }
        catch (LauncherException e) when (e.InnerException is HttpRequestException { StatusCode: HttpStatusCode.NotFound })
        {
            return null;
        }
    }

    // {"files":[{"name","size","sha256","url"}]}; size and url may be left out
    private List<ListedZip> Manifest(string json)
    {
        var found = new List<ListedZip>();
        // an address may point to an older release, never outside the releases of this game
        var releases = new Uri(release, "../").AbsoluteUri;
        try
        {
            using var document = JsonDocument.Parse(json);
            foreach (var file in document.RootElement.GetProperty("files").EnumerateArray())
            {
                var name = file.GetProperty("name").GetString()!;
                var url = file.TryGetProperty("url", out var u) ? new Uri(release, u.GetString()!) : new Uri(release, name);
                var size = file.TryGetProperty("size", out var s) ? s.GetInt64() : 0;
                if (Zip(name, url, size, file.GetProperty("sha256").GetString()!.ToLowerInvariant()) is not { } zip) continue;
                if (!url.AbsoluteUri.StartsWith(releases, StringComparison.Ordinal)) throw new LauncherException("address");
                found.Add(zip);
            }
        }
        catch (Exception e) when (e is JsonException or KeyNotFoundException or InvalidOperationException or FormatException)
        {
            throw new LauncherException("missing", e);
        }
        return found;
    }

    // other files of a release (the programs, the APK) are not data
    private static ListedZip? Zip(string name, Uri url, long size, string sha)
    {
        var match = ZipName().Match(name);
        if (!match.Success) return null;
        return new ListedZip(name, url, size, sha, match.Groups[1].Success ? int.Parse(match.Groups[1].Value) : 0);
    }

    [GeneratedRegex(@"^GDE-Groningen-\d{1,4}\.\d{1,4}\.\d{1,4}-(?:data-([1-9]\d?)|android-audio)\.zip$")]
    private static partial Regex ZipName();

    /// <summary>What is left to download.</summary>
    public long Remaining(IReadOnlyList<DataFile> files) => files.Sum(f => f.Size - Math.Min(f.Size, Have(f)));

    /// <summary>
    /// The free space that is needed: the unpacked files (the zips hardly compress, a quarter on top is ample), the
    /// two largest zips that can stand next to them, less what has arrived already and what older data gives back.
    /// </summary>
    public long Space(IReadOnlyList<DataFile> files) => files.Count == 0 ? 0 : Math.Max(Margin,
        files.Sum(f => f.Size) * 5 / 4 + files.Select(f => f.Size).OrderDescending().Take(2).Sum() + Margin - files.Sum(f => Math.Min(f.Size, Have(f)))
        - Old(files).Sum(Size));

    private static bool NewWorld(IReadOnlyList<DataFile> files) => files.Any(f => !f.Audio && f.Fresh);

    private static bool NewAudio(IReadOnlyList<DataFile> files) => files.Any(f => f.Audio && f.Fresh);

    // the folders that are thrown away before this download
    private IEnumerable<string> Old(IReadOnlyList<DataFile> files)
    {
        if (NewWorld(files)) yield return Path.Combine(root, "data", "wereld");
        if (NewAudio(files)) yield return Path.Combine(root, "game", "audio");
    }

    private static long Size(string old) =>
        Directory.Exists(old) ? new DirectoryInfo(old).EnumerateFiles("*", SearchOption.AllDirectories).Sum(f => f.Length) : 0;

    private long Have(DataFile file) => File.Exists(Part(file)) ? new FileInfo(Part(file)).Length : 0;

    /// <summary>Download, check, unpack, delete; the next zip is fetched meanwhile.</summary>
    /// <param name="free">The free bytes of the storage; negative when unknown.</param>
    public async Task Run(IReadOnlyList<DataFile> files, Func<long> free, Action<DataProgress>? progress = null, CancellationToken cancel = default)
    {
        Directory.CreateDirectory(folder);
        // left over from another version of the game
        foreach (var old in Directory.EnumerateFiles(folder, "*.part"))
            if (files.All(f => Part(f) != old)) File.Delete(old);
        Require(Space(files), free);
        DataInstall.Clear(root, NewWorld(files), NewAudio(files));
        var total = files.Sum(f => f.Size);
        // the download and the unpacking report from two threads
        var gate = new object();
        long arrived = 0, unpacked = 0, current = 0;
        int fetching = 0, working = 0;
        var work = DataStep.Check;
        void Now(Action change)
        {
            lock (gate)
            {
                change();
                var done = unpacked + current;
                if (fetching > 0)
                    progress?.Invoke(new(DataStep.Download, fetching, files.Count, arrived, total, done, working > 0 ? work : null, working));
                else if (working > 0) progress?.Invoke(new(work, working, files.Count, arrived, total, done));
            }
        }
        long Before(int i) => files.Take(i).Sum(f => f.Size);

        async Task Get(int i, CancellationToken token)
        {
            var (file, part, before) = (files[i], Part(files[i]), Before(i));
            Now(() => (fetching, arrived) = (i + 1, before + Math.Min(file.Size, Have(file))));
            await Fetch(file, part, n => Now(() => arrived = before + n), token).ConfigureAwait(false);
            Now(() => arrived = before + file.Size);
            lock (gate) fetching = 0;
        }

        async Task Use(int i, CancellationToken token)
        {
            var file = files[i];
            var part = Part(file);
            Now(() => (working, work) = (i + 1, DataStep.Check));
            await Check(file, part, token).ConfigureAwait(false);
            token.ThrowIfCancellationRequested();
            Now(() => work = DataStep.Unpack);
            try
            {
                await using var zip = File.OpenRead(part);
                // the download beside this one needs its room too
                Require(DataInstall.Size(zip) + (i + 1 < files.Count ? files[i + 1].Size - Math.Min(files[i + 1].Size, Have(files[i + 1])) : 0), free);
                DataInstall.Unpack(zip, root, share => Now(() => current = (long)(share * file.Size)));
            }
            catch (InvalidDataException e)
            {
                File.Delete(part);
                throw new LauncherException("checksum", e);
            }
            catch (IOException e) when (LauncherException.Full(e))
            {
                throw new LauncherException("space", e);
            }
            DataInstall.Record(root, file.Sha, file.Audio);
            File.Delete(part);
            Now(() => (unpacked, current) = (unpacked + file.Size, 0));
            lock (gate) working = 0;
        }

        await Pipeline.Run(files.Count, _ => true, Get, Use, cancel).ConfigureAwait(false);
        var incomplete = Missing().Count > 0;
        Directory.Delete(folder, recursive: true);
        if (!incomplete) return;
        // the next try fetches everything
        DataInstall.Forget(root);
        throw new LauncherException("missing");
    }

    /// <summary>A phone loses its connection now and then: try again, and count anew as long as something arrives.</summary>
    private async Task Fetch(DataFile file, string part, Action<long> progress, CancellationToken cancel)
    {
        for (var left = Tries; ;)
        {
            var had = Have(file);
            try
            {
                await downloads.Fetch(file.Url, part, file.Size, progress, cancel).ConfigureAwait(false);
                return;
            }
            catch (LauncherException e) when (e.Reason == "network")
            {
                left = Have(file) > had ? Tries : left - 1;
                if (left <= 0) throw;
                await Task.Delay(Pause, cancel).ConfigureAwait(false);
            }
        }
    }

    private static async Task Check(DataFile file, string part, CancellationToken cancel)
    {
        await using (var stream = File.OpenRead(part))
            if (Convert.ToHexStringLower(await SHA256.HashDataAsync(stream, cancel).ConfigureAwait(false)) == file.Sha) return;
        File.Delete(part);
        throw new LauncherException("checksum");
    }

    private static void Require(long bytes, Func<long> free)
    {
        if (free() is var there and >= 0 && there < bytes) throw new LauncherException("space");
    }
}

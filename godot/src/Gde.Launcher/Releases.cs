using System.Text.Json;
using System.Text.RegularExpressions;

namespace Gde.Launcher;

public enum Platform { Windows, MacOS, Linux, Android }

public sealed record ReleaseFile(string Name, Uri Url, long Size, string? Digest);

/// <summary>A release the launcher can install: the program of this platform, the data parts and the checksums.</summary>
public sealed record Release(
    Version Version, string? Date, ReleaseFile Program, IReadOnlyList<ReleaseFile> Data, ReleaseFile? Sums, ReleaseFile? Info)
{
    /// <summary>What is new, from the release notes that come with the list.</summary>
    public IReadOnlyList<string> News { get; init; } = [];
    public long Bytes => Program.Size + Data.Sum(d => d.Size);
    /// <summary>A version of the JavaScript game.</summary>
    public bool Old => ReleaseList.IsOld(Version);
}

/// <summary>Where the launcher asks and which addresses it may follow. Tests give a local server.</summary>
public sealed record Origin(Uri ReleaseList, Func<Uri, bool> Allows)
{
    private const string Repository = "NatusPella/GDE-Groningen";

    /// <summary>Only the releases of this project over HTTPS; GitHub sends the files on to *.githubusercontent.com.</summary>
    public static Origin GitHub { get; } = new(
        new Uri($"https://api.github.com/repos/{Repository}/releases?per_page=100"),
        url => url.Scheme == Uri.UriSchemeHttps && url.UserInfo.Length == 0 && url.IsDefaultPort && url.Host switch
        {
            "api.github.com" => url.AbsolutePath.StartsWith($"/repos/{Repository}/", StringComparison.Ordinal),
            "github.com" => url.AbsolutePath.StartsWith($"/{Repository}/releases/", StringComparison.Ordinal),
            var host => host.EndsWith(".githubusercontent.com", StringComparison.Ordinal),
        });
}

public static partial class ReleaseList
{
    /// <summary>The first version of the Godot game, and the first one that understands GDE_SAVES.</summary>
    public static readonly Version Oldest = new(0, 75, 0);
    /// <summary>
    /// The first version of the JavaScript game that takes a profile folder of its own (GDE_TEST_PROFILE). The ones
    /// before it run on Windows only, behind a redirected AppData (<see cref="OldProfile.Isolate"/>).
    /// </summary>
    public static readonly Version FirstWithOwnProfile = new(0, 60, 2);
    /// <summary>The releases come in pages of this many.</summary>
    public const int PageSize = 100;

    public static bool IsOld(Version version) => version < Oldest;

    // one old release was tagged without the v
    [GeneratedRegex(@"^(godot-v|v|)(\d{1,4}\.\d{1,4}\.\d{1,4})$")]
    private static partial Regex Tag();

    public static Version? Parse(string? text) =>
        text is not null && Version.TryParse(text, out var v) && v.Build >= 0 && v.Revision < 0 ? v : null;

    /// <summary>How many releases a page of the list holds; a full one has a next page.</summary>
    public static int Count(string json)
    {
        using var document = JsonDocument.Parse(json);
        return document.RootElement.GetArrayLength();
    }

    public static IReadOnlyList<Release> Read(string json, Platform platform, Origin origin) => Read([json], platform, origin);

    [GeneratedRegex(@"^GDE-Groningen-Launcher-(\d{1,4}\.\d{1,4}\.\d{1,4})-(windows-setup\.exe|linux\.tar\.gz|mac\.tar\.gz|android\.apk)$")]
    private static partial Regex LauncherFile();

    /// <summary>
    /// The launcher of the newest release of the game that carries one for this platform, with the number of the
    /// launcher itself (ADR 0129), or null.
    /// </summary>
    public static LauncherOffer? Launcher(IEnumerable<string> pages, Platform platform, Origin origin)
    {
        var end = platform switch
        {
            Platform.Windows => "windows-setup.exe", Platform.MacOS => "mac.tar.gz", Platform.Android => "android.apk", _ => "linux.tar.gz",
        };
        (Version Game, LauncherOffer Offer)? newest = null;
        foreach (var page in pages)
        {
            using var document = JsonDocument.Parse(page);
            foreach (var item in document.RootElement.EnumerateArray())
            {
                if (item.TryGetProperty("draft", out var draft) && draft.ValueKind == JsonValueKind.True) continue;
                var match = Tag().Match(Text(item, "tag_name") ?? "");
                if (!match.Success || match.Groups[1].Length == 0 || Parse(match.Groups[2].Value) is not { } game || IsOld(game)
                    || newest is { } known && game <= known.Game) continue;
                var files = Files(item, origin);
                foreach (var file in files.Values)
                    if (LauncherFile().Match(file.Name) is { Success: true } name && name.Groups[2].Value == end
                        && Parse(name.Groups[1].Value) is { } version && files.TryGetValue("SHA256SUMS.txt", out var sums))
                        newest = (game, new LauncherOffer(version, file, sums));
            }
        }
        return newest?.Offer;
    }

    /// <summary>The attachments of a release that may be followed, by name; empty without attachments.</summary>
    private static Dictionary<string, ReleaseFile> Files(JsonElement item, Origin origin)
    {
        var files = new Dictionary<string, ReleaseFile>(StringComparer.Ordinal);
        if (!item.TryGetProperty("assets", out var assets) || assets.ValueKind != JsonValueKind.Array) return files;
        foreach (var asset in assets.EnumerateArray())
            if (Text(asset, "name") is { } name && Uri.TryCreate(Text(asset, "browser_download_url"), UriKind.Absolute, out var url)
                && origin.Allows(url) && asset.TryGetProperty("size", out var size) && size.TryGetInt64(out var bytes) && bytes > 0)
                files[name] = new ReleaseFile(name, url, bytes, Text(asset, "digest"));
        return files;
    }

    /// <summary>
    /// Newest first. Left out: drafts, trial tags, releases without the program of this platform or a checksum, Godot
    /// releases without SHA256SUMS.txt or a data part, on Linux JavaScript releases before
    /// <see cref="FirstWithOwnProfile"/> (their saves cannot be kept apart there) and on macOS (a disk image is not
    /// installed by the launcher) all of the JavaScript game. Android (ADR 0131): the APK is the whole release, the
    /// game fetches its data itself; before <see cref="Oldest"/> that is the debug APK.
    /// </summary>
    public static IReadOnlyList<Release> Read(IEnumerable<string> pages, Platform platform, Origin origin)
    {
        var found = new SortedDictionary<Version, Release>(Comparer<Version>.Create((a, b) => b.CompareTo(a)));
        foreach (var page in pages) Read(page, platform, origin, found);
        return [.. found.Values];
    }

    private static void Read(string json, Platform platform, Origin origin, SortedDictionary<Version, Release> found)
    {
        using var document = JsonDocument.Parse(json);
        foreach (var item in document.RootElement.EnumerateArray())
        {
            if (item.TryGetProperty("draft", out var draft) && draft.ValueKind == JsonValueKind.True) continue;
            var match = Tag().Match(Text(item, "tag_name") ?? "");
            if (!match.Success || Parse(match.Groups[2].Value) is not { } version) continue;
            var (prefix, old) = (match.Groups[1].Value, IsOld(version));
            var phone = platform == Platform.Android;
            if (old ? platform == Platform.MacOS || prefix == "godot-v" : prefix.Length == 0) continue;
            if (old && platform == Platform.Linux && version < FirstWithOwnProfile) continue;
            var files = Files(item, origin);

            var stem = $"GDE-Groningen-{match.Groups[2].Value}";
            var suffix = platform switch
            {
                Platform.Windows => "-windows.zip", Platform.MacOS => "-mac.tar.gz", Platform.Linux => "-linux.tar.gz",
                _ => old ? "-android-debug.apk" : "-android.apk",
            };
            var data = new List<ReleaseFile>();
            while (!old && !phone && files.TryGetValue($"{stem}-data-{data.Count + 1}.zip", out var part)) data.Add(part);
            var program = files.GetValueOrDefault(stem + suffix);
            // before 0.70 the JavaScript game for Windows was one program that unpacks itself
            if (program is null && old && platform == Platform.Windows) program = files.GetValueOrDefault(stem + "-windows-portable.exe");
            var sums = files.GetValueOrDefault("SHA256SUMS.txt");
            // an old release without the list has the checksum that GitHub computed for the file itself
            if (program is null || !old && (!phone && data.Count == 0 || sums is null)
                || sums is null && program.Digest?.StartsWith("sha256:", StringComparison.Ordinal) != true) continue;
            // the tag of the Godot game wins over a plain one with the same number
            if (found.ContainsKey(version) && prefix != "godot-v") continue;
            var date = Text(item, "published_at") is { Length: >= 10 } at ? at[..10] : null;
            found[version] = new Release(version, date, program, data, sums, old || phone ? null : files.GetValueOrDefault("launcher.json"))
                { News = News(Text(item, "body") ?? "") };
        }
    }

    [GeneratedRegex(@"\[([^\]]*)\]\([^)]*\)")]
    private static partial Regex Link();

    /// <summary>
    /// The points of "## Wijzigingen" in release notes (scripts/release/release_notes.mjs) as plain text, else the
    /// points above "## Installeren". At most twelve, each at most 240 characters.
    /// </summary>
    public static IReadOnlyList<string> News(string notes)
    {
        var lines = notes.Replace("\r\n", "\n").Split('\n');
        var from = Array.FindIndex(lines, l => l.StartsWith("## Wijzigingen", StringComparison.Ordinal));
        var part = from >= 0 ? lines.Skip(from + 1) : lines.TakeWhile(l => !l.StartsWith("## Installeren", StringComparison.Ordinal));
        return [.. part.Where(l => l.StartsWith("- ", StringComparison.Ordinal) || l.StartsWith("* ", StringComparison.Ordinal))
            .Select(l => Link().Replace(l[2..], "$1").Replace("**", "").Replace("`", "").Trim())
            .Where(l => l.Length > 0).Take(12)
            .Select(Shorten)];
    }

    /// <summary>On a word where there is one; a long address or a run of characters without spaces is cut anywhere.</summary>
    private static string Shorten(string line)
    {
        if (line.Length <= 240) return line;
        var space = line.LastIndexOf(' ', 237);
        var end = space > 0 ? space : 237;
        // not in the middle of a character of two halves
        if (char.IsHighSurrogate(line[end - 1])) end--;
        return line[..end] + "...";
    }

    private static string? Text(JsonElement of, string name) =>
        of.ValueKind == JsonValueKind.Object && of.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.String ? value.GetString() : null;

    /// <summary>"hex  name" per line, as sha256sum writes it.</summary>
    public static Dictionary<string, string> Checksums(string text)
    {
        var sums = new Dictionary<string, string>(StringComparer.Ordinal);
        foreach (var line in text.Split('\n'))
        {
            var parts = line.Trim().Split(' ', 2, StringSplitOptions.RemoveEmptyEntries);
            if (parts.Length == 2 && parts[0].Length == 64 && parts[0].All(char.IsAsciiHexDigit))
                sums[parts[1].TrimStart(' ', '*')] = parts[0].ToLowerInvariant();
        }
        return sums;
    }

    /// <summary>The protocol of playing together from launcher.json, or null.</summary>
    public static int? Protocol(string json)
    {
        try
        {
            using var document = JsonDocument.Parse(json);
            return document.RootElement.ValueKind == JsonValueKind.Object && document.RootElement.TryGetProperty("protocol", out var p)
                && p.ValueKind == JsonValueKind.Number && p.TryGetInt32(out var n) ? n : null;
        }
        catch (JsonException)
        {
            return null;
        }
    }
}

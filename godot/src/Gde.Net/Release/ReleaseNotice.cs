using System.Text.Json;
using Gde.Core;

namespace Gde.Net;

/// <summary>A newer version and the page or file the player may open for it.</summary>
public sealed record ReleaseUpdate(string Version, string? Date, string Link);

/// <summary>What this machine wants: both on by default, each with its own switch (ADR 0058 and 0059).</summary>
public sealed record ReleaseChoices(bool CheckForUpdate = true, bool CountStart = true, string SeenVersion = "")
{
    public void Save(string path)
    {
        // whole or not at all: half a file would read as the defaults, with the refused requests on again
        try { AtomicFile.Write(path, System.Text.Encoding.UTF8.GetBytes(JsonSerializer.Serialize(this))); }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException) { }
    }
}

/// <summary>Where the two requests of the downloaded game go. Tests give their own; only an exported build gets the real one.</summary>
public interface IReleaseSource
{
    /// <summary>The manifest text, or null when it could not be read. Never throws.</summary>
    Task<string?> Manifest();

    /// <summary>One GET of the counting pixel. Never throws.</summary>
    Task Count(string url);
}

/// <summary>
/// The update notice (AGENTS.md 4e, ADR 0058) and the anonymous start count (4c, ADR 0059), the same rules as
/// game/js/updatecheck.js and appcount.js. Pure: nothing here goes on the wire by itself.
/// </summary>
public static class ReleaseNotice
{
    public const string ManifestUrl = "https://raw.githubusercontent.com/NatusPella/GDE-Groningen/main/update/latest.json";
    public const string LinkPrefix = "https://github.com/NatusPella/GDE-Groningen/releases/";
    public const int MaxBytes = 16 * 1024;

    /// <summary>Only an exported program with a real version number asks anything: no editor, test or development run.</summary>
    public static bool Active(bool exported, bool testRun, string version) => exported && !testRun && Parse(version) is not null;

    /// <summary>The counting pixel of a channel ("windows", "macos", "linux", "android"): a fixed path and title, nothing else.</summary>
    public static string? CountUrl(string channel) => channel switch
    {
        "windows" or "macos" or "linux" => Pixel("/desktop/" + channel),
        "android" => Pixel("/android"),
        _ => null,
    };

    private static string Pixel(string path) => $"https://natuspella.goatcounter.com/count?p={path}&t=GDE%20Groningen";

    /// <summary>
    /// The fixed user agent of the pixel, one per platform. The counter drops anything short or without a space as a
    /// robot, so a bare "Mozilla/5.0" was never counted. No version and nothing about the machine.
    /// </summary>
    public static string CountAgent(string url)
    {
        var system = url.Contains("p=/android&", StringComparison.Ordinal) ? "Linux; Android 10"
            : url.Contains("p=/desktop/macos&", StringComparison.Ordinal) ? "Macintosh; Intel Mac OS X 10_15_7"
            : url.Contains("p=/desktop/linux&", StringComparison.Ordinal) ? "X11; Linux x86_64"
            : "Windows NT 10.0; Win64; x64";
        return $"Mozilla/5.0 ({system}) GDE-Groningen";
    }

    public static (int, int, int)? Parse(string? version)
    {
        var text = version?.Trim() ?? "";
        if (text.StartsWith('v')) text = text[1..];
        var end = text.IndexOfAny(['-', '+']);
        if (end >= 0) text = text[..end];
        var parts = text.Split('.');
        if (parts.Length != 3) return null;
        Span<int> numbers = stackalloc int[3];
        for (var i = 0; i < 3; i++)
            if (parts[i].Length is 0 or > 4 || !parts[i].All(char.IsAsciiDigit) || !int.TryParse(parts[i], out numbers[i])) return null;
        return (numbers[0], numbers[1], numbers[2]);
    }

    private static bool Safe(string? link) => link is { Length: < 400 } && link.StartsWith(LinkPrefix, StringComparison.Ordinal)
        && !link.Any(c => char.IsWhiteSpace(c) || c is '"' or '\'' or '<' or '>' or '\\');

    /// <summary>The newer version in a manifest for this platform ("windows", "mac", "linux"), or null.</summary>
    public static ReleaseUpdate? Read(string? manifest, string current, string platform)
    {
        if (manifest is null || manifest.Length > MaxBytes || Parse(current) is not { } have) return null;
        try
        {
            using var document = JsonDocument.Parse(manifest);
            var root = document.RootElement;
            if (root.ValueKind != JsonValueKind.Object || !root.TryGetProperty("schema", out var schema) || !schema.TryGetInt32(out var n) || n != 1) return null;
            if (Text(root, "versie") is not { } version || Parse(version) is not { } found || found.CompareTo(have) <= 0) return null;
            var page = Text(root, "pagina");
            if (!Safe(page)) return null;
            var file = root.TryGetProperty("downloads", out var downloads) && downloads.ValueKind == JsonValueKind.Object ? Text(downloads, platform) : null;
            // downloads.android stays the release page for the JavaScript app (another signing key); this app takes the APK
            if (platform == "android" && Safe(Text(root, "apk"))) file = Text(root, "apk");
            var date = Text(root, "datum") is { } d && DateOnly.TryParseExact(d, "yyyy-MM-dd", out _) ? d : null;
            return new ReleaseUpdate($"{found.Item1}.{found.Item2}.{found.Item3}", date, Safe(file) ? file! : page!);
        }
        catch (Exception e) when (e is JsonException or InvalidOperationException or FormatException)
        {
            return null;
        }
    }

    private static string? Text(JsonElement of, string name) =>
        of.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.String ? value.GetString() : null;
}

/// <summary>The real requests: GET without cookies, referrer or anything about the player, 8 seconds, no redirect.</summary>
public sealed class HttpReleaseSource : IReleaseSource
{
    private static HttpClient Client()
    {
        var client = new HttpClient(new HttpClientHandler { UseCookies = false, AllowAutoRedirect = false }) { Timeout = TimeSpan.FromSeconds(8) };
        // a fixed name for everybody; the pixel sets its own, see CountAgent
        client.DefaultRequestHeaders.UserAgent.ParseAdd("Mozilla/5.0");
        client.MaxResponseContentBufferSize = ReleaseNotice.MaxBytes;
        return client;
    }

    public async Task<string?> Manifest()
    {
        try
        {
            using var client = Client();
            return await client.GetStringAsync(ReleaseNotice.ManifestUrl).ConfigureAwait(false);
        }
        catch (Exception e) when (e is HttpRequestException or TaskCanceledException or IOException)
        {
            return null;
        }
    }

    public async Task Count(string url)
    {
        try
        {
            using var client = Client();
            client.DefaultRequestHeaders.UserAgent.Clear();
            client.DefaultRequestHeaders.UserAgent.ParseAdd(ReleaseNotice.CountAgent(url));
            using var answer = await client.GetAsync(url).ConfigureAwait(false);
        }
        catch (Exception e) when (e is HttpRequestException or TaskCanceledException or IOException)
        {
        }
    }
}

/// <summary>One start of the game: at most one count and one question, whatever is switched on and off later.</summary>
public sealed class ReleaseSession(IReleaseSource? source, string version, string platform)
{
    private bool _asked, _counted;
    private Task<string?>? _manifest;
    private ReleaseUpdate? _update;

    /// <summary>Without a source (development, tests) nothing ever happens.</summary>
    public bool Active => source is not null && ReleaseNotice.Parse(version) is not null;

    public void Count(ReleaseChoices choices)
    {
        if (!Active || _counted || !choices.CountStart) return;
        if (ReleaseNotice.CountUrl(platform == "mac" ? "macos" : platform) is not { } url) return;
        _counted = true;
        _ = source!.Count(url);
    }

    /// <summary>The newer version once the answer is in; null while switched off or when there is none.</summary>
    public ReleaseUpdate? Update(ReleaseChoices choices)
    {
        if (!Active || !choices.CheckForUpdate) return null;
        if (!_asked) (_asked, _manifest) = (true, source!.Manifest());
        if (_manifest is { IsCompleted: true })
        {
            _update = _manifest.IsCompletedSuccessfully ? ReleaseNotice.Read(_manifest.Result, version, platform) : null;
            _manifest = null;
        }
        return _update;
    }
}

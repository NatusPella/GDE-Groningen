using System.Text.Json;

namespace Gde.Net;

/// <summary>
/// The version of the release this program belongs to: the VERSION file of a package, else (in the repository)
/// desktop/package.json, which both games are released from. Players only meet when it is the same.
/// </summary>
public static class ReleaseVersion
{
    public const string Unknown = "dev";

    /// <param name="root">The folder that holds data-src/: the package, or godot/ in the repository.</param>
    public static string Read(string root)
    {
        try
        {
            var packaged = Path.Combine(root, "VERSION");
            if (File.Exists(packaged)) return Known(File.ReadAllText(packaged));
            var manifest = Path.Combine(root, "..", "desktop", "package.json");
            if (!File.Exists(manifest)) return Unknown;
            using var json = JsonDocument.Parse(File.ReadAllText(manifest));
            return Known(json.RootElement.TryGetProperty("version", out var v) ? v.GetString() : null);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or JsonException or InvalidOperationException)
        {
            return Unknown;
        }
    }

    private static string Known(string? text) => ReleaseNotice.Parse(text) is null ? Unknown : text!.Trim();
}

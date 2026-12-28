using System.Globalization;
using System.Text.Json;

namespace Gde.Launcher;

/// <summary>The Dutch texts of the launcher, from text/launcher.nl.json.</summary>
public static class LauncherTexts
{
    private static readonly Dictionary<string, string> All = Load();

    private static Dictionary<string, string> Load()
    {
        using var stream = typeof(LauncherTexts).Assembly.GetManifestResourceStream("launcher.nl.json")!;
        return JsonSerializer.Deserialize<Dictionary<string, string>>(stream)!;
    }

    public static string Get(string key, params object[] values) =>
        All.TryGetValue(key, out var text) ? string.Format(CultureInfo.InvariantCulture, text, values) : key;
}

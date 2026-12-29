using System.Text.Json;
using System.Text.RegularExpressions;
using Gde.Core;

namespace Gde.Ui;

/// <summary>
/// The text of the credits page: maker, data and software sources (NOTICE.md, docs/*LICENTIES*.md) and the recordings,
/// read from game/audio/sfx/manifest.json so a new CC BY sound is credited without anybody copying it. Pure.
/// </summary>
public static partial class Credits
{
    private static readonly string[][] Sections =
    [
        ["credits.head.maker", "credits.maker", "credits.disclaimer"],
        // the same people and order as CONTRIBUTORS in game/js/credits.js; handles only
        ["credits.head.thanks", "credits.thanks.intro", "credits.thanks.testers", "credits.thanks.access", "credits.thanks.players"],
        ["credits.head.map", "credits.map.osm", "credits.map.bag3d", "credits.map.photo", "credits.map.bag", "credits.map.ahn", "credits.map.ground",
            "credits.map.borders", "credits.map.traffic", "credits.map.mapillary"],
        ["credits.head.music", "credits.music", "credits.martini"],
        ["credits.head.models", "credits.models.quaternius", "credits.models.animations"],
        ["credits.head.software", "credits.software.godot", "credits.software.dotnet", "credits.software.font",
            "credits.software.font_barlow", "credits.software.font_overpass", "credits.software.font_logo", "credits.software.glyphs",
            "credits.software.icons", "credits.software.shaders"],
        ["credits.head.licences", "credits.licences"],
    ];

    /// <summary>The whole page as plain text. Without the manifest it says that the list of sounds is missing.</summary>
    public static string Build(Func<TextKey, string> texts, string? manifestJson)
    {
        var lines = new List<string>();
        string T(string key) => texts(new TextKey(key));
        foreach (var section in Sections)
        {
            lines.Add(T(section[0]).ToUpperInvariant());
            lines.AddRange(section.Skip(1).Select(T));
            lines.Add("");
            if (section[0] == "credits.head.music") Sounds(lines, T, manifestJson);
        }
        return string.Join('\n', lines).TrimEnd();
    }

    /// <summary>The first two parts of the page: who made it and who is thanked.</summary>
    public static string Makers(Func<TextKey, string> texts) => string.Join("\n\n", Sections.Take(2).Select(section =>
        string.Join('\n', section.Skip(1).Select(key => texts(new TextKey(key))).Prepend(texts(new TextKey(section[0])).ToUpperInvariant()))));

    public sealed record Recording(long Id, string Use, string Title, string Author, string Url, string LicenceUrl)
    {
        /// <summary>CC BY asks for the name; CC0 does not.</summary>
        public bool Attribution => LicenceUrl.Contains("/licenses/by/", StringComparison.Ordinal);
        public string Licence => !Attribution ? "CC0 1.0" : LicenceUrl.Contains("/by/3.0", StringComparison.Ordinal) ? "CC BY 3.0" : "CC BY 4.0";
    }

    /// <summary>One entry per source recording, by author (scripts/audio/licenties_bouw.mjs).</summary>
    public static IReadOnlyList<Recording> Recordings(string manifestJson)
    {
        using var document = JsonDocument.Parse(manifestJson);
        var found = new Dictionary<long, Recording>();
        foreach (var sound in document.RootElement.GetProperty("geluiden").EnumerateObject())
        {
            var origin = sound.Value.GetProperty("herkomst");
            var id = origin.GetProperty("freesound_id").GetInt64();
            string Read(JsonElement from, string name) => from.GetProperty(name).GetString() ?? "";
            found.TryAdd(id, new Recording(id, Read(sound.Value, "gebruik"), Read(origin, "titel"), Read(origin, "auteur"),
                Read(origin, "url"), Read(origin, "licentie_url")));
        }
        return [.. found.Values.OrderBy(r => r.Author, StringComparer.OrdinalIgnoreCase).ThenBy(r => r.Id)];
    }

    private static void Sounds(List<string> lines, Func<string, string> texts, string? manifestJson)
    {
        lines.Add(texts("credits.head.sounds").ToUpperInvariant());
        if (manifestJson is null)
        {
            lines.Add(texts("credits.sounds.missing"));
            lines.Add("");
            return;
        }
        lines.Add(texts("credits.sounds.intro"));
        var recordings = Recordings(manifestJson);
        foreach (var r in recordings.Where(r => r.Attribution))
        {
            // a title with a brand in it is left out (constitution 2); the number still finds the source
            var title = Brand().IsMatch(r.Title) ? $"Freesound {r.Id}" : $"\"{r.Title}\"";
            lines.Add($"{r.Use}: {title}, {r.Author}, {r.Licence} ({r.LicenceUrl}), {r.Url}");
        }
        lines.Add("");
        lines.Add(texts("credits.sounds.free"));
        lines.Add(string.Join(", ", recordings.Where(r => !r.Attribution).Select(r => r.Author).Distinct(StringComparer.Ordinal)));
        lines.Add("");
    }

    [GeneratedRegex("hyundai|kona|nissan|volvo|chrysler|maxima|rover|aston|martin|zoom|h4n|tascam|sennheiser", RegexOptions.IgnoreCase)]
    private static partial Regex Brand();
}

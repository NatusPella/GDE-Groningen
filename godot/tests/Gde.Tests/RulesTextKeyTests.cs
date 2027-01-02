using System.Text.Json;
using System.Text.RegularExpressions;

namespace Gde.Tests;

/// <summary>Every text key used by data or code exists exactly once in text/*.nl.json.</summary>
public static class RulesTextKeyTests
{
    private static readonly HashSet<string> Keys = RulesSource.Texts().Select(t => t.Key).ToHashSet();

    private static readonly HashSet<string> Prefixes = Keys.Select(k => k.Split('.')[0]).ToHashSet();

    private static readonly Regex KeyShape = new(@"^[a-z]+(\.([\w-]+|\{[^{}]*\}))*\.([\w-]+|\{[^{}]*\})?$");

    private static readonly Regex FileName = new(@"\.(json|gdt|tscn|gdshader|mp3|ogg|wav|ttf|png|md|cs|bin|tmp|bak|sav)$");

    /// <summary>Save section keys and wire type names have the same shape as text keys but are not text.</summary>
    private static readonly Regex NotText = new(@"(?:\bKey\s*=>|\bregistry\.(?:Command|Event)<\w+>\(|\b\w+Section\s*=)\s*$");

    private static bool LooksLikeKey(string text) => KeyShape.IsMatch(text) && !FileName.IsMatch(text) && Prefixes.Contains(text.Split('.')[0]);

    /// <summary>A literal with holes or a trailing dot names a family of keys; at least one must exist.</summary>
    private static bool Exists(string key)
    {
        if (!key.Contains('{') && !key.EndsWith('.')) return Keys.Contains(key);
        var pattern = "^" + string.Join(@"[\w-]+", Regex.Split(key, @"\{[^{}]*\}").Select(Regex.Escape)) + (key.EndsWith('.') ? "" : "$");
        return Keys.Any(k => Regex.IsMatch(k, pattern));
    }

    [Test]
    public static void KeysAreUnique() => RulesSource.NoFindings(
        RulesSource.Texts().GroupBy(t => t.Key).Where(g => g.Count() > 1).Select(g => $"{g.Key}: {string.Join(", ", g.Select(t => t.File))}"),
        "dubbele tekstsleutel");

    [Test]
    public static void TextsAreNotEmpty() => RulesSource.NoFindings(
        RulesSource.Texts().Where(t => string.IsNullOrWhiteSpace(t.Value)).Select(t => $"{t.File} {t.Key}"), "lege tekst");

    [Test]
    public static void DataKeysExist() => RulesSource.NoFindings(
        RulesSource.Data().Where(d => LooksLikeKey(d.Text) && !Exists(d.Text)).Select(d => $"{d.File}: {d.Text}"), "ontbrekende tekstsleutel in data");

    [Test]
    public static void CodeKeysExist()
    {
        var missing = new List<string>();
        // the launcher has a text table of its own (LauncherTexts.cs)
        foreach (var file in RulesSource.Files("src", "*.cs").Where(f => !f.Contains("Gde.Launcher")))
        {
            var (code, literals) = RulesSource.Lex(File.ReadAllText(file));
            foreach (var (line, index, text) in literals)
            {
                var explicitKey = Regex.IsMatch(code[..index], @"TextKey\(\s*$");
                if ((explicitKey && text.Length > 0 || LooksLikeKey(text) && !NotText.IsMatch(code[..index])) && !Exists(text) && !Exists(text + ".0")) missing.Add($"{RulesSource.Relative(file)}:{line}: {text}");
            }
        }
        RulesSource.NoFindings(missing, "ontbrekende tekstsleutel in code");
    }

    /// <summary>The radio builds these keys from ids in radio.json.</summary>
    [Test]
    public static void RadioKeysExist()
    {
        using var radio = JsonDocument.Parse(File.ReadAllText(Path.Combine(RulesSource.Godot, "data-src", "audio", "radio.json")));
        IEnumerable<string> Ids(string list) => radio.RootElement.GetProperty(list).EnumerateArray().Select(e => e.GetProperty("id").GetString()!);
        var wanted = Ids("news").Select(id => "audio.news." + id)
            .Concat(Ids("spots").Select(id => "audio.spot." + id))
            .Concat(Ids("channels").Select(id => $"audio.channel.{id}.name"));
        RulesSource.NoFindings(wanted.Where(k => !Keys.Contains(k)), "ontbrekende radiotekst");
    }
}

using System.Text.RegularExpressions;

namespace Gde.Tests;

/// <summary>Constitution 1-3 on text/*.nl.json and data-src. The word lists come from scripts/text_audit.mjs.</summary>
public static class RulesContentTests
{
    /// <summary>Deliberate hits: exact word found, with the reason it is allowed.</summary>
    private static readonly Dictionary<string, string> Allowed = new()
    {
        ["Gerrit Krolbrug"] = "naam van een bestaande brug; echte plaatsen mogen",
        ["Harm Occasions"] = "verzonnen autodealer Ome Harm Occasions (MERKENREGISTER)",
        ["Henk Pol"] = "verzonnen personage van Garage Knalpot",
        ["Sjoerd van de Kiezelcommissie"] = "verzonnen personage en commissie",
        ["Johannes de Doper"] = "naam van een bestaande kerk; echte gebouwen mogen",
        ["Albert Teuben"] = "verzonnen voorzitter van de verzonnen club De Hoekers",
        ["Trijntje Mulder"] = "verzonnen verhaalpersonage",
        ["Femke van der Meer"] = "verzonnen keepster in de regie van het verhaal",
        ["Madonna"] = "titel van een beeld, niet de zangeres",
    };

    // the launcher has to name the player's own system to explain its warning
    private static readonly HashSet<string> PlatformNotes =
    [
        "text/launcher.nl.json launcher.unsigned.windows Windows",
        "text/launcher.nl.json launcher.unsigned.mac macOS",
        "text/launcher.nl.json launcher.unsigned.linux Linux",
    ];

    // real street and place names from OpenStreetMap (real places are allowed): "Dirk de Ruiterstraat" is no brand
    private const string Facilities = "data-src/places/facilities.json";

    private static readonly HashSet<string> MapNames = ReadMapNames();

    private static HashSet<string> ReadMapNames()
    {
        using var json = System.Text.Json.JsonDocument.Parse(File.ReadAllText(Path.Combine(RulesSource.Repo, "godot", "data-src", "places", "facilities.json")));
        return new[] { "streets", "places" }.SelectMany(k => json.RootElement.GetProperty(k).EnumerateArray().Select(v => v.GetString()!)).ToHashSet();
    }

    private static readonly string Audit = File.ReadAllText(Path.Combine(RulesSource.Repo, "scripts", "text_audit.mjs"));

    private static readonly List<Regex> Brands = Regex.Matches(Audit, @"\bB\('[^']*',\s*\[(?<words>.*?)\](?:,\s*\{\s*cs:\s*(?<cs>true|false)\s*\})?\)")
        .SelectMany(m => Words(m.Groups["words"].Value).Select(w => Whole(w, m.Groups["cs"].Value == "true"))).ToList();

    private static readonly List<Regex> People = Regex.Matches(Audit, @"(?:const PEOPLE = \[|PEOPLE\.push\()(?<words>.*?)\]?\)?;")
        .SelectMany(m => Words(m.Groups["words"].Value).Select(w => Whole(w, true))).ToList();

    private static readonly Regex FirstAndSurname = new(
        @"\b(?:" + Regex.Match(Audit, @"const FIRST = '([^']*)'").Groups[1].Value.Replace(' ', '|') + @") (?:(?:van|de|der|den) )*\p{Lu}\p{Ll}{2,}");

    private static readonly List<Regex> Winter = Regex.Matches(
            Regex.Match(Audit, @"const WINTER = \[(.*?)\n\];", RegexOptions.Singleline).Groups[1].Value, @"/((?:\\.|[^/\\\n])+)/i")
        .Select(m => new Regex(m.Groups[1].Value, RegexOptions.IgnoreCase)).ToList();

    private static readonly Regex DeGrunn = new(@"\bde Grunn\b", RegexOptions.IgnoreCase);

    private static IEnumerable<string> Words(string list) =>
        Regex.Matches(list, """'((?:\\.|[^'\\])*)'|"((?:\\.|[^"\\])*)" """.Trim())
            .Select(m => (m.Groups[1].Success ? m.Groups[1].Value : m.Groups[2].Value).Replace("\\'", "'"));

    private static Regex Whole(string word, bool caseSensitive) =>
        new($@"(?<![\p{{L}}\p{{N}}]){Regex.Escape(word)}(?![\p{{L}}\p{{N}}])", caseSensitive ? RegexOptions.None : RegexOptions.IgnoreCase);

    /// <summary>Everything a player can read or hear, plus the data it is built from. Underscores count as spaces.</summary>
    private static IEnumerable<(string Where, string Text)> Content() =>
        RulesSource.Texts().Select(t => ($"{t.File} {t.Key}", t.Value))
            .Concat(RulesSource.Data().Select(d => (d.File, d.Text)))
            .Select(c => (c.Item1, c.Item2.Replace('_', ' ')));

    private static IEnumerable<string> Hits(List<Regex> rules) =>
        from c in Content()
        from rule in rules
        from Match m in rule.Matches(c.Text)
        where !Allowed.ContainsKey(m.Value) && !PlatformNotes.Contains($"{c.Where} {m.Value}") && !(c.Where == Facilities && MapNames.Contains(c.Text))
        select $"{c.Where}: '{m.Value}' in \"{c.Text}\"";

    [Test]
    public static void WordListsAreRead()
    {
        Check.That(Brands.Count > 300, $"brand list: {Brands.Count}");
        Check.That(People.Count > 100, $"people list: {People.Count}");
        Check.That(Winter.Count > 30, $"winter list: {Winter.Count}");
        Check.That(Brands.Any(r => r.IsMatch("een Volkswagen")) && People.Any(r => r.IsMatch("Mark Rutte")) && Winter.Any(r => r.IsMatch("sneeuwpop")),
            "word lists do not match their own examples");
    }

    [Test] public static void NoRealBrands() => RulesSource.NoFindings(Hits(Brands), "echt merk (constitution 2)");

    [Test] public static void NoRealPeople() => RulesSource.NoFindings(Hits(People), "echte persoon (constitution 2)");

    [Test] public static void NoNewFullPersonNames() => RulesSource.NoFindings(Hits([FirstAndSurname]), "voor- en achternaam: verzonnen? zet hem in Allowed");

    [Test] public static void NoWinter() => RulesSource.NoFindings(Hits(Winter), "winterwoord (constitution 3)");

    [Test] public static void NeverDeGrunn() => RulesSource.NoFindings(Hits([DeGrunn]), "'de Grunn' (constitution 1)");
}

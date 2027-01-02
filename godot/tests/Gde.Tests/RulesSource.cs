using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace Gde.Tests;

/// <summary>Shared input for the constitution gates: repository paths, JSON strings and a small C# lexer.</summary>
internal static class RulesSource
{
    public static readonly string Godot = FindGodot();
    public static readonly string Repo = Path.GetDirectoryName(Godot)!;

    private static string FindGodot()
    {
        for (var dir = new DirectoryInfo(AppContext.BaseDirectory); dir is not null; dir = dir.Parent)
            if (File.Exists(Path.Combine(dir.FullName, "Gde.slnx"))) return dir.FullName;
        throw new InvalidOperationException("Gde.slnx not found above " + AppContext.BaseDirectory);
    }

    public static string Relative(string path) => Path.GetRelativePath(Godot, path).Replace('\\', '/');

    /// <summary>Files below a directory of the port, without build output and editor caches.</summary>
    public static IEnumerable<string> Files(string directory, string pattern) =>
        Directory.EnumerateFiles(Path.Combine(Godot, directory), pattern, SearchOption.AllDirectories)
            .Where(f => !Relative(f).Split('/').Any(part => part is "bin" or "obj" or ".godot"))
            .Order(StringComparer.Ordinal);

    /// <summary>Every entry of every text table, duplicates included.</summary>
    public static List<(string File, string Key, string Value)> Texts()
    {
        var all = new List<(string, string, string)>();
        foreach (var file in Files("text", "*.nl.json"))
        {
            using var json = JsonDocument.Parse(File.ReadAllText(file));
            foreach (var entry in json.RootElement.EnumerateObject()) all.Add((Relative(file), entry.Name, entry.Value.GetString()!));
        }
        return all;
    }

    /// <summary>All property names and string values of the data files.</summary>
    public static List<(string File, string Text)> Data()
    {
        var all = new List<(string, string)>();
        // data-src/shared and facilities.json are measured map data (real places, OpenStreetMap), never part of this check;
        // voice_trim.json is file names of recordings and two numbers, nothing anybody reads or hears
        foreach (var file in Files("data-src", "*.json").Where(f => !f.Replace('\\', '/').Contains("/data-src/shared/") && !f.EndsWith("facilities.json", StringComparison.Ordinal) && !f.EndsWith("voice_trim.json", StringComparison.Ordinal)))
        {
            using var json = JsonDocument.Parse(File.ReadAllText(file));
            Walk(json.RootElement, Relative(file));
        }
        return all;

        void Walk(JsonElement element, string file)
        {
            switch (element.ValueKind)
            {
                case JsonValueKind.Object:
                    foreach (var p in element.EnumerateObject()) { all.Add((file, p.Name)); Walk(p.Value, file); }
                    break;
                case JsonValueKind.Array:
                    foreach (var item in element.EnumerateArray()) Walk(item, file);
                    break;
                case JsonValueKind.String:
                    all.Add((file, element.GetString()!));
                    break;
            }
        }
    }

    private static readonly Regex Token = new(
        """
        (?<comment>//[^\n]*|/\*.*?\*/)
        |(?<raw>\$*"{3,}.*?"{3,})
        |(?<verbatim>(?:\$@|@\$|@)"(?:""|[^"])*")
        |(?<interpolated>\$"(?>\\.|\{\{|\}\}|\{(?>[^{}"\n]|"(?>\\.|[^"\\\n])*")*\}|[^"\\{}\n])*")
        |(?<plain>"(?>\\.|[^"\\\n])*")
        |(?<char>'(?:\\.|[^'\\\n])+')
        """, RegexOptions.Singleline | RegexOptions.IgnorePatternWhitespace);

    /// <summary>Splits C# source into its string literals and the remaining code (comments and literals blanked).</summary>
    public static (string Code, List<(int Line, int Index, string Text)> Literals) Lex(string source)
    {
        var literals = new List<(int, int, string)>();
        var code = new StringBuilder(source);
        foreach (Match m in Token.Matches(source))
        {
            if (!m.Groups["comment"].Success && !m.Groups["char"].Success)
                literals.Add((source.AsSpan(0, m.Index).Count('\n') + 1, m.Index, m.Value.TrimStart('$', '@').Trim('"')));
            for (var i = m.Index; i < m.Index + m.Length; i++) if (code[i] != '\n') code[i] = ' ';
        }
        return (code.ToString(), literals);
    }

    public static void NoFindings(IEnumerable<string> findings, string rule)
    {
        var list = findings.Distinct().ToList();
        Check.That(list.Count == 0, $"{rule}: {list.Count} finding(s)\n  " + string.Join("\n  ", list));
    }
}

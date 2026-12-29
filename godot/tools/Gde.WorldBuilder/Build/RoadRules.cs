using System.Text.RegularExpressions;

namespace Gde.WorldBuilder;

/// <summary>The tag parsers of game/js/roadrules.js the world build needs.</summary>
internal static partial class RoadRules
{
    public const int CycLaneR = 1, CycLaneL = 2, CycTrackR = 4, CycTrackL = 8, CycShared = 16;
    public const int SwRight = 1, SwLeft = 2, SwNone = 4;

    private static readonly Dictionary<string, double> Named = new(StringComparer.Ordinal)
    {
        ["nl:urban"] = 50, ["nl:rural"] = 80, ["nl:motorway"] = 130, ["nl:trunk"] = 100, ["nl:expressway"] = 100, ["nl:zone30"] = 30,
        ["nl:zone60"] = 60, ["nl:living_street"] = 15, ["nl:bicycle_road"] = 30, ["nl:zone15"] = 15, ["walk"] = 15, ["nl:walk"] = 15,
    };

    // \z, [0-9] and no \s: .NET's $, \d and \s are wider than JavaScript's
    [GeneratedRegex(@"^([0-9]+(?:[.,][0-9]+)?)[ \t\n\v\f\r\u00a0]*(mph|km/h|kmh)?\z")]
    private static partial Regex Speed();
    [GeneratedRegex(@"^([0-9]{1,2}):([0-9]{2})\z")]
    private static partial Regex Clock();
    [GeneratedRegex(@"^(Mo|Tu|We|Th|Fr|Sa|Su)(-(Mo|Tu|We|Th|Fr|Sa|Su))?(,(Mo|Tu|We|Th|Fr|Sa|Su)(-(Mo|Tu|We|Th|Fr|Sa|Su))?)*\z", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex Days();

    public static double? ParseMaxspeed(string? v)
    {
        if (v is null) return null;
        var s = Js.Trim(v).ToLowerInvariant();
        if (s.Length == 0) return null;
        if (Named.TryGetValue(s, out var named)) return named;
        var m = Speed().Match(s);
        if (!m.Success) return null;
        var comma = m.Groups[1].Value;
        var n = Js.ParseFloat(comma.Replace(',', '.'));
        if (!(n > 0) || n > 200) return null;
        return JsMath.Round(m.Groups[2].Value == "mph" ? n * 1.609344 : n);
    }

    private static int? Minutes(string t)
    {
        var m = Clock().Match(Js.Trim(t));
        return m.Success ? Math.Min(24 * 60, int.Parse(m.Groups[1].Value) * 60 + int.Parse(m.Groups[2].Value)) : null;
    }

    private static List<string> TopLevel(string s)
    {
        var parts = new List<string>();
        var depth = 0;
        var cur = new System.Text.StringBuilder();
        foreach (var ch in s)
        {
            if (ch == '(') depth++;
            else if (ch == ')') depth = Math.Max(0, depth - 1);
            if (ch == ';' && depth == 0) { parts.Add(cur.ToString()); cur.Clear(); }
            else cur.Append(ch);
        }
        if (Js.Trim(cur.ToString()).Length > 0) parts.Add(cur.ToString());
        return parts;
    }

    private static string[] SplitSpace(string s) =>
        new string(s.Select(c => Js.IsSpace(c) ? ' ' : c).ToArray()).Split(' ', StringSplitOptions.RemoveEmptyEntries);

    // the world build only asks whether a condition parses
    private static bool ConditionParses(string c)
    {
        var s = Js.Trim(c);
        if (s.StartsWith('(')) s = s[1..];
        if (s.EndsWith(')')) s = s[..^1];
        s = Js.Trim(s);
        if (s.Length == 0) return false;
        if (string.Equals(s, "wet", StringComparison.OrdinalIgnoreCase)) return true;
        var days = false;
        var spans = 0;
        foreach (var tok in SplitSpace(s))
        {
            if (tok.Length >= 2 && char.IsAsciiLetter(tok[0]) && char.IsAsciiLetter(tok[1]))
            {
                if (!Days().IsMatch(tok)) return false;
                days = true;
                continue;
            }
            foreach (var span in tok.Split(','))
            {
                var ab = span.Split('-');
                if (ab.Length < 2 || Minutes(ab[0]) is null || Minutes(ab[1]) is null) return false;
                spans++;
            }
        }
        return days || spans > 0;
    }

    /// <summary>parseConditional(v).length &gt; 0.</summary>
    public static bool HasCondition(string? v)
    {
        if (string.IsNullOrEmpty(v)) return false;
        foreach (var frag in TopLevel(v))
        {
            var at = frag.IndexOf('@');
            if (at < 0) continue;
            if (Js.Trim(frag[..at]).Length > 0 && ConditionParses(frag[(at + 1)..])) return true;
        }
        return false;
    }
}

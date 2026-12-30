using System.Globalization;
using System.Text.RegularExpressions;

namespace Gde.Baker;

/// <summary>The tags of a road that decide its limit (roadrules.js, speedlimit.js).</summary>
internal sealed record LimitTags(string Cat, string Type, double Speed, double? Kom, string Forward, double Max, double MaxSpeed, string Conditional, string Zone);

/// <summary>The legal limit of a road as the fixed signs take it (speedlimit.js legalLimitKmh without the matrix boards): no
/// clock, no rain, no place data.</summary>
internal static partial class SpeedLimit
{
    private const int MinimumKmh = 15, Noon = 12 * 60;

    private static readonly Dictionary<string, int> Named = new(StringComparer.Ordinal)
    {
        ["nl:urban"] = 50, ["nl:rural"] = 80, ["nl:motorway"] = 130, ["nl:trunk"] = 100, ["nl:expressway"] = 100, ["nl:zone30"] = 30,
        ["nl:zone60"] = 60, ["nl:living_street"] = 15, ["nl:bicycle_road"] = 30, ["nl:zone15"] = 15, ["walk"] = 15, ["nl:walk"] = 15,
    };

    /// <summary>roadrules.js roadLimitKmh without a context: the tagged value, else the default of the road type; unlike
    /// <see cref="Legal"/> it guesses nothing from the traffic speed.</summary>
    public static double Posted(LimitTags road)
    {
        if (road.Cat.Length > 0 ? road.Cat is not ("major" or "normal" or "minor") : road.Type.Length == 0) return 0;
        double limit = road.Forward.Length > 0 && Parse(road.Forward) is { } f ? f : road.Max != 0 ? road.Max : road.MaxSpeed > 0 ? road.MaxSpeed : 0;
        foreach (var (value, condition) in Conditions(road.Conditional))
        {
            if (Parse(value) is not { } v || v == 0 || !Holds(condition)) continue;
            limit = v;
            break;
        }
        return limit != 0 ? limit : Default(road.Type, road.Kom is 0 or 1 ? road.Kom != 0 : null, road.Zone);
    }

    public static int Legal(LimitTags road)
    {
        static int Round5(double kmh) => kmh >= MinimumKmh ? (int)JsMath.Round(kmh / 5) * 5 : 0;
        var car = road.Cat is "major" or "normal" or "minor";
        if (road.Type.Length == 0) return road.Cat.Length == 0 || car ? Round5(road.Speed > 0 ? road.Speed * 3.6 : 0) : 0;
        bool? builtUp = road.Kom is { } kom ? kom is 0 or 1 ? kom != 0 : null
            : !(road.Speed > 0) || road.Speed * 3.6 <= Default(road.Type, true, "") + 12;
        if (road.Cat.Length > 0 && !car) return 0;
        double limit = road.Forward.Length > 0 && Parse(road.Forward) is { } f ? f : road.Max != 0 ? road.Max : road.MaxSpeed > 0 ? road.MaxSpeed : 0;
        foreach (var (value, condition) in Conditions(road.Conditional))
        {
            if (Parse(value) is not { } v || v == 0 || !Holds(condition)) continue;
            limit = v;
            break;
        }
        return Round5(limit != 0 ? limit : Default(road.Type, builtUp, road.Zone));
    }

    private static int Default(string type, bool? builtUp, string zone)
    {
        if (zone == "woonerf") return 15;
        if (zone is "fietsstraat" or "zone30") return 30;
        return type switch
        {
            "motorway" or "motorway_link" => 100,
            "trunk" => builtUp == true ? 70 : 100,
            "trunk_link" => builtUp == true ? 70 : 80,
            "primary" or "secondary" or "primary_link" or "secondary_link" => builtUp == false ? 80 : 50,
            "tertiary" or "tertiary_link" => builtUp == false ? 60 : 50,
            "unclassified" or "residential" => builtUp == false ? 60 : 30,
            "living_street" => 15,
            "busway" => 50,
            _ => 0,
        };
    }

    [GeneratedRegex(@"^([0-9]+(?:[.,][0-9]+)?)\s*(mph|km/h|kmh)?\z")]
    private static partial Regex Speed();

    private static double? Parse(string value)
    {
        var s = value.Trim().ToLowerInvariant();
        if (s.Length == 0) return null;
        if (Named.TryGetValue(s, out var named)) return named;
        var m = Speed().Match(s);
        if (!m.Success) return null;
        var n = double.Parse(m.Groups[1].Value.Replace(',', '.'), CultureInfo.InvariantCulture);
        if (!(n > 0) || n > 200) return null;
        return JsMath.Round(m.Groups[2].Value == "mph" ? n * 1.609344 : n);
    }

    private sealed record Condition(bool Wet, List<(int From, int To)>? Spans);

    // "100 @ (06:00-19:00); 130 @ (19:00-06:00)": the fragments that parse, in tag order
    private static IEnumerable<(string Value, Condition Condition)> Conditions(string tag)
    {
        var depth = 0;
        var start = 0;
        for (var i = 0; i <= tag.Length; i++)
        {
            if (i < tag.Length)
            {
                if (tag[i] == '(') depth++;
                else if (tag[i] == ')') depth = Math.Max(0, depth - 1);
                if (tag[i] != ';' || depth != 0) continue;
            }
            var part = tag[start..i];
            start = i + 1;
            var at = part.IndexOf('@', StringComparison.Ordinal);
            if (at < 0) continue;
            var value = part[..at].Trim();
            if (value.Length > 0 && ParseCondition(part[(at + 1)..]) is { } c) yield return (value, c);
        }
    }

    [GeneratedRegex(@"^(Mo|Tu|We|Th|Fr|Sa|Su)(-(Mo|Tu|We|Th|Fr|Sa|Su))?(,(Mo|Tu|We|Th|Fr|Sa|Su)(-(Mo|Tu|We|Th|Fr|Sa|Su))?)*\z", RegexOptions.IgnoreCase)]
    private static partial Regex Days();

    private static Condition? ParseCondition(string text)
    {
        var s = text.Trim();
        if (s.StartsWith('(')) s = s[1..];
        if (s.EndsWith(')')) s = s[..^1];
        s = s.Trim();
        if (s.Length == 0) return null;
        if (s.Equals("wet", StringComparison.OrdinalIgnoreCase)) return new(true, null);
        var days = false;
        var spans = new List<(int, int)>();
        foreach (var token in s.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries))
        {
            if (token.Length >= 2 && char.IsAsciiLetter(token[0]) && char.IsAsciiLetter(token[1]))
            {
                if (!Days().IsMatch(token)) return null;
                days = true;
                continue;
            }
            foreach (var span in token.Split(','))
            {
                var ends = span.Split('-');
                if (ends.Length < 2 || Minute(ends[0]) is not { } from || Minute(ends[1]) is not { } to) return null;
                spans.Add((from, to));
            }
        }
        return days || spans.Count > 0 ? new(false, spans.Count > 0 ? spans : null) : null;
    }

    private static int? Minute(string time)
    {
        var parts = time.Trim().Split(':');
        return parts.Length == 2 && parts[0].Length is 1 or 2 && parts[1].Length == 2
            && int.TryParse(parts[0], NumberStyles.None, CultureInfo.InvariantCulture, out var h)
            && int.TryParse(parts[1], NumberStyles.None, CultureInfo.InvariantCulture, out var m)
            ? Math.Min(24 * 60, h * 60 + m) : null;
    }

    // without a weekday every day holds
    private static bool Holds(Condition c) => !c.Wet
        && (c.Spans is null || c.Spans.Any(s => s.From <= s.To ? Noon >= s.From && Noon < s.To : Noon >= s.From || Noon < s.To));
}

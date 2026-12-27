using System.Globalization;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace Gde.CityLife;

/// <summary>A week of opening spans; weekday 0 is Sunday, an end above 24 runs past midnight.</summary>
public sealed class WeekHours
{
    internal WeekHours(List<(double From, double To)>[] days) => Days = days;

    public IReadOnlyList<IReadOnlyList<(double From, double To)>> Days { get; }

    public bool Open(int weekday, double hour)
    {
        var h = (hour % 24 + 24) % 24;
        var day = (weekday % 7 + 7) % 7;
        foreach (var (from, to) in Days[day])
            if (h >= from && h < Math.Min(to, 24)) return true;
        foreach (var (_, to) in Days[(day + 6) % 7])
            if (to > 24 && h < to - 24) return true;
        return false;
    }

    /// <summary>The first span of the day, or null when it stays shut.</summary>
    public (double From, double To)? Today(int weekday)
    {
        var spans = Days[(weekday % 7 + 7) % 7];
        return spans.Count > 0 ? spans[0] : null;
    }
}

/// <summary>
/// The opening_hours of OpenStreetMap as far as it is used in Groningen (game/js/openinghours.js). It is always
/// summer, so a rule for months without July, for dates, weeks or school holidays is left out, as are public
/// holidays (none in August or September). Null when the text cannot be read.
/// </summary>
public static partial class OsmHours
{
    [GeneratedRegex(@"^(\d{4}\b|(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}(?![\d:]))", RegexOptions.IgnoreCase)]
    private static partial Regex Dated();

    [GeneratedRegex(@"^(?<a>jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*(?:\s*-\s*(?<b>jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*)?\s*:?\s*", RegexOptions.IgnoreCase)]
    private static partial Regex Months();

    [GeneratedRegex(@"^(?:(?<a>mo|tu|we|th|fr|sa|su)(?:\s*-\s*(?<b>mo|tu|we|th|fr|sa|su))?|(?<other>ph|sh))\b\s*,?\s*", RegexOptions.IgnoreCase)]
    private static partial Regex Days();

    [GeneratedRegex(@"^(?<from>\d{1,2}(?::\d{2})?)\s*(?:(?<open>\+)|-\s*(?<to>\d{1,2}(?::\d{2})?)\+?)\s*")]
    private static partial Regex Span();

    private const string Week = "sumotuwethfrsa";

    public static WeekHours? Parse(string text)
    {
        var days = new List<(double, double)>[7];
        for (var i = 0; i < 7; i++) days[i] = [];
        if (text.Trim() == "24/7")
        {
            foreach (var d in days) d.Add((0, 24));
            return new WeekHours(days);
        }
        var wrote = false;
        foreach (var part in text.Split("||")[0].Split(';'))
        {
            var rest = Regex.Replace(part, "\"[^\"]*\"", " ").Trim();
            if (rest.Length == 0 || Dated().IsMatch(rest)) continue;
            var additive = false;
            // one part can hold several rules, joined with a comma
            while (rest.Length > 0)
            {
                var skip = false;
                if (Months().Match(rest) is { Success: true } month)
                {
                    int a = Month(month.Groups["a"].Value), b = month.Groups["b"].Success ? Month(month.Groups["b"].Value) : a;
                    skip = a <= b ? a > 7 || b < 7 : a > 7 && b < 7;
                    rest = rest[month.Length..];
                }
                var chosen = 0;
                var holiday = false;
                while (Days().Match(rest) is { Success: true } day)
                {
                    if (day.Groups["other"].Success) holiday = true;
                    else
                    {
                        var a = Weekday(day.Groups["a"].Value);
                        var b = day.Groups["b"].Success ? Weekday(day.Groups["b"].Value) : a;
                        for (var d = a; ; d = (d + 1) % 7)
                        {
                            chosen |= 1 << d;
                            if (d == b) break;
                        }
                    }
                    rest = rest[day.Length..];
                }
                if (chosen == 0 && !holiday) chosen = 127;
                var off = false;
                List<(double, double)> spans = [];
                if (rest.StartsWith("off", StringComparison.OrdinalIgnoreCase) || rest.StartsWith("closed", StringComparison.OrdinalIgnoreCase))
                {
                    off = true;
                    rest = rest[(rest[0] is 'o' or 'O' ? 3 : 6)..].TrimStart();
                }
                else if (rest.StartsWith("24/7", StringComparison.Ordinal))
                {
                    spans.Add((0, 24));
                    rest = rest[4..].TrimStart();
                }
                else
                {
                    while (Span().Match(rest) is { Success: true } span)
                    {
                        var from = Clock(span.Groups["from"].Value);
                        var to = span.Groups["open"].Success ? 24 : Clock(span.Groups["to"].Value);
                        if (to <= from) to += 24;
                        spans.Add((from, to));
                        rest = rest[span.Length..];
                        if (rest.StartsWith(',') && Span().IsMatch(rest[1..].TrimStart())) rest = rest[1..].TrimStart();
                        else break;
                    }
                    if (spans.Count == 0) return null;
                }
                if (rest.StartsWith(',')) rest = rest[1..].TrimStart();
                else if (rest.Length > 0) return null;
                if (!skip && chosen != 0 && (off || spans.Count > 0))
                {
                    for (var d = 0; d < 7; d++)
                    {
                        if ((chosen & 1 << d) == 0) continue;
                        if (off || !additive) days[d].Clear();
                        days[d].AddRange(spans);
                    }
                    wrote = true;
                }
                additive = true;
            }
        }
        if (!wrote) return null;
        foreach (var d in days) d.Sort();
        return new WeekHours(days);
    }

    private static int Weekday(string day) => Week.IndexOf(day.ToLowerInvariant(), StringComparison.Ordinal) / 2;

    private static int Month(string month) =>
        "janfebmaraprmayjunjulaugsepoctnovdec".IndexOf(month.ToLowerInvariant(), StringComparison.Ordinal) / 3 + 1;

    private static double Clock(string time)
    {
        var colon = time.IndexOf(':');
        return colon < 0
            ? double.Parse(time, CultureInfo.InvariantCulture)
            : double.Parse(time[..colon], CultureInfo.InvariantCulture) + double.Parse(time[(colon + 1)..], CultureInfo.InvariantCulture) / 60;
    }
}

/// <summary>
/// The real opening hours of businesses (game/data/openingstijden.json, from the OpenStreetMap tag; only place,
/// kind and times). A business without one keeps <see cref="OpeningHours"/>. The clock and day are shared, so
/// every player finds the same door open or shut.
/// </summary>
public sealed class RealHours
{
    private const double CellSize = 40, Reach = 22, OtherVariant = 12;

    private sealed record Row(double X, double Y, string Kind, string? Variant, WeekHours Hours);

    private readonly Dictionary<(int, int), List<Row>> _cells = [];

    public int Count { get; private set; }

    public static RealHours? Load(string path) => File.Exists(path) ? Parse(File.ReadAllText(path)) : null;

    public static RealHours Parse(string json)
    {
        using var document = JsonDocument.Parse(json);
        var root = document.RootElement;
        WeekHours?[] texts = [.. root.GetProperty("uren").EnumerateArray().Select(t => OsmHours.Parse(t.GetString() ?? ""))];
        var result = new RealHours();
        foreach (var r in root.GetProperty("rijen").EnumerateArray())
        {
            if (texts[r[4].GetInt32()] is not { } hours) continue;
            var row = new Row(r[0].GetDouble(), r[1].GetDouble(), r[2].GetString()!, r[3].GetString(), hours);
            var key = (Cell(row.X), Cell(row.Y));
            if (!result._cells.TryGetValue(key, out var list)) result._cells[key] = list = [];
            list.Add(row);
            result.Count++;
        }
        return result;
    }

    private static int Cell(double v) => (int)Math.Floor(v / CellSize);

    /// <summary>The hours of the nearest business of this kind at a spot; the same variant goes first.</summary>
    public WeekHours? At(string kind, string? variant, double x, double y)
    {
        WeekHours? best = null;
        var nearest = Reach;
        for (var i = Cell(x) - 1; i <= Cell(x) + 1; i++)
            for (var j = Cell(y) - 1; j <= Cell(y) + 1; j++)
            {
                if (!_cells.TryGetValue((i, j), out var list)) continue;
                foreach (var row in list)
                {
                    if (row.Kind != kind) continue;
                    var d = Math.Sqrt((row.X - x) * (row.X - x) + (row.Y - y) * (row.Y - y))
                        + (variant is not null && row.Variant is not null && row.Variant != variant ? OtherVariant : 0);
                    if (d < nearest) (nearest, best) = (d, row.Hours);
                }
            }
        return best;
    }
}

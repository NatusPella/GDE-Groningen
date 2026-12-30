using System.Globalization;
using System.Text;

namespace Gde.WorldBuilder;

/// <summary>
/// The JavaScript semantics the generator leans on. Values are: null, bool, double, string, <see cref="Row"/>,
/// List&lt;object?&gt;, double[] (number list) and double[][] (points). An absent key is JavaScript's undefined.
/// </summary>
internal static class Js
{
    private static readonly CultureInfo Inv = CultureInfo.InvariantCulture;

    /// <summary>Number::toString: the shortest digits that read back, in JavaScript's notation.</summary>
    public static string Num(double v)
    {
        if (double.IsNaN(v)) return "NaN";
        if (double.IsPositiveInfinity(v)) return "Infinity";
        if (double.IsNegativeInfinity(v)) return "-Infinity";
        if (v == 0) return "0";
        if (Math.Abs(v) < 1e15 && v == Math.Floor(v)) return ((long)v).ToString(Inv);
        var r = v.ToString("R", Inv);
        var sign = "";
        if (r[0] == '-') { sign = "-"; r = r[1..]; }
        var exp = 0;
        var e = r.IndexOf('E');
        if (e >= 0) { exp = int.Parse(r[(e + 1)..], Inv); r = r[..e]; }
        var dot = r.IndexOf('.');
        var digits = dot < 0 ? r : r[..dot] + r[(dot + 1)..];
        var n = (dot < 0 ? r.Length : dot) + exp;
        var lead = 0;
        while (lead < digits.Length - 1 && digits[lead] == '0') lead++;
        digits = digits[lead..].TrimEnd('0');
        n -= lead;
        var k = digits.Length;
        if (k <= n && n <= 21) return sign + digits + new string('0', n - k);
        if (0 < n && n <= 21) return sign + digits[..n] + "." + digits[n..];
        if (-6 < n && n <= 0) return sign + "0." + new string('0', -n) + digits;
        var x = n - 1;
        var head = k == 1 ? digits : digits[..1] + "." + digits[1..];
        return sign + head + "e" + (x >= 0 ? "+" : "-") + Math.Abs(x).ToString(Inv);
    }

    // White_Space plus line terminators as ECMAScript lists them (U+FEFF is one, U+0085 is not)
    public static bool IsSpace(char c) =>
        c is '\t' or '\n' or '\v' or '\f' or '\r' or ' ' or '\u00a0' or '\ufeff' or '\u2028' or '\u2029'
        || char.GetUnicodeCategory(c) == UnicodeCategory.SpaceSeparator;

    public static string Trim(string s)
    {
        int a = 0, b = s.Length;
        while (a < b && IsSpace(s[a])) a++;
        while (b > a && IsSpace(s[b - 1])) b--;
        return s[a..b];
    }

    /// <summary>parseFloat: the longest number at the start, else NaN.</summary>
    public static double ParseFloat(string s)
    {
        var i = 0;
        while (i < s.Length && IsSpace(s[i])) i++;
        var start = i;
        if (i < s.Length && s[i] is '+' or '-') i++;
        if (string.CompareOrdinal(s, i, "Infinity", 0, 8) == 0)
            return s[start] == '-' ? double.NegativeInfinity : double.PositiveInfinity;
        var digits = 0;
        while (i < s.Length && char.IsAsciiDigit(s[i])) { i++; digits++; }
        if (i < s.Length && s[i] == '.')
        {
            i++;
            while (i < s.Length && char.IsAsciiDigit(s[i])) { i++; digits++; }
        }
        if (digits == 0) return double.NaN;
        if (i < s.Length && s[i] is 'e' or 'E')
        {
            var j = i + 1;
            if (j < s.Length && s[j] is '+' or '-') j++;
            if (j < s.Length && char.IsAsciiDigit(s[j]))
            {
                while (j < s.Length && char.IsAsciiDigit(s[j])) j++;
                i = j;
            }
        }
        return double.Parse(s.AsSpan(start, i - start), NumberStyles.Float, Inv);
    }

    /// <summary>parseInt(s, 10).</summary>
    public static double ParseInt(string s)
    {
        var i = 0;
        while (i < s.Length && IsSpace(s[i])) i++;
        var neg = false;
        if (i < s.Length && s[i] is '+' or '-') neg = s[i++] == '-';
        double v = 0;
        var n = 0;
        for (; i < s.Length && char.IsAsciiDigit(s[i]); i++, n++) v = v * 10 + (s[i] - '0');
        return n == 0 ? double.NaN : neg ? -v : v;
    }

    public static bool Truthy(object? v) => v switch
    {
        null => false,
        bool b => b,
        double d => d != 0 && !double.IsNaN(d),
        string s => s.Length > 0,
        _ => true,
    };

    /// <summary>Points in either shape: built rows carry double[][], parsed JSON a list of lists.</summary>
    public static double[][] Points(object? v) => v switch
    {
        double[][] p => p,
        List<object?> l => [.. l.Select(q => q as double[] ?? [(double)((List<object?>)q!)[0]!, (double)((List<object?>)q!)[1]!])],
        _ => [],
    };

    /// <summary>A number list in either shape; null when the key holds no list.</summary>
    public static double[]? Numbers(object? v) => v switch
    {
        double[] d => d,
        List<object?> l => [.. l.Select(x => x as double? ?? double.NaN)],
        _ => null,
    };

    public static object? Get(this Row? row, string key) => row is not null && row.TryGetValue(key, out var v) ? v : null;
    public static string? Str(this Row? row, string key) => row.Get(key) as string;
    public static double? Dbl(this Row? row, string key) => row.Get(key) as double?;

    public static double R2(double v) => JsMath.Round(v * 100) / 100;

    public static string Stringify(object? v)
    {
        var text = new StringBuilder();
        Write(text, v);
        return text.ToString();
    }

    private static void Write(StringBuilder t, object? v)
    {
        switch (v)
        {
            case null: t.Append("null"); break;
            case bool b: t.Append(b ? "true" : "false"); break;
            case double d: t.Append(double.IsFinite(d) ? Num(d) : "null"); break;
            case int i: t.Append(i.ToString(Inv)); break;
            case long l: t.Append(l.ToString(Inv)); break;
            case string s: Quote(t, s); break;
            case Row o:
                t.Append('{');
                var first = true;
                foreach (var (key, value) in o)
                {
                    if (!first) t.Append(',');
                    first = false;
                    Quote(t, key);
                    t.Append(':');
                    Write(t, value);
                }
                t.Append('}');
                break;
            case System.Collections.IEnumerable list:
                t.Append('[');
                var head = true;
                foreach (var x in list)
                {
                    if (!head) t.Append(',');
                    head = false;
                    Write(t, x);
                }
                t.Append(']');
                break;
            default: throw new InvalidOperationException($"no JSON for {v.GetType()}");
        }
    }

    private static void Quote(StringBuilder t, string s)
    {
        t.Append('"');
        for (var i = 0; i < s.Length; i++)
        {
            var c = s[i];
            var paired = char.IsHighSurrogate(c) && i + 1 < s.Length && char.IsLowSurrogate(s[i + 1]);
            if (c == '"') t.Append("\\\"");
            else if (c == '\\') t.Append("\\\\");
            else if (c == '\b') t.Append("\\b");
            else if (c == '\f') t.Append("\\f");
            else if (c == '\n') t.Append("\\n");
            else if (c == '\r') t.Append("\\r");
            else if (c == '\t') t.Append("\\t");
            else if (paired) t.Append(c).Append(s[++i]);
            else if (c < ' ' || char.IsSurrogate(c)) t.Append("\\u").Append(((int)c).ToString("x4", Inv));
            else t.Append(c);
        }
        t.Append('"');
    }
}

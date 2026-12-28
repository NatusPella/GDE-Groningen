namespace Gde.WorldBuilder;

internal static class Compare
{
    /// <summary>The number of lines that differ from the reference; the first few are printed around their first difference.</summary>
    public static int Lines(IReadOnlyList<string> got, IReadOnlyList<string> want)
    {
        var bad = 0;
        for (var i = 0; i < Math.Max(got.Count, want.Count); i++)
        {
            var a = i < got.Count ? got[i] : "<missing>";
            var b = i < want.Count ? want[i] : "<missing>";
            if (a == b) continue;
            if (bad++ >= 3) continue;
            var at = 0;
            while (at < Math.Min(a.Length, b.Length) && a[at] == b[at]) at++;
            string Cut(string s) => s.Substring(Math.Max(0, at - 80), Math.Min(200, s.Length - Math.Max(0, at - 80)));
            Console.WriteLine($"  line {i + 1}\n    c#: {Cut(a)}\n    js: {Cut(b)}");
        }
        return bad;
    }
}

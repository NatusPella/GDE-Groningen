using System.Text.Json;

namespace Gde.World;

/// <summary>
/// Corrections of the height profile of single bridges (game/bridge_fixes.json, game/js/bridgefixes.js): a way listed there
/// lies at street level, whatever the baked profile says. An entry finds its way by place (the middle between its two ends,
/// game/js/positieid.js) or, without one, by gid, and only when the way still has the measured number of points.
/// Every entry is "straat"; an entry with a profile of its own is not supported (BridgeTests fails on one).
/// </summary>
public static class BridgeFixes
{
    public sealed record Fix(long Gid, int Points, string Profile, double? X, double? Y);

    public static readonly Fix[] All = Load();

    /// <summary>Whether this road loses its height profile.</summary>
    public static bool Flattens(long gid, ReadOnlySpan<Point> points)
    {
        if (points.Length < 2) return false;
        double x = (points[0].X + points[^1].X) / 2, y = (points[0].Y + points[^1].Y) / 2;
        foreach (var fix in All)
        {
            if (fix.Points != points.Length || fix.Profile != "straat") continue;
            if (fix is { X: { } fx, Y: { } fy } ? (fx - x) * (fx - x) + (fy - y) * (fy - y) <= 0.75 * 0.75 : fix.Gid == gid) return true;
        }
        return false;
    }

    private static Fix[] Load()
    {
        using var stream = typeof(BridgeFixes).Assembly.GetManifestResourceStream("bridge_fixes.json");
        if (stream is null) return [];
        using var document = JsonDocument.Parse(stream);
        return [.. document.RootElement.GetProperty("fixes").EnumerateArray().Select(f =>
        {
            var place = f.TryGetProperty("id", out var id) ? Place(id.GetString()!) : null;
            return new Fix(f.TryGetProperty("gid", out var gid) ? gid.GetInt64() : -1, f.GetProperty("n").GetInt32(),
                f.TryGetProperty("profiel", out var profile) ? profile.GetString()! : "", place?.X, place?.Y);
        })];
    }

    // "r-4w_4lk": the kind, then x and y in half metres, base 36
    private static Point? Place(string id)
    {
        var parts = id.Length > 1 ? id[1..].Split('_') : [];
        if (parts.Length != 2) return null;
        static double Value(string s)
        {
            long n = 0;
            foreach (var c in s.TrimStart('-')) n = n * 36 + (c <= '9' ? c - '0' : c - 'a' + 10);
            return (s.StartsWith('-') ? -n : n) * 0.5;
        }
        return new Point(Value(parts[0]), Value(parts[1]));
    }
}

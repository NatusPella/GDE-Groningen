using System.Text.Json;

namespace Gde.Province;

/// <summary>The character of one neighbourhood (CBS figures, aggregated per neighbourhood only).</summary>
public sealed record NeighbourhoodMix(string Code, double Child, double Young, double Adult, double Middle, double Old, double CrowdFactor, double CarsPerHome);

/// <summary>game/js/buurtmix.js over game/data/buurtprofielen.json: which neighbourhood a spot lies in and what that means.</summary>
public sealed class NeighbourhoodProfiles
{
    private const double Cell = 250;

    private sealed record Entry(NeighbourhoodMix Mix, double X, double Y, double R, double[] Ring, double X0, double Y0, double X1, double Y1);

    private readonly Dictionary<(int, int), List<Entry>> _grid = [];
    public int Count { get; private set; }

    /// <summary>The countryside without figures: the national average, a village.</summary>
    public static readonly NeighbourhoodMix Default = new("", 0.16, 0.11, 0.24, 0.28, 0.21, 0.775, 1.1);

    public static NeighbourhoodProfiles Parse(string json)
    {
        using var document = JsonDocument.Parse(json);
        var result = new NeighbourhoodProfiles();
        foreach (var b in document.RootElement.GetProperty("buurten").EnumerateArray())
        {
            double x = b.GetProperty("x").GetDouble(), y = b.GetProperty("y").GetDouble(), r = b.GetProperty("r").GetDouble();
            double x0 = x - r, y0 = y - r, x1 = x + r, y1 = y + r;
            // the outline is stored as steps from the first point
            var ring = b.TryGetProperty("o", out var o) && o.ValueKind == JsonValueKind.Array && o.GetArrayLength() >= 6
                ? o.EnumerateArray().Select(v => v.GetDouble()).ToArray() : [];
            if (ring.Length > 0)
            {
                for (var i = 2; i < ring.Length; i++) ring[i] += ring[i - 2];
                (x0, y0, x1, y1) = (double.MaxValue, double.MaxValue, double.MinValue, double.MinValue);
                for (var i = 0; i + 1 < ring.Length; i += 2)
                    (x0, y0, x1, y1) = (Math.Min(x0, ring[i]), Math.Min(y0, ring[i + 1]), Math.Max(x1, ring[i]), Math.Max(y1, ring[i + 1]));
            }
            var entry = new Entry(MixOf(b), x, y, r, ring, x0, y0, x1, y1);
            result.Count++;
            for (var cx = (int)Math.Floor(x0 / Cell); cx <= (int)Math.Floor(x1 / Cell); cx++)
            for (var cy = (int)Math.Floor(y0 / Cell); cy <= (int)Math.Floor(y1 / Cell); cy++)
            {
                if (!result._grid.TryGetValue((cx, cy), out var list)) result._grid[(cx, cy)] = list = [];
                list.Add(entry);
            }
        }
        return result;
    }

    private static double Number(JsonElement b, string key, double fallback) =>
        b.TryGetProperty(key, out var v) && v.ValueKind == JsonValueKind.Number ? v.GetDouble() : fallback;

    private static NeighbourhoodMix MixOf(JsonElement b)
    {
        double[] ages = [16, 11, 24, 28, 21];
        if (b.TryGetProperty("a", out var a) && a.ValueKind == JsonValueKind.Array)
            for (var i = 0; i < 5 && i < a.GetArrayLength(); i++)
                if (a[i].ValueKind == JsonValueKind.Number) ages[i] = a[i].GetDouble();
        var sum = ages.Sum() is > 0 and var s ? s : 100;
        var urbanity = Math.Clamp(Math.Round(Number(b, "st", 4)), 1, 5);
        return new NeighbourhoodMix(b.GetProperty("c").GetString()!, ages[0] / sum, ages[1] / sum, ages[2] / sum, ages[3] / sum, ages[4] / sum,
            // never above 1: the crowd target of the game stays the limit, a village gets 0.7 of it
            0.7 + 0.3 * (5 - urbanity) / 4, Math.Clamp(Number(b, "car", 1.1), 0, 2));
    }

    public NeighbourhoodMix At(double x, double y)
    {
        if (!_grid.TryGetValue(((int)Math.Floor(x / Cell), (int)Math.Floor(y / Cell)), out var list)) return Default;
        NeighbourhoodMix? best = null;
        var nearest = double.MaxValue;
        foreach (var e in list)
        {
            if (x < e.X0 || x > e.X1 || y < e.Y0 || y > e.Y1) continue;
            if (e.Ring.Length > 0 && Inside(e.Ring, x, y)) return e.Mix;
            var d = Math.Sqrt((x - e.X) * (x - e.X) + (y - e.Y) * (y - e.Y)) / Math.Max(30, e.R);
            if (d < nearest) (nearest, best) = (d, e.Mix);
        }
        return best is not null && nearest <= 1.3 ? best : Default;
    }

    private static bool Inside(double[] ring, double x, double y)
    {
        var inside = false;
        for (int i = 0, j = ring.Length - 2; i < ring.Length - 1; j = i, i += 2)
            if (ring[i + 1] > y != ring[j + 1] > y && x < (ring[j] - ring[i]) * (y - ring[i + 1]) / (ring[j + 1] - ring[i + 1]) + ring[i]) inside = !inside;
        return inside;
    }
}

using System.Text.Json;

namespace Gde.CityLife;

/// <summary>
/// What a neighbourhood is like for the street: the shares of students, adults and elderly, how full the pavement
/// gets (0.7 in the country, 1 in town, never more than usual) and how urban it is (1 very, 5 not at all).
/// </summary>
public sealed record NeighbourhoodMix(string Name, double Student, double Adult, double Elderly, double Crowd, int Urbanity);

/// <summary>
/// The neighbourhoods of CBS (game/data/buurtprofielen.json, figures per neighbourhood only; game/js/buurtmix.js and
/// leeftijdverdeling.js). There are no minors in the game, so the youngest class only counts as far as it is 18 up.
/// </summary>
public sealed class Neighbourhoods
{
    private const double CellSize = 250, NearFactor = 1.3, LeastRadius = 30;
    private static readonly double[] National = [16, 11, 24, 28, 21];

    private sealed record Area(double X, double Y, double Radius, (double X, double Y)[]? Ring,
        double MinX, double MinY, double MaxX, double MaxY, NeighbourhoodMix Mix);

    private readonly Dictionary<(int, int), List<Area>> _cells = [];

    public int Count { get; private set; }

    public static Neighbourhoods? Load(string path) => File.Exists(path) ? Parse(File.ReadAllText(path)) : null;

    public static Neighbourhoods Parse(string json)
    {
        using var document = JsonDocument.Parse(json);
        var result = new Neighbourhoods();
        foreach (var b in document.RootElement.GetProperty("buurten").EnumerateArray())
        {
            double x = b.GetProperty("x").GetDouble(), y = b.GetProperty("y").GetDouble(), r = b.GetProperty("r").GetDouble();
            var ring = Ring(b);
            double minX = x - r, minY = y - r, maxX = x + r, maxY = y + r;
            if (ring is not null)
                (minX, minY, maxX, maxY) = (ring.Min(p => p.X), ring.Min(p => p.Y), ring.Max(p => p.X), ring.Max(p => p.Y));
            var area = new Area(x, y, r, ring, minX, minY, maxX, maxY, Mix(b));
            for (var i = Cell(minX); i <= Cell(maxX); i++)
                for (var j = Cell(minY); j <= Cell(maxY); j++)
                {
                    if (!result._cells.TryGetValue((i, j), out var list)) result._cells[(i, j)] = list = [];
                    list.Add(area);
                }
            result.Count++;
        }
        return result;
    }

    private static int Cell(double v) => (int)Math.Floor(v / CellSize);

    // the outline: the first point, then steps
    private static (double X, double Y)[]? Ring(JsonElement b)
    {
        if (!b.TryGetProperty("o", out var o) || o.ValueKind != JsonValueKind.Array || o.GetArrayLength() < 6) return null;
        var ring = new (double X, double Y)[o.GetArrayLength() / 2];
        double x = 0, y = 0;
        for (var i = 0; i < ring.Length; i++)
        {
            (x, y) = (x + o[i * 2].GetDouble(), y + o[i * 2 + 1].GetDouble());
            ring[i] = (x, y);
        }
        return ring;
    }

    private static double Number(JsonElement b, string key, double fallback) =>
        b.TryGetProperty(key, out var v) && v.ValueKind == JsonValueKind.Number ? v.GetDouble() : fallback;

    private static NeighbourhoodMix Mix(JsonElement b)
    {
        Span<double> a = stackalloc double[5];
        var given = b.TryGetProperty("a", out var ages) && ages.ValueKind == JsonValueKind.Array && ages.GetArrayLength() == 5;
        double sum = 0;
        for (var i = 0; i < 5; i++)
        {
            a[i] = given && ages[i].ValueKind == JsonValueKind.Number ? ages[i].GetDouble() : National[i];
            sum += a[i];
        }
        if (sum <= 0) sum = 100;
        var studentPeople = Math.Clamp(Number(b, "stu", 0) / 100, 0, 0.6);
        var student = Math.Max((a[1] * 0.8 + a[2] * 0.15) / sum, studentPeople);
        var adult = (a[2] * 0.85 + a[3]) / sum;
        var elderly = a[4] / sum;
        var total = student + adult + elderly;
        var urbanity = (int)Math.Clamp(Math.Round(Number(b, "st", 4)), 1, 5);
        var name = b.TryGetProperty("n", out var n) && n.ValueKind == JsonValueKind.String ? n.GetString()! : "";
        return total > 0
            ? new(name, student / total, adult / total, elderly / total, 0.7 + 0.3 * (5 - urbanity) / 4.0, urbanity)
            : new(name, 0.2, 0.64, 0.16, 0.7 + 0.3 * (5 - urbanity) / 4.0, urbanity);
    }

    /// <summary>The neighbourhood of a spot: inside its outline, else the nearest one close enough, else null.</summary>
    public NeighbourhoodMix? At(double x, double y)
    {
        if (!_cells.TryGetValue((Cell(x), Cell(y)), out var list)) return null;
        NeighbourhoodMix? best = null;
        var nearest = double.MaxValue;
        foreach (var area in list)
        {
            if (x < area.MinX || x > area.MaxX || y < area.MinY || y > area.MaxY) continue;
            if (area.Ring is not null && Inside(area.Ring, x, y)) return area.Mix;
            var d = Math.Sqrt((x - area.X) * (x - area.X) + (y - area.Y) * (y - area.Y)) / Math.Max(LeastRadius, area.Radius);
            if (d < nearest) (nearest, best) = (d, area.Mix);
        }
        return nearest <= NearFactor ? best : null;
    }

    private static bool Inside((double X, double Y)[] ring, double x, double y)
    {
        var inside = false;
        for (int i = 0, j = ring.Length - 1; i < ring.Length; j = i++)
            if (ring[i].Y > y != ring[j].Y > y && x < (ring[j].X - ring[i].X) * (y - ring[i].Y) / (ring[j].Y - ring[i].Y) + ring[i].X)
                inside = !inside;
        return inside;
    }
}

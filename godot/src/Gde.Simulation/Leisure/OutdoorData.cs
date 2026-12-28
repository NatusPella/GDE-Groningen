using System.Text.Json;

namespace Gde.Leisure;

public enum SpotType { Beach, Park }

/// <summary>A place to be outdoors. For a beach the spot is on the water line and Heading looks out over the water.</summary>
public sealed record OutdoorSpot(string Place, SpotType Type, double X, double Y, double Heading);

/// <summary>A way people move along, there and back again. Kind: run, horse, cycle, road or motor.</summary>
public sealed class OutdoorRoute
{
    private readonly double[] _points, _at;

    public OutdoorRoute(string id, string kind, double[] points)
    {
        (Id, Kind, _points) = (id, kind, points);
        _at = new double[points.Length / 2];
        double minX = points[0], maxX = points[0], minY = points[1], maxY = points[1];
        for (var i = 1; i < _at.Length; i++)
        {
            double x = points[i * 2], y = points[i * 2 + 1];
            _at[i] = _at[i - 1] + Math.Sqrt((x - points[i * 2 - 2]) * (x - points[i * 2 - 2]) + (y - points[i * 2 - 1]) * (y - points[i * 2 - 1]));
            (minX, maxX, minY, maxY) = (Math.Min(minX, x), Math.Max(maxX, x), Math.Min(minY, y), Math.Max(maxY, y));
        }
        (MinX, MaxX, MinY, MaxY) = (minX, maxX, minY, maxY);
    }

    public string Id { get; }
    public string Kind { get; }
    public double Length => _at[^1];
    public double MinX { get; }
    public double MaxX { get; }
    public double MinY { get; }
    public double MaxY { get; }

    /// <summary>
    /// Where somebody is who has covered <paramref name="travelled"/> metres of going there and back, keeping
    /// <paramref name="right"/> metres to the right of the line.
    /// </summary>
    public (double X, double Y, double Heading) At(double travelled, double right)
    {
        var u = (travelled % (2 * Length) + 2 * Length) % (2 * Length);
        var back = u > Length;
        var s = back ? 2 * Length - u : u;
        var i = Array.BinarySearch(_at, s);
        if (i < 0) i = ~i - 1;
        i = Math.Clamp(i, 0, _at.Length - 2);
        double ax = _points[i * 2], ay = _points[i * 2 + 1], dx = _points[i * 2 + 2] - ax, dy = _points[i * 2 + 3] - ay;
        var span = _at[i + 1] - _at[i];
        var t = span > 0 ? (s - _at[i]) / span : 0;
        var heading = Math.Atan2(back ? -dy : dy, back ? -dx : dx);
        // y runs south, so the right of a heading is a quarter turn further
        return (ax + dx * t - Math.Sin(heading) * right, ay + dy * t + Math.Cos(heading) * right, heading);
    }
}

/// <summary>data-src/leisure/spots.json: parks and beaches on the real shores, and ways to run, ride and tour.</summary>
public sealed class OutdoorData
{
    public required OutdoorSpot[] Spots { get; init; }
    public required OutdoorRoute[] Routes { get; init; }

    public static OutdoorData Load(string directory) => Parse(File.ReadAllText(Path.Combine(directory, "spots.json")));

    public static OutdoorData Parse(string json)
    {
        using var document = JsonDocument.Parse(json);
        var root = document.RootElement;
        return new OutdoorData
        {
            Spots = [.. root.GetProperty("spots").EnumerateArray().Select(s => new OutdoorSpot(s.GetProperty("place").GetString()!,
                s.GetProperty("type").GetString() == "beach" ? SpotType.Beach : SpotType.Park, s.GetProperty("x").GetDouble(), s.GetProperty("y").GetDouble(),
                s.TryGetProperty("heading", out var h) ? h.GetDouble() : 0))],
            Routes = [.. root.GetProperty("routes").EnumerateArray().Select(r => new OutdoorRoute(r.GetProperty("id").GetString()!, r.GetProperty("kind").GetString()!,
                [.. r.GetProperty("points").EnumerateArray().Select(p => p.GetDouble())]))],
        };
    }
}

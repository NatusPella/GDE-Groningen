using System.Text.Json;
using Gde.World;

namespace Gde.Terrain;

/// <summary>The fuel stations of godot/data-src/places/facilities.json (rows [kind, lat, lon, ...]) in world coordinates. Names are not read.</summary>
public static class FuelStations
{
    private const double OriginX = 233670, OriginY = 582075;

    public static Point[] Read(string facilitiesPath)
    {
        using var doc = JsonDocument.Parse(File.ReadAllBytes(facilitiesPath));
        var root = doc.RootElement;
        var fuel = -1;
        var k = 0;
        foreach (var kind in root.GetProperty("kinds").EnumerateArray())
        {
            if (kind.GetString() == "fuel") fuel = k;
            k++;
        }
        var result = new List<Point>();
        foreach (var row in root.GetProperty("f").EnumerateArray())
            if (row[0].GetInt32() == fuel) result.Add(ToWorld(row[1].GetDouble(), row[2].GetDouble()));
        return [.. result];
    }

    /// <summary>WGS84 to the world frame (game/js/rdnew.js wgsToRd).</summary>
    public static Point ToWorld(double lat, double lon)
    {
        double dp = 0.36 * (lat - 52.15517440), dl = 0.36 * (lon - 5.38720621);
        double dp2 = dp * dp, dp3 = dp2 * dp, dp4 = dp3 * dp;
        double dl2 = dl * dl, dl3 = dl2 * dl, dl4 = dl3 * dl;
        var x = 155000 + (190094.945 * dl + -11832.228 * dp * dl + -114.221 * dp2 * dl + -32.391 * dl3
            + -0.705 * dp + -2.340 * dp3 * dl + -0.608 * dp * dl3 + -0.008 * dl2 + 0.148 * dp2 * dl3);
        var y = 463000 + (309056.544 * dp + 3638.893 * dl2 + 73.077 * dp2 + -157.984 * dp * dl2
            + 59.788 * dp3 + 0.433 * dl + -6.439 * dp2 * dl2 + -0.032 * dp * dl + 0.092 * dl4 + -0.054 * dp * dl4);
        return new Point(x - OriginX, OriginY - y);
    }
}

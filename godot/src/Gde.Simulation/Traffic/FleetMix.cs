using System.Text.Json;
using Gde.Vehicles;

namespace Gde.Traffic;

/// <summary>
/// Where the fleet differs by place and how busy the hour is (trafficfleet.js, trafficrhythm.js, simlagen.js).
/// Which model and paint drives there is <see cref="TrafficLooks"/>.
/// </summary>
public sealed class FleetMix
{
    private const double NameRange = 1100;
    /// <summary>Fewer cars in the inner city.</summary>
    public const double CentreCars = 0.6;
    private const double NightBikes = 0.35, MinimumCars = 0.15, RainShare = 0.15;

    private readonly (double X, double Y, int Profile)[] _points;
    private readonly string[] _profiles;

    private FleetMix((double, double, int)[] points, string[] profiles) => (_points, _profiles) = (points, profiles);

    public static FleetMix? Load(string dataDirectory)
    {
        var path = Path.Combine(dataDirectory, "traffic", "fleet.json");
        if (!File.Exists(path)) return null;
        using var document = JsonDocument.Parse(File.ReadAllText(path));
        var profiles = new List<string>();
        foreach (var profile in document.RootElement.GetProperty("profiles").EnumerateObject()) profiles.Add(profile.Name);
        var points = document.RootElement.GetProperty("points").EnumerateArray()
            .Select(p => (p[0].GetDouble(), p[1].GetDouble(), Math.Max(0, profiles.IndexOf(p[2].GetString()!)))).ToArray();
        return new FleetMix(points, [.. profiles]);
    }

    /// <summary>Index in <see cref="TrafficLooks.Profiles"/>.</summary>
    public int ProfileIndex(double x, double y)
    {
        var best = -1;
        var bestDistance = NameRange * NameRange;
        for (var i = 0; i < _points.Length; i++)
        {
            var d = (_points[i].X - x) * (_points[i].X - x) + (_points[i].Y - y) * (_points[i].Y - y);
            if (d < bestDistance) (best, bestDistance) = (i, d);
        }
        return best < 0 ? Math.Max(0, Array.IndexOf(_profiles, "standaard")) : _points[best].Profile;
    }

    public string Profile(double x, double y) => _profiles[ProfileIndex(x, y)];

    /// <summary>The share of the usual number of cars at this hour, never above one.</summary>
    public double CarShare(double x, double y, double hour, double wet) =>
        Math.Max(MinimumCars, Busy(hour, wet)) * (Profile(x, y) == "centrum" ? CentreCars : 1);

    /// <summary>The same for bikes, which never all go in.</summary>
    public static double BikeShare(double hour, double wet) => Math.Max(NightBikes, Busy(hour, wet));

    private static double Busy(double hour, double wet)
    {
        var h = ((hour % 24) + 24) % 24;
        double basis;
        if (h >= 6 && h < 22) basis = (h >= 7 && h < 9) || (h >= 16 && h < 18.5) ? 1.3 : h >= 18.5 ? 0.8 : 1;
        else basis = h >= 22 ? 0.45 : h < 5 ? 0.2 : 0.4;
        return Math.Min(1, basis * (1 - Math.Clamp(wet, 0, 1) * RainShare) / 1.3 * 1.15);
    }
}

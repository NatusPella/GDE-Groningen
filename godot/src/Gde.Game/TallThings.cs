using System.Text.Json;
using Gde.Vehicles;

namespace Gde.Game;

/// <summary>
/// The wind turbines and pylons of the province (provincie-land.json, scripts/world/farprops.mjs): where they stand, which
/// pylons carry a line together and the feet nothing drives through. Without Godot.
/// </summary>
public sealed class TallThings
{
    /// <summary>The hub height the turbine model is built at (countrymodels.js TURBINE_HUB).</summary>
    public const double Hub = 85;
    private const double Cell = 500;

    public List<(double X, double Y, double Hub)> Turbines { get; } = [];
    public List<(double X, double Y, double Yaw)> Pylons { get; } = [];
    public List<(int A, int B)> Spans { get; } = [];
    private readonly Dictionary<(int, int), List<Obstacle>> _feet = [];

    public static TallThings Load(string worldDirectory)
    {
        var path = Path.Combine(worldDirectory, "provincie-land.json");
        return File.Exists(path) ? Parse(File.ReadAllText(path)) : new TallThings();
    }

    public static TallThings Parse(string json)
    {
        var things = new TallThings();
        using var document = JsonDocument.Parse(json);
        var root = document.RootElement;
        if (root.TryGetProperty("turbines", out var turbines))
            foreach (var t in turbines.EnumerateArray())
            {
                var (x, y, hub) = (t[0].GetDouble(), t[1].GetDouble(), t[2].GetDouble());
                things.Turbines.Add((x, y, hub));
                things.Foot(x, y, 2.4 * hub / Hub + 0.8, hub);
            }
        if (root.TryGetProperty("pylons", out var pylons))
            foreach (var p in pylons.EnumerateArray())
            {
                var (x, y) = (p[0].GetDouble(), p[1].GetDouble());
                things.Pylons.Add((x, y, p[2].GetDouble()));
                things.Foot(x, y, 3.4, 45);
            }
        if (root.TryGetProperty("spans", out var spans))
            foreach (var s in spans.EnumerateArray())
            {
                var (a, b) = (s[0].GetInt32(), s[1].GetInt32());
                if (a >= 0 && b >= 0 && a < things.Pylons.Count && b < things.Pylons.Count) things.Spans.Add((a, b));
            }
        return things;
    }

    private void Foot(double x, double y, double radius, double height)
    {
        var key = ((int)Math.Floor(x / Cell), (int)Math.Floor(y / Cell));
        if (!_feet.TryGetValue(key, out var list)) _feet[key] = list = [];
        list.Add(Obstacle.Circle(x, y, radius, height));
    }

    /// <summary>The feet within reach of a point, written into found; allocates nothing.</summary>
    public int Feet(double x, double y, double reach, Span<Obstacle> found)
    {
        var count = 0;
        for (var i = (int)Math.Floor((x - reach - 4) / Cell); i <= (int)Math.Floor((x + reach + 4) / Cell); i++)
        for (var j = (int)Math.Floor((y - reach - 4) / Cell); j <= (int)Math.Floor((y + reach + 4) / Cell); j++)
        {
            if (!_feet.TryGetValue((i, j), out var list)) continue;
            foreach (var foot in list)
                if (count < found.Length && Math.Abs(foot.Ax - x) < reach + foot.Radius && Math.Abs(foot.Ay - y) < reach + foot.Radius) found[count++] = foot;
        }
        return count;
    }
}

using System.Text.Json;

namespace Gde.World;

/// <summary>A piece of water the built world misses: its outline, the class of hull it takes and whether it is the sea.</summary>
public sealed record WaterPatch(Point[] Ring, int Class, bool Sea, string Name);

/// <summary>
/// The holes game/vaarnet_fixes.json fills: under bridges, in locks, a missing stretch of canal, the sea off the coast
/// (game/js/vaarnet.js patchRows). The waterway net sails over them, so without them a boat runs aground on its own route
/// (#343, #349, #512).
/// </summary>
public static class WaterFixes
{
    /// <summary>The water level of the patches (waterlevels.js BOEZEM_Y).</summary>
    public const double Level = -2.3;

    // the long sea strips are left to the sea of the world itself
    private const double Strip = 1000;

    public static IReadOnlyList<WaterPatch> Read(string path)
    {
        using var document = JsonDocument.Parse(File.ReadAllText(path));
        var root = document.RootElement;
        var patches = new List<WaterPatch>();
        if (root.TryGetProperty("links", out var links))
            foreach (var link in links.EnumerateArray())
            {
                JsonElement from = link.GetProperty("from"), to = link.GetProperty("to");
                double x0 = from[0].GetDouble(), y0 = from[1].GetDouble(), x1 = to[0].GetDouble(), y1 = to[1].GetDouble();
                double dx = x1 - x0, dy = y1 - y0, length = Math.Max(Math.Sqrt(dx * dx + dy * dy), 1e-6), half = link.GetProperty("width").GetDouble() / 2;
                double nx = -dy / length * half, ny = dx / length * half;
                patches.Add(new([new(x0 + nx, y0 + ny), new(x1 + nx, y1 + ny), new(x1 - nx, y1 - ny), new(x0 - nx, y0 - ny)], 4, false,
                    link.TryGetProperty("name", out var name) ? name.GetString() ?? "" : ""));
            }
        foreach (var (key, fallback) in new[] { ("gaten", 3), ("verbindingen", 2), ("sluisgaten", 3), ("zee", 4) })
        {
            if (!root.TryGetProperty(key, out var list)) continue;
            foreach (var g in list.EnumerateArray())
            {
                double x = g[0].GetDouble(), y = g[1].GetDouble(), length = g[2].GetDouble(), width = g[3].GetDouble();
                var sea = key == "zee";
                if (sea && length > Strip) continue;
                var (sin, cos) = Math.SinCos(g[4].GetDouble());
                Point At(double u, double v) => new(x + u * cos - v * sin, y + u * sin + v * cos);
                patches.Add(new([At(-length / 2, -width / 2), At(length / 2, -width / 2), At(length / 2, width / 2), At(-length / 2, width / 2)],
                    sea ? 4 : g.GetArrayLength() > 5 ? g[5].GetInt32() : fallback, sea, ""));
            }
        }
        return patches;
    }
}

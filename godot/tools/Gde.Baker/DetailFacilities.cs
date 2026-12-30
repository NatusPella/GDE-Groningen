using System.Text.Json;
using Gde.World;

namespace Gde.Baker;

/// <summary>A real place of facilities.json in the built world (facilities.js initFacilities).</summary>
internal sealed record Facility(string Kind, double X, double Y, Point[]? Outline, bool City);

/// <summary>The places of the facility kinds, per kind in the order of the file.</summary>
internal sealed class Facilities
{
    private readonly Dictionary<string, List<Facility>> _kinds = [];

    public IReadOnlyList<Facility> Of(string kind) => _kinds.TryGetValue(kind, out var list) ? list : [];

    /// <param name="built">Whether a spot lies in a tile of the built world.</param>
    public Facilities(string game, double[] bounds, Func<double, double, bool> built)
    {
        using var file = JsonDocument.Parse(File.ReadAllBytes(DataSrc.Place(game, "facilities.json")));
        var root = file.RootElement;
        var kinds = root.GetProperty("kinds").EnumerateArray().Select(k => k.GetString()!).ToArray();
        foreach (var r in root.GetProperty("f").EnumerateArray())
        {
            var at = Projection.ToWorld(r[1].GetDouble(), r[2].GetDouble());
            var city = at.X > bounds[0] && at.X < bounds[2] && at.Y > bounds[1] && at.Y < bounds[3];
            if (!city && !built(at.X, at.Y)) continue;
            Point[]? outline = null;
            if (r.GetArrayLength() > 7 && r[7].ValueKind == JsonValueKind.Array)
            {
                var flat = r[7].EnumerateArray().Select(n => n.GetDouble()).ToArray();
                outline = new Point[flat.Length / 2];
                for (var i = 0; i < outline.Length; i++) outline[i] = Projection.ToWorld(flat[2 * i], flat[2 * i + 1]);
            }
            var kind = kinds[r[0].GetInt32()];
            if (!_kinds.TryGetValue(kind, out var list)) _kinds[kind] = list = [];
            list.Add(new Facility(kind, at.X, at.Y, outline, city));
        }
    }
}

/// <summary>rdnew.js: WGS84 to the frame of the game.</summary>
internal static class Projection
{
    public static Point ToWorld(double lat, double lon)
    {
        double dp = 0.36 * (lat - 52.15517440), dl = 0.36 * (lon - 5.38720621);
        double dp2 = dp * dp, dp3 = dp2 * dp, dp4 = dp3 * dp;
        double dl2 = dl * dl, dl3 = dl2 * dl, dl4 = dl3 * dl;
        var x = 155000 + (190094.945 * dl + -11832.228 * dp * dl + -114.221 * dp2 * dl + -32.391 * dl3
            + -0.705 * dp + -2.340 * dp3 * dl + -0.608 * dp * dl3 + -0.008 * dl2 + 0.148 * dp2 * dl3);
        var y = 463000 + (309056.544 * dp + 3638.893 * dl2 + 73.077 * dp2 + -157.984 * dp * dl2
            + 59.788 * dp3 + 0.433 * dl + -6.439 * dp2 * dl2 + -0.032 * dp * dl + 0.092 * dl4 + -0.054 * dp * dl4);
        return new Point(x - 233670, -(y - 582075));
    }
}

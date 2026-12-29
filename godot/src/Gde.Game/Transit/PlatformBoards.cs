using System.Text.Json;

namespace Gde.Game.Transit;

/// <summary>
/// The departure boards under the canopies of the train platforms (#1740): the spots the baker wrote to platforms.json
/// (x, y, height of the floor, angle). The same file and clock give every player the same boards.
/// </summary>
public static class PlatformBoards
{
    public const double Reach = 60;
    public const int Shown = 2;

    public readonly record struct Spot(double X, double Y, double Floor, double Angle);

    /// <summary>The spots of the file, none when an older bake has no file.</summary>
    public static Spot[] Load(string directory)
    {
        var path = Path.Combine(directory, "platforms.json");
        return File.Exists(path) ? Parse(File.ReadAllText(path)) : [];
    }

    public static Spot[] Parse(string json) =>
        [.. JsonSerializer.Deserialize<double[][]>(json)!.Where(r => r.Length >= 4).Select(r => new Spot(r[0], r[1], r[2], r[3]))];

    /// <summary>Fills <paramref name="found"/> (cleared first) with the nearest spots within reach, at most two.</summary>
    public static void Near(Spot[] spots, double x, double y, List<int> found)
    {
        found.Clear();
        for (var i = 0; i < spots.Length; i++)
            if (Distance(i) < Reach * Reach) found.Add(i);
        found.Sort((a, b) => Distance(a).CompareTo(Distance(b)));
        if (found.Count > Shown) found.RemoveRange(Shown, found.Count - Shown);

        double Distance(int i) => (spots[i].X - x) * (spots[i].X - x) + (spots[i].Y - y) * (spots[i].Y - y);
    }
}

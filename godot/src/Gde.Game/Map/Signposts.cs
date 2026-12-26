using System.IO.Compression;
using System.Text.Json;

namespace Gde.Atlas;

public sealed record SignLine(string Name, double Km);

/// <summary>Degrees: the arrow relative to the direction of travel.</summary>
public sealed record SignPanel(int Degrees, IReadOnlyList<SignLine> Lines);

/// <summary>Angle: direction of travel in radians (atan2 of y, x).</summary>
public sealed record Signpost(int Kind, double X, double Y, double Angle, IReadOnlyList<SignPanel> Panels);

/// <summary>The routed signposts of wegwijzers.json.gz (roadsigns/wayfinding.js), findable by area.</summary>
public sealed class Signposts
{
    private const double CellM = 500;
    private readonly Dictionary<(int, int), List<Signpost>> _grid = [];

    public int Count { get; private set; }

    public static Signposts Load(string worldDirectory)
    {
        var signs = new Signposts();
        var path = Path.Combine(worldDirectory, "wegwijzers.json.gz");
        if (!File.Exists(path)) return signs;
        using var stream = new GZipStream(File.OpenRead(path), CompressionMode.Decompress);
        using var json = JsonDocument.Parse(stream);
        var root = json.RootElement;
        if (root.GetProperty("v").GetInt32() != 1) return signs;
        var names = root.GetProperty("names").EnumerateArray().Select(n => n.GetString()!).ToArray();
        foreach (var b in root.GetProperty("boards").EnumerateArray())
        {
            var panels = b[4].EnumerateArray().Select(p =>
            {
                var lines = new SignLine[(p.GetArrayLength() - 1) / 2];
                for (var i = 0; i < lines.Length; i++) lines[i] = new SignLine(names[p[1 + i * 2].GetInt32()], p[2 + i * 2].GetInt32() / 10.0);
                return new SignPanel(p[0].GetInt32(), lines);
            }).ToArray();
            var sign = new Signpost(b[0].GetInt32(), b[1].GetInt32() / 10.0, b[2].GetInt32() / 10.0, b[3].GetInt32() / 1000.0, panels);
            var key = (Cell(sign.X), Cell(sign.Y));
            if (!signs._grid.TryGetValue(key, out var list)) signs._grid[key] = list = [];
            list.Add(sign);
            signs.Count++;
        }
        return signs;
    }

    private static int Cell(double v) => (int)Math.Floor(v / CellM);

    public IEnumerable<Signpost> In(double x0, double y0, double x1, double y1)
    {
        for (var i = Cell(x0); i <= Cell(x1); i++)
        for (var j = Cell(y0); j <= Cell(y1); j++)
        {
            if (!_grid.TryGetValue((i, j), out var list)) continue;
            foreach (var sign in list)
                if (sign.X >= x0 && sign.X <= x1 && sign.Y >= y0 && sign.Y <= y1) yield return sign;
        }
    }
}

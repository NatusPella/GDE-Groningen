using System.Text.Json;

namespace Gde.Ui;

/// <summary>
/// A baked piece of furniture (interiorprops_data.js, CC0 from Quaternius): quantised triangles with a colour per corner,
/// fitted to the size of an item with its back at the local -z.
/// </summary>
public sealed class FurnitureModel
{
    /// <summary>x, y, z per corner, from 0 to 1 within the box.</summary>
    private readonly float[] _points;
    private readonly int[] _colours;
    private readonly float _width, _height, _depth;
    private readonly int _turn;

    public IReadOnlyList<int> Indices { get; }
    public int Count => _colours.Length;

    private FurnitureModel(float[] points, int[] colours, int[] indices, float width, float height, float depth)
    {
        (_points, _colours, Indices, _width, _height, _depth) = (points, colours, indices, width, height, depth);
        _turn = BackTurn();
    }

    public static Dictionary<string, FurnitureModel> Read(string json)
    {
        using var file = JsonDocument.Parse(json);
        var models = new Dictionary<string, FurnitureModel>();
        foreach (var entry in file.RootElement.EnumerateObject())
        {
            var e = entry.Value;
            int v = e.GetProperty("v").GetInt32(), t = e.GetProperty("t").GetInt32();
            var bytes = Convert.FromBase64String(e.GetProperty("data").GetString()!);
            var palette = e.GetProperty("palette").EnumerateArray().Select(c => c.GetInt32()).ToArray();
            var box = e.GetProperty("box").EnumerateArray().Select(c => c.GetSingle()).ToArray();
            var points = new float[v * 3];
            for (var i = 0; i < points.Length; i++) points[i] = BitConverter.ToUInt16(bytes, i * 2) / 65535f;
            var colourAt = v * 6;
            var colours = new int[v];
            for (var i = 0; i < v; i++) colours[i] = palette[Math.Min(bytes[colourAt + i], palette.Length - 1)];
            var indexAt = colourAt + v + v % 2;
            var indices = new int[t * 3];
            for (var i = 0; i < indices.Length; i++) indices[i] = BitConverter.ToUInt16(bytes, indexAt + i * 2);
            models[entry.Name] = new FurnitureModel(points, colours, indices, box[3], box[4], box[5]);
        }
        return models;
    }

    // quarter turns that bring the high side (the back of a chair, the head of a bed) to -z; a low symmetric piece
    // lies with its long side along x
    private int BackTurn()
    {
        double x = 0, z = 0;
        var high = 0;
        for (var i = 0; i < _colours.Length; i++)
        {
            if (_points[i * 3 + 1] < 0.75f) continue;
            x += _points[i * 3] - 0.5;
            z += _points[i * 3 + 2] - 0.5;
            high++;
        }
        if (high > 0) (x, z) = (x / high, z / high);
        if (Math.Max(Math.Abs(x), Math.Abs(z)) < 0.08) return _depth > _width ? 1 : 0;
        return Math.Abs(z) >= Math.Abs(x) ? (z < 0 ? 0 : 2) : x < 0 ? 3 : 1;
    }

    /// <summary>A corner in an item of this width, height and depth: (across, up, towards the front) and its colour.</summary>
    public (double A, double Y, double C, int Colour) Corner(int i, double width, double height, double depth)
    {
        double x = _points[i * 3] - 0.5, z = _points[i * 3 + 2] - 0.5;
        var (a, c) = _turn switch { 1 => (-z, x), 2 => (-x, -z), 3 => (z, -x), _ => (x, z) };
        return (a * width, _points[i * 3 + 1] * height, c * depth, _colours[i]);
    }
}

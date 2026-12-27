using System.Buffers.Binary;
using System.IO.Compression;
using System.Text.Json;

namespace Gde.Vehicles;

/// <summary>
/// The vehicles of the JavaScript game, baked by godot/tools/vehicle-bake/bake.mjs into one packed file. Without the
/// engine: a triangle is three corners in millimetre steps, a colour with alpha, a surface, a motion and a pivot.
/// </summary>
public sealed class ModelPack
{
    /// <param name="Rider">The two wheeler with someone on it.</param>
    /// <param name="Length">Metres of a rail carriage, else 0.</param>
    public sealed record Entry(int Near, int Far, int? Rider, int? RiderFar, float Wheel, float Length);

    /// <summary>One triangle; x left, y up, z forward, wound for the engine.</summary>
    public readonly ref struct Triangle(ReadOnlySpan<byte> data, ModelPack pack)
    {
        private readonly ReadOnlySpan<byte> _data = data;

        public (float X, float Y, float Z) Corner(int i) => (At(i * 6), At(i * 6 + 2), At(i * 6 + 4));
        public (byte R, byte G, byte B, byte A) Color => (_data[18], _data[19], _data[20], _data[21]);
        public int Surface => _data[22];
        public int Motion => _data[23];
        public (float X, float Y, float Z) Pivot => pack._pivots[BinaryPrimitives.ReadUInt16LittleEndian(_data[24..])];
        private float At(int offset) => BinaryPrimitives.ReadInt16LittleEndian(_data[offset..]) * pack._scale;
    }

    private const int Stride = 26;

    private readonly Dictionary<string, Entry> _models = [];
    private readonly (float, float, float)[] _pivots;
    private readonly int[] _offsets, _counts;
    private readonly byte[] _data;
    private readonly float _scale;

    public IReadOnlyDictionary<string, Entry> Models => _models;

    private ModelPack(byte[] data)
    {
        _data = data;
        var header = BinaryPrimitives.ReadInt32LittleEndian(data);
        using var json = JsonDocument.Parse(data.AsMemory(4, header));
        var root = json.RootElement;
        _scale = root.GetProperty("scale").GetSingle();
        _pivots = [.. root.GetProperty("pivots").EnumerateArray().Select(p => (p[0].GetSingle(), p[1].GetSingle(), p[2].GetSingle()))];
        _counts = [.. root.GetProperty("blobs").EnumerateArray().Select(n => n.GetInt32())];
        _offsets = new int[_counts.Length];
        for (int i = 0, at = 4 + header; i < _counts.Length; at += _counts[i] * Stride, i++) _offsets[i] = at;
        foreach (var model in root.GetProperty("models").EnumerateObject())
        {
            var m = model.Value;
            _models[model.Name] = new Entry(m.GetProperty("near").GetInt32(), m.GetProperty("far").GetInt32(),
                m.TryGetProperty("rider", out var rider) ? rider.GetInt32() : null,
                m.TryGetProperty("riderFar", out var riderFar) ? riderFar.GetInt32() : null, m.GetProperty("wheel").GetSingle(),
                m.TryGetProperty("length", out var length) ? length.GetSingle() : 0);
        }
    }

    public static ModelPack Read(Stream packed)
    {
        using var gzip = new GZipStream(packed, CompressionMode.Decompress);
        using var all = new MemoryStream();
        gzip.CopyTo(all);
        return new ModelPack(all.ToArray());
    }

    public int Triangles(int mesh) => _counts[mesh];

    public Triangle this[int mesh, int triangle] => new(_data.AsSpan(_offsets[mesh] + triangle * Stride, Stride), this);
}

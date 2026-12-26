using System.Numerics;
using System.Text.Json;

namespace Gde.Countryside;

public sealed record AnimalBone(string Name, int Parent, Vector3 Position, Quaternion Rotation, Vector3 Scale, Matrix4x4 Bind);

public enum TrackKind : byte { Rotation, Position, Scale }

public sealed record AnimalTrack(int Bone, TrackKind Kind, float[] Times, float[] Values);

public sealed record AnimalClip(float Length, AnimalTrack[] Tracks);

/// <summary>
/// A converted animal of game/models/dieren (written by scripts/dieren_converteer.mjs), ready for a skinned mesh: vertices
/// in mesh space, bind poses that map them into bone space, bones below one armature transform and an outer fit that turns
/// the nose to +X and puts the feet on the ground.
/// </summary>
public sealed class AnimalModel
{
    public required Vector3[] Positions { get; init; }
    /// <summary>sRGB 0xRRGGBB per vertex.</summary>
    public required int[] Colors { get; init; }
    public required int[] Bones4 { get; init; }
    public required float[] Weights4 { get; init; }
    /// <summary>Counter clockwise triangles.</summary>
    public required int[] Indices { get; init; }
    public required AnimalBone[] Bones { get; init; }
    public required Dictionary<string, AnimalClip> Clips { get; init; }
    public required Matrix4x4 Armature { get; init; }
    public required Matrix4x4 Fit { get; init; }

    public static AnimalModel Load(string path) => Parse(File.ReadAllBytes(path));

    public static AnimalModel Parse(byte[] json)
    {
        using var document = JsonDocument.Parse(json);
        var root = document.RootElement;
        var box = root.GetProperty("box");
        Vector3 min = Vector(box.GetProperty("min")), max = Vector(box.GetProperty("max"));
        var quantised = Numbers<short>(root, "position");
        var positions = new Vector3[quantised.Length / 3];
        for (var i = 0; i < positions.Length; i++)
        {
            var q = new Vector3(quantised[i * 3], quantised[i * 3 + 1], quantised[i * 3 + 2]);
            positions[i] = min + (q + new Vector3(32768)) / 65535f * (max - min);
        }
        var palette = root.GetProperty("palette").EnumerateArray().Select(c => c.GetInt32()).ToArray();
        var colors = root.GetProperty("material").GetBytesFromBase64().Select(m => palette[m]).ToArray();
        var indices = root.GetProperty("index32").GetBoolean()
            ? Numbers<int>(root, "index")
            : Numbers<ushort>(root, "index").Select(i => (int)i).ToArray();

        var inverses = Numbers<float>(root, "inverses");
        var meshBind = Matrix(root.GetProperty("bind").EnumerateArray().Select(v => v.GetSingle()).ToArray(), 0);
        var bones = root.GetProperty("bones").EnumerateArray().Select((b, i) => new AnimalBone(
            b.GetProperty("n").GetString()!, b.GetProperty("p").GetInt32(), Vector(b.GetProperty("t")), Rotation(b.GetProperty("q")),
            Vector(b.GetProperty("s")), meshBind * Matrix(inverses, i * 16))).ToArray();

        var clips = new Dictionary<string, AnimalClip>();
        foreach (var clip in root.GetProperty("clips").EnumerateObject())
        {
            var shared = clip.Value.TryGetProperty("t", out var t) ? Cast<float>(t.GetBytesFromBase64()) : null;
            var tracks = clip.Value.GetProperty("tracks").EnumerateArray().Select(track =>
            {
                var kind = track.GetProperty("k").GetString() switch { "q" => TrackKind.Rotation, "t" => TrackKind.Position, _ => TrackKind.Scale };
                var values = kind == TrackKind.Rotation
                    ? Cast<short>(track.GetProperty("v").GetBytesFromBase64()).Select(v => v / 32767f).ToArray()
                    : Cast<float>(track.GetProperty("v").GetBytesFromBase64());
                return new AnimalTrack(track.GetProperty("b").GetInt32(), kind,
                    track.TryGetProperty("t", out var own) ? Cast<float>(own.GetBytesFromBase64()) : shared!, values);
            }).ToArray();
            clips[clip.Name] = new AnimalClip(clip.Value.GetProperty("d").GetSingle(), tracks);
        }

        var armature = root.GetProperty("armature");
        var norm = root.GetProperty("norm");
        var scale = norm.GetProperty("scale").GetSingle();
        var hoog = norm.TryGetProperty("hoog", out var h) ? h.GetSingle() : 1;
        var breed = norm.TryGetProperty("breed", out var w) ? w.GetSingle() : 1;
        return new AnimalModel
        {
            Positions = positions,
            Colors = colors,
            Bones4 = root.GetProperty("skinIndex").GetBytesFromBase64().Select(b => (int)b).ToArray(),
            Weights4 = root.GetProperty("skinWeight").GetBytesFromBase64().Select(b => b / 255f).ToArray(),
            Indices = indices,
            Bones = bones,
            Clips = clips,
            Armature = Compose(Vector(armature.GetProperty("t")), Rotation(armature.GetProperty("q")), Vector(armature.GetProperty("s"))),
            Fit = Matrix4x4.CreateFromAxisAngle(Vector3.UnitY, norm.GetProperty("rotY").GetSingle())
                * Matrix4x4.CreateScale(scale, scale * hoog, scale * breed) * Matrix4x4.CreateTranslation(0, norm.GetProperty("y").GetSingle(), 0),
        };
    }

    /// <summary>The vertices in the standing pose, fitted: for far away herds drawn without a skeleton.</summary>
    public Vector3[] RestPose()
    {
        var global = new Matrix4x4[Bones.Length];
        var done = new bool[Bones.Length];
        Matrix4x4 Global(int i)
        {
            if (done[i]) return global[i];
            var b = Bones[i];
            var local = Compose(b.Position, b.Rotation, b.Scale);
            (global[i], done[i]) = (local * (b.Parent < 0 ? Matrix4x4.Identity : Global(b.Parent)), true);
            return global[i];
        }
        var skin = new Matrix4x4[Bones.Length];
        for (var i = 0; i < Bones.Length; i++) skin[i] = Bones[i].Bind * Global(i) * Armature * Fit;
        var posed = new Vector3[Positions.Length];
        for (var v = 0; v < Positions.Length; v++)
        for (var k = 0; k < 4; k++)
            if (Weights4[v * 4 + k] > 0)
                posed[v] += Vector3.Transform(Positions[v], skin[Bones4[v * 4 + k]]) * Weights4[v * 4 + k];
        return posed;
    }

    // row vectors, as System.Numerics: scale, then rotate, then move
    private static Matrix4x4 Compose(Vector3 t, Quaternion q, Vector3 s) =>
        Matrix4x4.CreateScale(s) * Matrix4x4.CreateFromQuaternion(q) * Matrix4x4.CreateTranslation(t);

    // three.js stores column-major for column vectors, which is the same order as row-major for row vectors
    private static Matrix4x4 Matrix(float[] m, int o) => new(
        m[o], m[o + 1], m[o + 2], m[o + 3], m[o + 4], m[o + 5], m[o + 6], m[o + 7],
        m[o + 8], m[o + 9], m[o + 10], m[o + 11], m[o + 12], m[o + 13], m[o + 14], m[o + 15]);

    private static Vector3 Vector(JsonElement e) => new(e[0].GetSingle(), e[1].GetSingle(), e[2].GetSingle());
    private static Quaternion Rotation(JsonElement e) => new(e[0].GetSingle(), e[1].GetSingle(), e[2].GetSingle(), e[3].GetSingle());
    private static T[] Numbers<T>(JsonElement root, string name) where T : unmanaged => Cast<T>(root.GetProperty(name).GetBytesFromBase64());
    private static T[] Cast<T>(byte[] bytes) where T : unmanaged => System.Runtime.InteropServices.MemoryMarshal.Cast<byte, T>(bytes).ToArray();
}

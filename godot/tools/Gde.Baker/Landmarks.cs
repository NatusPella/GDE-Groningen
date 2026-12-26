using System.Numerics;
using System.Text.Json;
using Gde.World;

namespace Gde.Baker;

/// <summary>The triangles of a GLB model, normalised to a height, standing on (0, 0, 0). Positions, normals and material colours only.</summary>
internal sealed class Model
{
    public List<(Vector3 A, Vector3 B, Vector3 C, Vector3 Normal, uint Color)> Triangles { get; } = [];

    public static Model? Load(string path, float height)
    {
        if (!File.Exists(path)) return null;
        var bytes = File.ReadAllBytes(path);
        var jsonLength = BitConverter.ToInt32(bytes, 12);
        using var json = JsonDocument.Parse(bytes.AsMemory(20, jsonLength));
        var root = json.RootElement;
        var binary = 20 + jsonLength + 8;
        var accessors = root.GetProperty("accessors");
        var views = root.GetProperty("bufferViews");
        var nodes = root.GetProperty("nodes");
        var model = new Model();

        static int Int(JsonElement e, string name, int fallback) => e.TryGetProperty(name, out var v) ? v.GetInt32() : fallback;
        static float[] Floats(JsonElement e, string name, float[] fallback) => e.TryGetProperty(name, out var v) ? v.EnumerateArray().Select(x => x.GetSingle()).ToArray() : fallback;

        int Start(JsonElement accessor) => binary + Int(views[accessor.GetProperty("bufferView").GetInt32()], "byteOffset", 0) + Int(accessor, "byteOffset", 0);

        Vector3[] Vectors(int id)
        {
            var a = accessors[id];
            var view = views[a.GetProperty("bufferView").GetInt32()];
            var (start, stride) = (Start(a), Int(view, "byteStride", 12));
            var result = new Vector3[a.GetProperty("count").GetInt32()];
            for (var i = 0; i < result.Length; i++)
            {
                var p = start + i * stride;
                result[i] = new(BitConverter.ToSingle(bytes, p), BitConverter.ToSingle(bytes, p + 4), BitConverter.ToSingle(bytes, p + 8));
            }
            return result;
        }

        int[] Ints(int id)
        {
            var a = accessors[id];
            var (start, type) = (Start(a), a.GetProperty("componentType").GetInt32());
            var result = new int[a.GetProperty("count").GetInt32()];
            for (var i = 0; i < result.Length; i++)
                result[i] = type switch { 5121 => bytes[start + i], 5123 => BitConverter.ToUInt16(bytes, start + 2 * i), _ => BitConverter.ToInt32(bytes, start + 4 * i) };
            return result;
        }

        uint Colour(JsonElement primitive)
        {
            var factor = new float[] { 0.6f, 0.6f, 0.6f };
            if (primitive.TryGetProperty("material", out var m) && root.GetProperty("materials")[m.GetInt32()].TryGetProperty("pbrMetallicRoughness", out var pbr))
                factor = Floats(pbr, "baseColorFactor", factor);
            // glTF colour factors are linear, vertex colours are sRGB
            int Srgb(float c) => (int)Math.Clamp(MathF.Pow(c, 1 / 2.2f) * 255, 0, 255);
            return Style.Rgb((Srgb(factor[0]) << 16) | (Srgb(factor[1]) << 8) | Srgb(factor[2]));
        }

        void Node(int id, Matrix4x4 parent)
        {
            var node = nodes[id];
            Matrix4x4 local;
            if (node.TryGetProperty("matrix", out _))
            {
                var m = Floats(node, "matrix", []);
                local = new Matrix4x4(m[0], m[1], m[2], m[3], m[4], m[5], m[6], m[7], m[8], m[9], m[10], m[11], m[12], m[13], m[14], m[15]);
            }
            else
            {
                float[] t = Floats(node, "translation", [0, 0, 0]), r = Floats(node, "rotation", [0, 0, 0, 1]), s = Floats(node, "scale", [1, 1, 1]);
                local = Matrix4x4.CreateScale(s[0], s[1], s[2]) * Matrix4x4.CreateFromQuaternion(new(r[0], r[1], r[2], r[3])) * Matrix4x4.CreateTranslation(t[0], t[1], t[2]);
            }
            var world = local * parent;
            if (node.TryGetProperty("mesh", out var mesh))
                foreach (var primitive in root.GetProperty("meshes")[mesh.GetInt32()].GetProperty("primitives").EnumerateArray())
                {
                    var positions = Vectors(primitive.GetProperty("attributes").GetProperty("POSITION").GetInt32());
                    var indices = primitive.TryGetProperty("indices", out var ix) ? Ints(ix.GetInt32()) : Enumerable.Range(0, positions.Length).ToArray();
                    var colour = Colour(primitive);
                    for (var i = 0; i + 2 < indices.Length; i += 3)
                    {
                        var a = Vector3.Transform(positions[indices[i]], world);
                        var b = Vector3.Transform(positions[indices[i + 1]], world);
                        var c = Vector3.Transform(positions[indices[i + 2]], world);
                        var n = Vector3.Cross(b - a, c - a);
                        if (n.LengthSquared() < 1e-10f) continue;
                        // glTF fronts are counter-clockwise, so this cross product points outward
                        n = Vector3.Normalize(world.GetDeterminant() < 0 ? -n : n);
                        model.Triangles.Add((a, b, c, n, colour));
                    }
                }
            if (node.TryGetProperty("children", out var children))
                foreach (var child in children.EnumerateArray()) Node(child.GetInt32(), world);
        }

        foreach (var id in root.GetProperty("scenes")[Int(root, "scene", 0)].GetProperty("nodes").EnumerateArray()) Node(id.GetInt32(), Matrix4x4.Identity);
        if (model.Triangles.Count == 0) return null;

        Vector3 min = new(float.MaxValue), max = new(float.MinValue);
        foreach (var (a, b, c, _, _) in model.Triangles)
        {
            min = Vector3.Min(min, Vector3.Min(a, Vector3.Min(b, c)));
            max = Vector3.Max(max, Vector3.Max(a, Vector3.Max(b, c)));
        }
        var scale = height / (max.Y - min.Y);
        var foot = new Vector3((min.X + max.X) / 2, min.Y, (min.Z + max.Z) / 2);
        for (var i = 0; i < model.Triangles.Count; i++)
        {
            var (a, b, c, n, colour) = model.Triangles[i];
            model.Triangles[i] = ((a - foot) * scale, (b - foot) * scale, (c - foot) * scale, n, colour);
        }
        return model;
    }
}

internal sealed partial class TileBaker
{
    /// <summary>Extras for named buildings. True when the building is replaced completely.</summary>
    private bool Landmark(string name, Look look, List<Vector2> ring, Vector2 centre, float ground, ref float eave, ref float ridge)
    {
        var (min, max) = Bounds(ring);
        var box = (min + max) / 2;
        var cell = Cell(centre);
        var (axis, _) = RidgeAxis(ring, null);
        if (name == "Martinitoren" && tower is not null)
        {
            var near = Mesh(cell, MeshKind.BuildingNear);
            var far = Mesh(cell, MeshKind.BuildingFar);
            foreach (var (a, b, c, n, colour) in tower.Triangles)
            {
                var at = Geometry.At(box, ground);
                Geometry.Triangle(near, at + a, at + b, at + c, n, colour);
                Geometry.Triangle(far, at + a, at + b, at + c, n, colour);
                Geometry.Triangle(_far, at + a, at + b, at + c, n, colour);
            }
            var solid = Mesh(cell, MeshKind.Collision);
            for (var i = 0; i < ring.Count; i++)
            {
                var (a, b) = (ring[i], ring[(i + 1) % ring.Count]);
                Geometry.Wall(solid, a, b, ground, ground, ground + 12, ground + 12, Vector2.Normalize(new Vector2((b - a).Y, -(b - a).X)), 0);
            }
            return true;
        }
        if (name == "Der Aa-kerk")
        {
            // the data gives the tower's height to the whole footprint: a lower nave, and the tower on the west end
            (eave, ridge) = (16, 26);
            var west = ring.MinBy(p => p.X);
            var at = new Vector2(west.X + 6, box.Y);
            var stone = Style.Rgb(0x8f4634, Surface.Brickwork);
            var yaw = MathF.Atan2(axis.Y, axis.X);
            foreach (var mesh in new[] { Mesh(cell, MeshKind.BuildingNear), Mesh(cell, MeshKind.BuildingFar), _far })
            {
                Geometry.Box(mesh, at, ground, ground + 46, 5, 5, yaw, stone);
                Geometry.Box(mesh, at, ground + 46, ground + 58, 3.4f, 3.4f, yaw, Style.Rgb(0xc9b99a));
                Spire(mesh, at, ground + 58, ground + 73, 3.4f, Style.Rgb(0x4c6a58));
            }
        }
        if (name == "Forum Groningen")
        {
            // pale natural stone with irregular openings
            var cell2 = Mesh(cell, MeshKind.Detail);
            Geometry.Box(cell2, centre, ground + eave, ground + eave + 1, 6, 6, MathF.Atan2(axis.Y, axis.X), Style.Rgb(0xc8b698));
        }
        if (name == "Euroborg")
        {
            var near = Mesh(cell, MeshKind.BuildingNear);
            for (var i = 0; i < ring.Count; i++)
                Geometry.Wall(near, ring[i], ring[(i + 1) % ring.Count], ground + eave, ground + eave, ground + eave + 3, ground + eave + 3,
                    Vector2.Normalize((ring[i] + ring[(i + 1) % ring.Count]) / 2 - centre), Style.Rgb(0x2f6b3c));
        }
        return false;
    }

    private static void Spire(BakedMesh mesh, Vector2 centre, float bottom, float top, float half, uint color)
    {
        Span<Vector2> ring = [centre + new Vector2(-half, -half), centre + new Vector2(half, -half), centre + new Vector2(half, half), centre + new Vector2(-half, half)];
        for (var i = 0; i < 4; i++) Geometry.Slope(mesh, Geometry.At(ring[i], bottom), Geometry.At(ring[(i + 1) % 4], bottom), Geometry.At(centre, top), color);
    }
}

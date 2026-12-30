using Gde.Vehicles;
using Godot;

namespace Gde.Game.VehicleModels;

/// <summary>A baked model of the pack as mesh data, without the engine.</summary>
internal static class PackMesh
{
    public static MeshData Unpack(ModelPack pack, int index, float wheel, bool lit = false)
    {
        var data = new MeshData { WheelRadius = wheel };
        for (var t = 0; t < pack.Triangles(index); t++)
        {
            var triangle = pack[index, t];
            var (x0, y0, z0) = triangle.Corner(0);
            var (x1, y1, z1) = triangle.Corner(1);
            var (x2, y2, z2) = triangle.Corner(2);
            Vector3 a = new(x0, y0, z0), b = new(x1, y1, z1), c = new(x2, y2, z2);
            // wound clockwise, so the front is on the side of (c - a) x (b - a)
            var normal = (c - a).Cross(b - a);
            if (normal.LengthSquared() < 1e-14f) continue;
            normal = normal.Normalized();
            var (r, g, bl, alpha) = triangle.Color;
            // lit windows are opaque: what has a see-through colour goes to the glass shader
            // but for the windscreen of a cab (cover 0.4 in the bake): the driver sits behind it
            var window = lit && triangle.Surface == 2 && alpha > 110;
            var color = Color.Color8(r, g, bl, window ? byte.MaxValue : alpha);
            var (px, py, pz) = triangle.Pivot;
            // surface 2 is glass, 9 a lit window
            var uv = new Vector2((window ? 9 : triangle.Surface) + 32 * triangle.Motion, px);
            var uv2 = new Vector2(py, pz);
            foreach (var v in (ReadOnlySpan<Vector3>)[a, b, c])
            {
                data.Vertices.Add(v);
                data.Normals.Add(normal);
                data.Colors.Add(color);
                data.Uv.Add(uv);
                data.Uv2.Add(uv2);
            }
        }
        return data;
    }
}

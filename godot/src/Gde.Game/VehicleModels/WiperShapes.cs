using Gde.Vehicles;
using Godot;

namespace Gde.Game.VehicleModels;

/// <summary>
/// Two wipers on the windscreen of a model, found in its own glass: the panes that face forward. They are turned about the
/// normal of the screen by the shader (vehicle_vertex.gdshaderinc), and the glass is told what they keep clear of drops.
/// </summary>
internal static class WiperShapes
{
    private static readonly Color Rubber = new(0.04f, 0.04f, 0.05f);

    public static bool Carries(VehicleSpec spec) =>
        spec.Family is VehicleFamily.Car or VehicleFamily.Truck or VehicleFamily.Bus or VehicleFamily.Tractor or VehicleFamily.Boat
        && spec.Id != "quad";

    public static void Add(MeshData data)
    {
        // the panes that look ahead, by the plane they lie in; the largest of those far enough forward is the windscreen
        var planes = new Dictionary<(int, int), (float Area, List<int> Triangles)>();
        for (var i = 0; i + 2 < data.Vertices.Count; i += 3)
        {
            var n = data.Normals[i];
            if (data.Colors[i].A >= 0.99f || n.Z < 0.3f || Mathf.Abs(n.X) > 0.3f || (int)(data.Uv[i].X + 0.5f) / 32 % 16 != 0) continue;
            var key = (Mathf.RoundToInt(n.Y * 6), Mathf.RoundToInt(n.Dot(data.Vertices[i]) * 5));
            var (area, list) = planes.TryGetValue(key, out var known) ? known : (0f, []);
            list.Add(i);
            planes[key] = (area + (data.Vertices[i + 1] - data.Vertices[i]).Cross(data.Vertices[i + 2] - data.Vertices[i]).Length() / 2, list);
        }
        if (planes.Count == 0) return;
        var screen = planes.Values.MaxBy(p => p.Area);
        var (low, high) = (new Vector3(float.MaxValue, float.MaxValue, float.MaxValue), new Vector3(float.MinValue, float.MinValue, float.MinValue));
        var normal = data.Normals[screen.Triangles[0]];
        foreach (var t in screen.Triangles)
            for (var k = 0; k < 3; k++) (low, high) = (low.Min(data.Vertices[t + k]), high.Max(data.Vertices[t + k]));
        float width = high.X - low.X, slant = new Vector2(high.Y - low.Y, high.Z - low.Z).Length();
        if (width < 0.6f || slant < 0.2f) return;
        var length = Mathf.Min(width * 0.44f, slant * 0.95f);
        // up the screen, and the point at its foot
        var up = (Vector3.Up - normal * normal.Y).Normalized();
        var foot = new Vector3(0, low.Y, high.Z) + up * 0.04f + normal * 0.018f;
        var centre = (low.X + high.X) / 2;
        var first = new Vector3(low.X + width * 0.07f, foot.Y, foot.Z);
        var second = new Vector3(centre + width * 0.01f, foot.Y, foot.Z);
        // what they wipe, on the glass itself: the pivot in the numbers the rotating parts use too, the length in the fraction
        foreach (var t in screen.Triangles)
            for (var k = 0; k < 3; k++)
            {
                var surface = (int)(data.Uv[t + k].X + 0.5f) % 32;
                data.Uv[t + k] = new Vector2(surface + 32 * (int)Motion.WipedGlass + Mathf.Min(length, 3.9f) / 8, first.X);
                data.Uv2[t + k] = new Vector2(first.Y, first.Z);
            }
        var b = new MeshBuilder(false);
        foreach (var pivot in (ReadOnlySpan<Vector3>)[first, second])
        {
            b.Spin(Motion.Wiper, pivot);
            // the arm and the blade, both lying along the foot of the screen when parked; seen from inside too
            Strip(b, pivot, Vector3.Right, up, normal, 0, length, 0.018f);
            Strip(b, pivot + up * 0.025f, Vector3.Right, up, normal, length * 0.3f, length, 0.024f);
        }
        data.Vertices.AddRange(b.Data.Vertices);
        data.Normals.AddRange(b.Data.Normals);
        data.Colors.AddRange(b.Data.Colors);
        data.Uv.AddRange(b.Data.Uv);
        data.Uv2.AddRange(b.Data.Uv2);
    }

    private static void Strip(MeshBuilder b, Vector3 pivot, Vector3 along, Vector3 up, Vector3 normal, float from, float to, float thick)
    {
        Vector3 a = pivot + along * from, c = pivot + along * to;
        b.Quad(a, c, c + up * thick, a + up * thick, normal, Rubber);
        b.Quad(a, c, c + up * thick, a + up * thick, -normal, Rubber);
    }
}

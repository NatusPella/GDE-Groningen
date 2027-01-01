using System.Text.Json;
using System.Text.Json.Nodes;

namespace Gde.Baker;

/// <summary>
/// The wind turbines, pylons and high voltage lines of the province (farprops.js, their shapes of countrymodels.js), and the
/// rotors the game turns (rotors.json).
/// </summary>
internal sealed partial class DetailParts
{
    private const double TurbineHub = 85, WindYaw = -Math.PI / 4;
    private static readonly double[][] PylonArms = [[32, 6.8], [40, 5.4]];

    // linear colours in bytes, as the models keep them (the world palette over the hex colour in the comment)
    private static readonly byte[] Mast = [210, 210, 196], /* e8eae8 */ Foot = [85, 90, 79], /* 9aa09a */ Door = [38, 41, 37], /* 6a706c */
        Vent = [67, 69, 62], /* 8a8e8a */ Blade = [222, 222, 208], /* eef0ee */ Steel = [68, 71, 72], /* 8a9096 */
        Insulator = [127, 134, 131], /* b8c0c4 */ Cable = [7, 10, 12]; /* 34373a */

    private string? _rotors;

    /// <summary>A model of the countryside: nine floats and one colour per triangle (pixelart3d.js GeoBuilder).</summary>
    private sealed class Model
    {
        public readonly List<float> Positions = [];
        public readonly List<byte[]> Colours = [];

        private void Triangle(in P a, in P b, in P c, byte[] colour)
        {
            foreach (var p in (ReadOnlySpan<P>)[a, b, c]) Positions.AddRange([(float)p.X, (float)p.Up, (float)p.Y]);
            Colours.Add(colour);
        }

        public void Add(Shape shape, in Matrix at, byte[] colour)
        {
            for (var i = 0; i + 2 < shape.Indices.Length; i += 3)
                Triangle(at.Apply(shape.Positions, shape.Indices[i]), at.Apply(shape.Positions, shape.Indices[i + 1]),
                    at.Apply(shape.Positions, shape.Indices[i + 2]), colour);
        }

        public void Box(double x, double y, double z, double sx, double sy, double sz, byte[] colour) =>
            Add(DetailParts.Box(1, 1, 1), Matrix.Place(x, y, z, 0, sx, sy, sz), colour);

        // the face turned to the direction out
        public void QuadOut(double[] a, double[] b, double[] c, double[] d, double[] out_, byte[] colour)
        {
            double ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
            double vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
            double nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
            if (nx * out_[0] + ny * out_[1] + nz * out_[2] < 0) (b, d) = (d, b);
            P At(double[] p) => new(p[0], p[1], p[2]);
            Triangle(At(a), At(b), At(c), colour);
            Triangle(At(a), At(c), At(d), colour);
        }

        public Shape Shape => new([.. Positions], Enumerable.Range(0, Positions.Count / 3).ToArray());
    }

    // applyMatrix4 on a geometry: the corners are floats again afterwards
    private static Shape Moved(Shape shape, in Matrix by)
    {
        var positions = new float[shape.Positions.Length];
        for (var i = 0; i < positions.Length / 3; i++)
        {
            var p = by.Apply(shape.Positions, i);
            (positions[3 * i], positions[3 * i + 1], positions[3 * i + 2]) = ((float)p.X, (float)p.Up, (float)p.Y);
        }
        return shape with { Positions = positions };
    }

    private static Matrix TurnZ(double angle)
    {
        double c = Math.Cos(angle), s = Math.Sin(angle);
        return new(c, s, 0, -s, c, 0, 0, 0, 1, 0, 0, 0);
    }

    private static Matrix TurnX(double angle)
    {
        double c = Math.Cos(angle), s = Math.Sin(angle);
        return new(1, 0, 0, 0, c, s, 0, -s, c, 0, 0, 0);
    }

    // pixelart3d.js tubeGeometry: an open cylinder from a to b
    private static Shape Tube(double[] a, double[] b, double ra, double rb, int sides)
    {
        double dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
        var length = Math.Sqrt(dx * dx + dy * dy + dz * dz);
        if (length == 0) length = 0.001;
        var shape = Cylinder(rb, ra, length, sides, open: true);
        var norm = Math.Sqrt(dx * dx + dy * dy + dz * dz);
        var inverse = 1 / (norm != 0 ? norm : 1);
        double tx = dx * inverse, ty = dy * inverse, tz = dz * inverse;
        // Quaternion.setFromUnitVectors from the up axis
        double x, y, z, w, r = ty + 1;
        if (r < Math.Pow(2, -52)) (x, y, z, w) = (0, -0.0, 1, 0);
        else (x, y, z, w) = (tz, 0, -tx, r);
        var (qx, qy, qz, qw) = Normalised(x, y, z, w);
        return Moved(shape, Matrix.Compose((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, qx, qy, qz, qw, 1, 1, 1));
    }

    private static (double, double, double, double) Normalised(double x, double y, double z, double w)
    {
        var length = Math.Sqrt(x * x + y * y + z * z + w * w);
        if (length == 0) return (0, 0, 0, 1);
        var inverse = 1 / length;
        return (x * inverse, y * inverse, z * inverse, w * inverse);
    }

    private static Model TurbineTower()
    {
        var m = new Model();
        m.Add(Cylinder(1.25, 2.2, TurbineHub - 1.5, 12, open: true), Matrix.Place(0, (TurbineHub - 1.5) / 2, 0), Mast);
        m.Add(Cylinder(2.25, 2.3, 1.2, 12), Matrix.Place(0, 0.6, 0), Foot);
        m.Box(-2.25, 1.4, 0, 0.12, 2.2, 1.0, Door);
        m.Add(Moved(Cylinder(1.7, 1.9, 10.2, 8), TurnZ(Math.PI / 2)), Matrix.Place(1.9, TurbineHub + 0.4, 0), Mast);
        m.Box(6.9, TurbineHub + 2.0, 0, 0.8, 0.6, 1.2, Vent);
        return m;
    }

    private static Model TurbineRotor()
    {
        var m = new Model();
        m.Add(Moved(Cylinder(0, 1.6, 3.2, 10), TurnZ(Math.PI / 2)), Matrix.Place(-1.6, 0, 0), Blade);
        const double length = 48, root = 1.8, tip = 0.35;
        for (var k = 0; k < 3; k++)
        {
            var blade = new Model();
            blade.QuadOut([0, 1.2, -root], [0, 1.2, root * 0.6], [0.05, length, tip * 0.5], [0.05, length, -tip], [-1, 0, 0], Blade);
            blade.QuadOut([0.35, 1.2, -root], [0.05, length, -tip], [0.05, length, tip * 0.5], [0.35, 1.2, root * 0.6], [1, 0, 0], Blade);
            blade.QuadOut([0, 1.2, root * 0.6], [0.35, 1.2, root * 0.6], [0.05, length, tip * 0.5], [0.05, length, tip * 0.5], [0, 0, 1], Blade);
            m.Add(blade.Shape, TurnX((double)k / 3 * Math.PI * 2), Blade);
        }
        return m;
    }

    private static Model Pylon()
    {
        var m = new Model();
        var identity = Matrix.Place(0, 0, 0);
        void Strut(double[] a, double[] b, double ra, double rb, int sides) => m.Add(Tube(a, b, ra, rb, sides), identity, Steel);
        static double Half(double y) => y < 30 ? 3.8 - y / 30 * 2.8 : 1.0;
        foreach (var (sx, sz) in (ReadOnlySpan<(int, int)>)[(-1, -1), (1, -1), (1, 1), (-1, 1)])
        {
            Strut([sx * 3.8, 0, sz * 3.8], [sx * 1.0, 30, sz * 1.0], 0.14, 0.1, 4);
            Strut([sx * 1.0, 30, sz * 1.0], [sx * 0.7, 44, sz * 0.7], 0.1, 0.08, 4);
        }
        for (double y = 4; y < 30; y += 6.5)
        {
            double w0 = Half(y), w1 = Half(y + 6.5);
            foreach (var s in (ReadOnlySpan<int>)[-1, 1])
            {
                Strut([-w0, y, s * w0], [w1, y + 6.5, s * w1], 0.05, 0.05, 3);
                Strut([s * w0, y, -w0], [s * w1, y + 6.5, w1], 0.05, 0.05, 3);
            }
        }
        foreach (var arm in PylonArms)
        {
            double y = arm[0], half = arm[1];
            m.Box(0, y, 0, 1.2, 0.35, half * 2 + 0.4, Steel);
            Strut([0, y + 2.5, 0.8], [0, y, half], 0.06, 0.06, 3);
            Strut([0, y + 2.5, -0.8], [0, y, -half], 0.06, 0.06, 3);
            foreach (var s in (ReadOnlySpan<int>)[-1, 1]) m.Box(0, y - 1.1, s * half, 0.14, 2.0, 0.14, Insulator);
        }
        m.Add(Cylinder(0, 0.7, 3, 4), Matrix.Place(0, 45.5, 0), Steel);
        return m;
    }

    // Matrix4.decompose (no mirrored matrices here)
    private static (double X, double Y, double Z, double W, double Sx, double Sy, double Sz) Decompose(in Matrix m)
    {
        var sx = Math.Sqrt(m.E0 * m.E0 + m.E1 * m.E1 + m.E2 * m.E2);
        var sy = Math.Sqrt(m.E4 * m.E4 + m.E5 * m.E5 + m.E6 * m.E6);
        var sz = Math.Sqrt(m.E8 * m.E8 + m.E9 * m.E9 + m.E10 * m.E10);
        double ix = 1 / sx, iy = 1 / sy, iz = 1 / sz;
        double m11 = m.E0 * ix, m21 = m.E1 * ix, m31 = m.E2 * ix;
        double m12 = m.E4 * iy, m22 = m.E5 * iy, m32 = m.E6 * iy;
        double m13 = m.E8 * iz, m23 = m.E9 * iz, m33 = m.E10 * iz;
        var trace = m11 + m22 + m33;
        if (trace > 0)
        {
            var s = 0.5 / Math.Sqrt(trace + 1.0);
            return ((m32 - m23) * s, (m13 - m31) * s, (m21 - m12) * s, 0.25 / s, sx, sy, sz);
        }
        if (m11 > m22 && m11 > m33)
        {
            var s = 2.0 * Math.Sqrt(1.0 + m11 - m22 - m33);
            return (0.25 * s, (m12 + m21) / s, (m13 + m31) / s, (m32 - m23) / s, sx, sy, sz);
        }
        if (m22 > m33)
        {
            var s = 2.0 * Math.Sqrt(1.0 + m22 - m11 - m33);
            return ((m12 + m21) / s, 0.25 * s, (m23 + m32) / s, (m13 - m31) / s, sx, sy, sz);
        }
        var t = 2.0 * Math.Sqrt(1.0 + m33 - m11 - m22);
        return ((m13 + m31) / t, (m23 + m32) / t, 0.25 * t, (m21 - m12) / t, sx, sy, sz);
    }

    private void Instanced(Model model, List<Matrix> places)
    {
        foreach (var place in places)
        {
            var d = Decompose(place);
            var at = Matrix.Compose(place.E12, place.E13, place.E14, d.X, d.Y, d.Z, d.W, d.Sx, d.Sy, d.Sz);
            for (var i = 0; i < model.Colours.Count; i++)
            {
                var c = model.Colours[i];
                Triangle(Near, OnGround, Corner(model, at, 3 * i), Corner(model, at, 3 * i + 1), Corner(model, at, 3 * i + 2),
                    Packed(c[0] / 255.0, c[1] / 255.0, c[2] / 255.0));
            }
        }

        static P Corner(Model model, in Matrix at, int i)
        {
            double x = model.Positions[3 * i], y = model.Positions[3 * i + 1], z = model.Positions[3 * i + 2];
            return new(at.E0 * x + at.E4 * y + at.E8 * z + at.E12, at.E1 * x + at.E5 * y + at.E9 * z + at.E13, at.E2 * x + at.E6 * y + at.E10 * z + at.E14);
        }
    }

    // the map can have a small turbine a few metres off, through the roof of the barn beside it: move it to free ground
    private static (double X, double Y) Clear(DetailMap map, double x, double y, double room)
    {
        map.Block((int)Math.Floor((x - GridX0) / TileM), (int)Math.Floor((y - GridY0) / TileM), 1);
        for (var reach = 0.0; reach <= 40; reach += 2)
            for (var k = 0; k < (reach == 0 ? 1 : 12); k++)
            {
                double px = x + Math.Cos(k * Math.PI / 6) * reach, py = y + Math.Sin(k * Math.PI / 6) * reach;
                if (!map.InBuilding(px, py, room) && !map.InWater(px, py)) return (px, py);
            }
        return (x, y);
    }

    private void FarProps(DetailMap map, string jsWorld)
    {
        using var index = Json(Path.Combine(jsWorld, "index-provincie.json"));
        if (!index.RootElement.GetProperty("global").TryGetProperty("landFile", out var name)) return;
        using var land = Json(Path.Combine(jsWorld, name.GetString()!));
        static List<double[]> Rows(JsonElement root, string key) => root.TryGetProperty(key, out var list) && list.ValueKind == JsonValueKind.Array
            ? list.EnumerateArray().Select(r => r.EnumerateArray().Select(n => n.GetDouble()).ToArray()).ToList() : [];
        var turbines = Rows(land.RootElement, "turbines");
        var pylons = Rows(land.RootElement, "pylons");
        _sources["turbines"] = turbines.Count;
        _sources["pylons"] = pylons.Count;
        if (!Wanted("farprops")) return;

        static (double X, double Y) Turned(double x, double z, double angle)
        {
            double c = Math.Cos(angle), s = Math.Sin(angle);
            return (x * c - z * s, x * s + z * c);
        }
        List<Matrix> towers = [], rotors = [], masts = [], wires = [];
        foreach (var t in turbines)
        {
            double x = t[0], y = t[1], s = t[2] / TurbineHub;
            (x, y) = Clear(map, x, y, 2.3 * s + 1.5);
            towers.Add(Matrix.Place(x, -0.05, y, -WindYaw, s, s, s));
            var (ax, ay) = Turned(-3.4 * s, 0, WindYaw);
            rotors.Add(Matrix.Place(x + ax, (TurbineHub + 0.4) * s, y + ay, -WindYaw, s, s, s));
        }
        foreach (var p in pylons) masts.Add(Matrix.Place(p[0], -0.05, p[1], -p[2]));
        void Span(double[] a, double[] b)
        {
            double dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
            var length = Math.Sqrt(dx * dx + dy * dy + dz * dz);
            var inverse = 1 / (length != 0 ? length : 1);
            double tx = dx * inverse, ty = dy * inverse, tz = dz * inverse;
            // Quaternion.setFromUnitVectors from the x axis
            double x, y, z, w, r = tx + 1;
            if (r < Math.Pow(2, -52)) (x, y, z, w) = (-0.0, 1, 0, 0);
            else (x, y, z, w) = (0, -tz, ty, r);
            var (qx, qy, qz, qw) = Normalised(x, y, z, w);
            wires.Add(Matrix.Compose((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, qx, qy, qz, qw, length, 1, 1));
        }
        foreach (var pair in Rows(land.RootElement, "spans"))
        {
            double[] a = pylons[(int)pair[0]], b = pylons[(int)pair[1]];
            // the arms lie across the line: each tower's own yaw is its line's direction
            foreach (var arm in PylonArms)
                foreach (var s in (ReadOnlySpan<int>)[-1, 1])
                {
                    double h = arm[0], half = arm[1];
                    var (ax, ay) = Turned(0, s * half, a[2]);
                    var (bx, by) = Turned(0, s * half, b[2]);
                    double[] from = [a[0] + ax, h - 2.1, a[1] + ay], to = [b[0] + bx, h - 2.1, b[1] + by];
                    double[] mid = [(from[0] + to[0]) / 2, h - 2.1 - 5.5, (from[2] + to[2]) / 2];
                    double[] q1 = [(from[0] * 3 + to[0]) / 4, h - 2.1 - 4.1, (from[2] * 3 + to[2]) / 4];
                    double[] q3 = [(from[0] + to[0] * 3) / 4, h - 2.1 - 4.1, (from[2] + to[2] * 3) / 4];
                    Span(from, q1);
                    Span(q1, mid);
                    Span(mid, q3);
                    Span(q3, to);
                }
        }

        var wire = new Model();
        wire.Box(0, 0, 0, 1, 0.07, 0.07, Cable);
        if (turbines.Count > 0)
        {
            Instanced(TurbineTower(), towers);
            Counts["turbines"] = towers.Count;
        }
        if (masts.Count > 0)
        {
            Instanced(Pylon(), masts);
            Counts["pylons"] = masts.Count;
        }
        if (wires.Count > 0)
        {
            Instanced(wire, wires);
            Counts["farprop_wire"] = wires.Count;
        }
        _rotors = Rotors(rotors);
    }

    // the rotor once as triangles and where the rotors are: x and y on the map, height of the hub above the ground, yaw as
    // three.js (rotation.y); the rotor turns about its x axis
    private static string Rotors(List<Matrix> places)
    {
        static JsonNode Rounded(double v)
        {
            var r = JsMath.Round(v * 1000) / 1000;
            return r == Math.Floor(r) ? JsonValue.Create((long)r) : JsonValue.Create(r);
        }
        var list = new JsonArray();
        foreach (var place in places)
        {
            var d = Decompose(place);
            var turn = Matrix.Compose(0, 0, 0, d.X, d.Y, d.Z, d.W, 1, 1, 1);
            var yaw = Math.Abs(turn.E9) < 0.9999999 ? Math.Atan2(turn.E8, turn.E10) : Math.Atan2(-turn.E2, turn.E0);
            list.Add(new JsonObject
            {
                ["x"] = Rounded(place.E12), ["y"] = Rounded(place.E14), ["height"] = Rounded(place.E13), ["yaw"] = Rounded(yaw), ["scale"] = Rounded(d.Sx),
            });
        }
        var model = TurbineRotor();
        var positions = new JsonArray();
        var colours = new JsonArray();
        foreach (var v in model.Positions) positions.Add(Rounded(v));
        foreach (var c in model.Colours) colours.Add(Packed(c[0] / 255.0, c[1] / 255.0, c[2] / 255.0));
        return JsMath.Stringify(new JsonObject { ["mesh"] = new JsonObject { ["p"] = positions, ["c"] = colours }, ["rotors"] = list }) + "\n";
    }
}

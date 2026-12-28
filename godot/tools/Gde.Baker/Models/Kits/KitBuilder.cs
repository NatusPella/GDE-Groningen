using System.Text.Json;

namespace Gde.Baker.Models.Kits;

/// <summary>A rectangle of a church plan (churchplan.js), in the kit's frame.</summary>
internal readonly record struct PlanRect(string Role, double X0, double X1, double Z0, double Z1);

/// <summary>The parameters landmarkParams gave a kit, read from the input of a frozen model.</summary>
internal readonly struct KitParams(JsonElement p)
{
    private bool Has(string name, JsonValueKind kind, out JsonElement value) => p.TryGetProperty(name, out value) && value.ValueKind == kind;

    public double Num(string name, double missing = 0) => Has(name, JsonValueKind.Number, out var v) ? v.GetDouble() : missing;

    /// <summary>JavaScript's `value || fallback` for a number.</summary>
    public double Or(string name, double fallback) => Num(name) is var v && v != 0 ? v : fallback;

    public string Str(string name) => Has(name, JsonValueKind.String, out var v) ? v.GetString()! : "";

    public bool Flag(string name) => p.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.True;

    public double Len => Num("len");
    public double Wid => Num("wid");
    public double Height => Num("height");

    public List<PlanRect>? Rects =>
        Has("rects", JsonValueKind.Array, out var v)
            ? v.EnumerateArray().Select(r => new PlanRect(r.GetProperty("role").GetString()!, r.GetProperty("x0").GetDouble(),
                r.GetProperty("x1").GetDouble(), r.GetProperty("z0").GetDouble(), r.GetProperty("z1").GetDouble())).ToList()
            : null;

    /// <summary>ends.lo / ends.hi: "apse", "poly", "flat" or empty.</summary>
    public string End(string side) =>
        Has("ends", JsonValueKind.Object, out var e) && e.TryGetProperty(side, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString()! : "";

    /// <summary>plan.tower.wid, when the outline gave one.</summary>
    public double? PlanTowerWidth =>
        Has("plan", JsonValueKind.Object, out var plan) && plan.TryGetProperty("tower", out var t) && t.ValueKind == JsonValueKind.Object
            ? t.GetProperty("wid").GetDouble()
            : null;

    public (double Len, double Wid)? PlanChoir =>
        Has("plan", JsonValueKind.Object, out var plan) && plan.TryGetProperty("choir", out var c) && c.ValueKind == JsonValueKind.Object
            ? (c.GetProperty("len").GetDouble(), c.GetProperty("wid").GetDouble())
            : null;
}

/// <summary>
/// The builder of the region kits (landmarkkit.js and provincekits.js): a GeoBuilder with the groups body, glow and
/// glass, and the small helpers of those two files. Only the levels the bake asks for are built: full up close
/// (<see cref="Full"/>) and masses far away; the skyline level of the game has no counterpart here.
/// </summary>
internal sealed class KitBuilder(bool full, int groupCount = 3) : GeoBuilder(groupCount)
{
    public const int Body = 0, Glow = 1, Glass = 2;

    public bool Full { get; } = full;

    public static V3 P(double x, double y, double z) => new(x, y, z);

    public static double Clamp(double v, double a, double b) => Math.Max(a, Math.Min(b, v));

    public static int Shade(int hex, double f)
    {
        int Part(int shift) => (int)Math.Min(255, Jm.Round(((hex >> shift) & 255) * f));
        return (Part(16) << 16) | (Part(8) << 8) | Part(0);
    }

    /// <summary>geometry.rotate/scale of three.js: the Float32 positions change before the matrix of geo() does.</summary>
    public static List<V3> Moved(List<V3> corners, Matrix4 matrix) =>
        corners.Select(c => matrix.Apply(c)).Select(c => new V3((float)c.X, (float)c.Y, (float)c.Z)).ToList();

    public static List<V3> RotatedY(List<V3> corners, double angle) => Moved(corners, Matrix4.Compose(0, 0, 0, 0, angle));

    /// <summary>A shape at a place, with an optional rotation and scale (composeMatrix).</summary>
    public void Put(List<V3> shape, double x, double y, double z, int colour, int group = Body, double rx = 0, double ry = 0, double rz = 0,
        double sx = 1, double sy = 1, double sz = 1) => Geo(shape, Matrix4.Compose(x, y, z, rx, ry, rz, sx, sy, sz), colour, group);

    public void Cyl(double top, double bottom, double height, int segments, double x, double y, double z, int colour, int group = Body,
        bool open = false, double rx = 0, double ry = 0, double rz = 0) =>
        Put(Shapes.Cylinder(top, bottom, height, segments, 1, open), x, y, z, colour, group, rx, ry, rz);

    /// <summary>cone() of provincekits.js: exact triangles, optionally with a base.</summary>
    public void Cone(double r, double h, int segments, double x, double y, double z, int colour, bool open = true, double yaw = 0)
    {
        var top = P(x, y + h / 2, z);
        var bottom = y - h / 2;
        V3 At(int i)
        {
            var a = (double)i / segments * Math.PI * 2 + yaw;
            return P(x + Jm.Cos(a) * r, bottom, z + Jm.Sin(a) * r);
        }
        for (var i = 0; i < segments; i++)
        {
            V3 a = At(i), b = At(i + 1);
            var m = (i + 0.5) / segments * Math.PI * 2 + yaw;
            TriOut(a, b, top, P(Jm.Cos(m), 0.5, Jm.Sin(m)), colour);
            if (!open) TriOut(P(x, bottom, z), b, a, P(0, -1, 0), colour);
        }
    }

    /// <summary>A gable roof over x0..x1 with the ridge along x, centred on z = 0.</summary>
    public void Gable(double x0, double x1, double hw, double he, double hr, int colour, int wall, double ox0 = 0.4, double ox1 = 0.4, double o = 0.4)
    {
        QuadOut(P(x0 - ox0, he - 0.15, hw + o), P(x1 + ox1, he - 0.15, hw + o), P(x1 + ox1, hr, 0), P(x0 - ox0, hr, 0), P(0, 1, 1), colour);
        QuadOut(P(x0 - ox0, he - 0.15, -hw - o), P(x0 - ox0, hr, 0), P(x1 + ox1, hr, 0), P(x1 + ox1, he - 0.15, -hw - o), P(0, 1, -1), colour);
        TriOut(P(x0, he, -hw), P(x0, he, hw), P(x0, hr, 0), P(-1, 0, 0), wall);
        TriOut(P(x1, he, -hw), P(x1, hr, 0), P(x1, he, hw), P(1, 0, 0), wall);
    }

    /// <summary>A hipped roof over x0..x1 by z0..z1.</summary>
    public void Hipped(double x0, double x1, double z0, double z1, double he, double hr, int colour, double o = 0.35)
    {
        double cx0 = Math.Min(x0 + (z1 - z0) / 2, (x0 + x1) / 2), cx1 = Math.Max(x1 - (z1 - z0) / 2, (x0 + x1) / 2), zm = (z0 + z1) / 2;
        if (cx1 - cx0 < 0.01)
        {
            var apex = P((x0 + x1) / 2, hr, zm);
            TriOut(P(x0 - o, he, z1 + o), P(x1 + o, he, z1 + o), apex, P(0, 1, 1), colour);
            TriOut(P(x1 + o, he, z0 - o), P(x0 - o, he, z0 - o), apex, P(0, 1, -1), colour);
            TriOut(P(x0 - o, he, z0 - o), P(x0 - o, he, z1 + o), apex, P(-1, 1, 0), colour);
            TriOut(P(x1 + o, he, z1 + o), P(x1 + o, he, z0 - o), apex, P(1, 1, 0), colour);
            return;
        }
        QuadOut(P(x0 - o, he, z1 + o), P(x1 + o, he, z1 + o), P(cx1, hr, zm), P(cx0, hr, zm), P(0, 1, 1), colour);
        QuadOut(P(x0 - o, he, z0 - o), P(cx0, hr, zm), P(cx1, hr, zm), P(x1 + o, he, z0 - o), P(0, 1, -1), colour);
        TriOut(P(x0 - o, he, z0 - o), P(x0 - o, he, z1 + o), P(cx0, hr, zm), P(-1, 1, 0), colour);
        TriOut(P(x1 + o, he, z0 - o), P(cx1, hr, zm), P(x1 + o, he, z1 + o), P(1, 1, 0), colour);
    }

    /// <summary>A window in a wall facing +z or -z: frame, glass, mullion and cross bar.</summary>
    public void Win(double x, double y, double z, double nz, double w, double h, int frame = 0xe6e0d4, int glass = 0x3a4855)
    {
        var d = 0.05 * nz;
        Box(x, y, z + d, w + 0.24, h + 0.24, 0.07, frame);
        Box(x, y, z + d * 1.7, w, h, 0.05, glass, Glass);
        Box(x, y, z + d * 2.2, 0.06, h, 0.04, frame);
        Box(x, y + h * 0.18, z + d * 2.2, w, 0.06, 0.04, frame);
    }

    /// <summary>A box between two points on the ground plan.</summary>
    public void Span(double x0, double z0, double x1, double z1, double y0, double y1, double th, int colour)
    {
        var length = Jm.Hypot(x1 - x0, z1 - z0);
        if (length < 0.01) return;
        Box((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, length, y1 - y0, th, colour, Body, 0, -Jm.Atan2(z1 - z0, x1 - x0));
    }
}

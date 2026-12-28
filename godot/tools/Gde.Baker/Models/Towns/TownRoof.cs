using System.Text.Json;

namespace Gde.Baker.Models;

/// <summary>The real roof shape of a town building: its wings as closed solids (herosteden_roof.js).</summary>
internal static class TownRoof
{
    public static bool IsPitched(JsonElement roof) =>
        roof.ValueKind == JsonValueKind.Object && roof.Str("shape") != "flat" && roof.Num("ridge") - roof.Num("eave") >= 0.8 && roof.Num("eave") >= 2.4;

    // one wing as a closed solid in the plan frame: a gable, a hip or a shed; V3 is (u, v, y)
    private static List<V3[]> Wing(JsonElement w, double baseY)
    {
        var alongU = w.Flag("alongU") == true;
        double a0 = w.Num("a0")!.Value, a1 = w.Num("a1")!.Value, c0 = w.Num("c0")!.Value, c1 = w.Num("c1")!.Value;
        V3 P(double a, double c, double y) => alongU ? new(a, c, y) : new(c, a, y);
        double cm = (c0 + c1) / 2, half = (c1 - c0) / 2, top = baseY + w.Num("H")!.Value;
        var t = new List<V3[]>();
        void Quad(V3 p, V3 q, V3 r, V3 s)
        {
            t.Add([p, q, r]);
            t.Add([p, r, s]);
        }
        V3[] under = [P(a0, c0, baseY), P(a1, c0, baseY), P(a1, c1, baseY), P(a0, c1, baseY)];
        Quad(under[0], under[1], under[2], under[3]);
        if (w.Flag("shed") == true)
        {
            V3 t0 = P(a0, c1, top), t1 = P(a1, c1, top);
            Quad(under[0], under[1], t1, t0);
            Quad(under[3], t0, t1, under[2]);
            t.Add([under[0], under[3], t0]);
            t.Add([under[1], t1, under[2]]);
            return Orient(t);
        }
        var hips = w.Get("hip");
        bool hip0 = hips[0].GetBoolean(), hip1 = hips[1].GetBoolean();
        double r0 = hip0 ? a0 + half : a0, r1 = hip1 ? a1 - half : a1;
        if (r1 < r0) r0 = r1 = hip0 && hip1 ? (a0 + a1) / 2 : hip0 ? a1 : a0;
        V3 ridge0 = P(r0, cm, top), ridge1 = P(r1, cm, top);
        void Slope(V3 a, V3 b, V3 ra, V3 rb)
        {
            if (r1 - r0 < 1e-6) t.Add([a, b, ra]);
            else Quad(a, b, rb, ra);
        }
        Slope(P(a0, c0, baseY), P(a1, c0, baseY), ridge0, ridge1);
        Slope(P(a1, c1, baseY), P(a0, c1, baseY), ridge1, ridge0);
        for (var k = 0; k < 2; k++)
        {
            var a = k == 1 ? a1 : a0;
            V3 ra = k == 1 ? ridge1 : ridge0, l = P(a, c0, baseY), r = P(a, c1, baseY);
            if (k == 1) t.Add([r, l, ra]);
            else t.Add([l, r, ra]);
        }
        return Orient(t);
    }

    // every triangle wound outward (the wing is convex)
    private static List<V3[]> Orient(List<V3[]> t)
    {
        double cx = 0, cy = 0, cz = 0;
        var n = 0;
        foreach (var triangle in t)
            foreach (var p in triangle)
            {
                cx += p.X;
                cy += p.Y;
                cz += p.Z;
                n++;
            }
        cx /= n;
        cy /= n;
        cz /= n;
        return t.Select(q =>
        {
            V3 a = q[0], b = q[1], c = q[2];
            V3 u = b - a, v = c - a;
            var normal = V3.Cross(u, v);
            double mx = (a.X + b.X + c.X) / 3 - cx, my = (a.Y + b.Y + c.Y) / 3 - cy, mz = (a.Z + b.Z + c.Z) / 3 - cz;
            return normal.X * mx + normal.Y * my + normal.Z * mz < 0 ? [a, c, b] : q;
        }).ToList();
    }

    /// <summary>The roof on a builder, baseY the eaves; returns the number of wings.</summary>
    public static int Add(HeroBuilder b, TownBuilding d, double baseY, int colour, int group)
    {
        if (d.RoofPlan.ValueKind != JsonValueKind.Object) return 0;
        double c = Jm.Cos(d.Angle), s = Jm.Sin(d.Angle), ux = d.RoofPlan.Num("ux")!.Value, uy = d.RoofPlan.Num("uy")!.Value;
        V3 Local(V3 p)
        {
            double x = p.X * ux - p.Y * uy, y = p.Z, z = p.X * uy + p.Y * ux;
            double dx = x - d.X, dz = z - d.Y;
            return new(dx * c + dz * s, y, -dx * s + dz * c);
        }
        var wings = d.RoofPlan.Get("wings");
        foreach (var w in wings.EnumerateArray())
            b.Solid(Wing(w, baseY).SelectMany(t => t).Select(Local).ToList(),
                HeroBuilder.Rgb(colour, w.Num("a0")!.Value * 1.3 + w.Num("c0")!.Value * 2.1 + baseY, 0.05), group);
        return wings.GetArrayLength();
    }
}

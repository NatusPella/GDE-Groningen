using Gde.Baker.Interiors;

namespace Gde.Baker.Halls;

/// <summary>
/// Beppe's house with its garden, the two benches and the sign to Kollum (game/js/beppe_garden.js houseMesh, gardenMesh,
/// benchMesh and kollumSign; countrymodels.js gableRoofX, windowAt and jitterIco). The texts are boards, not triangles.
/// </summary>
internal static class Beppe
{
    private const int Wood = 0x7a5a3a, DarkWood = 0x5a4028, Iron = 0x2f3236, Stone = 0x9a968c;
    private const int Brick = 0x9a6a4e, Roof = 0x3c4248, Trim = 0xece8de, DoorGreen = 0x2f5a44, Pane = 0x2a3236;
    // game/js/beppe_texts.js
    private const string HouseSign = "Beppe", RoadSign = "Kollum";

    public static (double Cx, double Cy, List<Vert> Mesh, Board[] Boards) Bake(string world)
    {
        var site = BeppeSite.Find(world);
        static Mat4 Place(Spot s) => Mat4.Compose(s.X, 0, s.Y, 0, -s.A, 0);
        var mesh = new List<Vert>();
        House(mesh, Place(site.House));
        Garden(mesh, Place(site.House));
        Bench(mesh, Place(site.GardenBench));
        Bench(mesh, Place(site.Bench));
        // the post of the sign; its blade is a picture
        Shapes3.Flat(mesh, Cylinder(0.05, 0.06, 2.6, 8), Place(site.Sign) * Mat4.Compose(0, 1.3, 0), 0x9a9a94);

        double c = Fdlibm.Cos(site.House.A), s = Fdlibm.Sin(site.House.A), sc = Fdlibm.Cos(site.Sign.A), ss = Fdlibm.Sin(site.Sign.A);
        var boards = new List<Board> { new(site.House.X + c * 2.95 - s * 0.95, site.House.Y + s * 2.95 + c * 0.95, 1.75, 0.7, c, s, HouseSign) };
        foreach (var side in (int[])[1, -1])
            boards.Add(new(site.Sign.X + side * sc * 0.08, site.Sign.Y + side * ss * 0.08, 2.32, 1.5, side * sc, side * ss, RoadSign));
        return (site.House.X, site.House.Y, mesh, [.. boards]);
    }

    private static void Bench(List<Vert> mesh, Mat4 at)
    {
        var b = new GeoBuilder();
        foreach (var z in (double[])[-0.72, 0.72])
        {
            b.Box(0, 0.22, z, 0.42, 0.44, 0.06, Iron);
            b.Box(-0.24, 0.6, z, 0.05, 0.56, 0.05, Iron);
        }
        b.Box(0, 0.47, 0, 0.46, 0.06, 1.62, Wood);
        foreach (var y in (double[])[0.66, 0.82]) b.Box(-0.21, y, 0, 0.05, 0.12, 1.62, Wood);
        b.Build(mesh, at);
    }

    private static void GableRoof(GeoBuilder b, double x0, double x1, double hw, double he, double hr)
    {
        const double o = 0.45;
        b.QuadOut(new(x0 - o, he - 0.2, hw + o), new(x1 + o, he - 0.2, hw + o), new(x1 + o, hr, 0), new(x0 - o, hr, 0), new(0, 1, 1), Roof);
        b.QuadOut(new(x0 - o, he - 0.2, -hw - o), new(x0 - o, hr, 0), new(x1 + o, hr, 0), new(x1 + o, he - 0.2, -hw - o), new(0, 1, -1), Roof);
        b.TriOut(new(x0, he, hw), new(x0, he, -hw), new(x0, hr - 0.3, 0), new(-1, 0, 0), Brick);
        b.TriOut(new(x1, he, hw), new(x1, hr - 0.3, 0), new(x1, he, -hw), new(1, 0, 0), Brick);
    }

    private static void Window(GeoBuilder b, double x, double y, double z, int nx, int nz, double w, double h)
    {
        const double t = 0.12;
        if (nx != 0)
        {
            b.Box(x + nx * 0.06, y, z, t, h + 0.16, w + 0.16, Trim);
            b.Box(x + nx * 0.14, y, z, t, h, w, Pane);
        }
        else
        {
            b.Box(x, y, z + nz * 0.06, w + 0.16, h + 0.16, t, Trim);
            b.Box(x, y, z + nz * 0.14, w, h, t, Pane);
        }
    }

    // a small Frisian cottage, gable to the road; local +x faces the road
    private static void House(List<Vert> mesh, Mat4 at)
    {
        var b = new GeoBuilder();
        b.Box(0, 1.3, 0, 5.6, 2.6, 7, Brick);
        GableRoof(b, -2.8, 2.8, 3.6, 2.6, 4.2);
        foreach (var z in (double[])[-2.0, 2.0]) Window(b, 2.8, 1.4, z, 1, 0, 1.1, 1.3);
        foreach (var z in (double[])[-3.5, 3.5])
            foreach (var x in (double[])[-1.5, 1.5]) Window(b, x, 1.5, z, 0, Math.Sign(z), 0.9, 1.1);
        // attic window, door with a step, chimney and veranda
        b.Box(2.82, 3.2, 0, 0.08, 0.7, 0.6, Trim);
        b.Box(2.86, 3.2, 0, 0.05, 0.5, 0.4, Pane);
        b.Box(2.84, 1.05, 0, 0.1, 2.1, 1.05, DoorGreen);
        b.Box(2.86, 2.16, 0, 0.1, 0.12, 1.25, Trim);
        b.Box(3.15, 0.08, 0, 0.55, 0.16, 1.4, Stone);
        b.Box(-0.8, 4.55, 1.1, 0.55, 1.3, 0.55, 0x6e3a2c);
        b.Box(4.15, 2.5, 0, 2.0, 0.12, 5.4, 0x4a5058);
        foreach (var z in (double[])[-2.35, 2.35]) b.Box(5.0, 1.25, z, 0.14, 2.5, 0.14, DarkWood);
        b.Box(4.05, 0.06, 0, 1.7, 0.12, 5.2, 0x8a7a62);
        b.Build(mesh, at);
    }

    private static void Garden(List<Vert> mesh, Mat4 at)
    {
        const int hedge = 0x2f5a2a, grass = 0x3d7a3a, bed = 0x6a4a32, path = 0xb8ac96;
        var b = new GeoBuilder();
        b.Box(8.3, 0.03, 0, 5.8, 0.06, 1.5, path);
        foreach (var (z0, z1) in new[] { (-8.2, -1.1), (1.1, 8.2) })
        {
            var n = Math.Max(2, (int)Js.Round((z1 - z0) / 1.4));
            for (var i = 0; i < n; i++) b.Box(11.4, 0.45, z0 + (i + 0.5) * (z1 - z0) / n, 0.6, 0.9, (z1 - z0) / n + 0.15, hedge);
        }
        foreach (var zc in (double[])[3.6, 5.8])
        {
            b.Box(8.2, 0.18, zc, 1.4, 0.36, 1.7, bed);
            for (var i = 0; i < 3; i++) b.Box(7.75, 0.42, zc - 0.5 + i * 0.5, 0.3, 0.2, 1.3, i % 2 != 0 ? 0x4f8a3a : 0x6a9a44);
        }
        int[] flowers = [0xd84a4a, 0xe8d040, 0xe07ab0, 0xf2f0e6, 0x8a5ad8];
        (double X, double Z)[] spots = [(6.2, 3.0), (6.6, 3.6), (9.6, 3.0), (9.9, 4.6), (6.4, -3.4), (9.8, -4.4), (5.4, -4.6), (10.4, -6.2), (5.2, 6.6), (10.2, 7.2), (4.6, 2.2)];
        for (var i = 0; i < spots.Length; i++)
        {
            b.Box(spots[i].X, 0.16, spots[i].Z, 0.24, 0.32, 0.24, grass);
            b.Box(spots[i].X, 0.4, spots[i].Z, 0.22, 0.2, 0.22, flowers[i % flowers.Length]);
        }
        // a birdhouse on a pole by the path
        b.Box(9.4, 1.0, -2.6, 0.12, 2.0, 0.12, DarkWood);
        b.Box(9.4, 2.15, -2.6, 0.55, 0.45, 0.45, 0x8a6440);
        b.Box(9.4, 2.45, -2.6, 0.7, 0.12, 0.6, Roof);
        b.Box(9.4, 2.15, -2.37, 0.16, 0.16, 0.06, 0x1a1a1a);
        b.Build(mesh, at);
        // a small fruit tree at the quiet corner
        var tree = at * Mat4.Compose(10.2, 0, 6.4);
        var trunk = new GeoBuilder();
        trunk.Box(0, 1.1, 0, 0.34, 2.2, 0.34, DarkWood);
        trunk.Build(mesh, tree);
        Shapes3.Flat(mesh, Jitter(Shapes3.Icosahedron(1.7, 0), 832, 1.1, 0.9, 1.1), tree * Mat4.Compose(0, 2.9, 0), 0x3d7a3a);
    }

    // countryside.js chash: a number from two cell coordinates
    private static double Hash(double x, double y)
    {
        var h = unchecked((int)Js.ToUint32(x) * 1597334677 ^ (int)Js.ToUint32(y) * (int)3812015801u);
        h ^= h >>> 16;
        h = unchecked(h * (int)2246822519u);
        h ^= h >>> 13;
        h = unchecked(h * (int)3266489917u);
        h ^= h >>> 16;
        return (uint)h / 4294967296.0;
    }

    private static IEnumerable<V3> Jitter(IEnumerable<V3> points, int seed, double sx, double sy, double sz) => points.Select(p =>
    {
        var j = 1 + (Hash(Js.Round(p.X * 30) + seed, Js.Round(p.Y * 30) * 7 + Js.Round(p.Z * 30) * 13) - 0.5) * 0.28;
        return new V3(p.X * sx * j, p.Y * sy * j, p.Z * sz * j);
    }).ToList();

    // CylinderGeometry with one row and both caps, in the order of its index
    private static List<V3> Cylinder(double top, double bottom, double height, int segments)
    {
        var half = height / 2;
        V3 Ring(double radius, double y, int x)
        {
            var theta = (double)x / segments * (Math.PI * 2);
            return new(radius * Fdlibm.Sin(theta), y, radius * Fdlibm.Cos(theta));
        }
        var result = new List<V3>();
        for (var x = 0; x < segments; x++)
        {
            V3 a = Ring(top, half, x), b = Ring(bottom, -half, x), c = Ring(bottom, -half, x + 1), d = Ring(top, half, x + 1);
            result.AddRange([a, b, d, b, c, d]);
        }
        for (var x = 0; x < segments; x++) result.AddRange([Ring(top, half, x), Ring(top, half, x + 1), new(0, half, 0)]);
        for (var x = 0; x < segments; x++) result.AddRange([Ring(bottom, -half, x + 1), Ring(bottom, -half, x), new(0, -half, 0)]);
        return result;
    }
}

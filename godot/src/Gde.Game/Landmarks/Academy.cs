using Gde.Interiors;
using Godot;

namespace Gde.Game.Landmarks;

/// <summary>
/// The Academiegebouw (1909) on its BAG outline: red brick and sandstone in the Dutch neo-Renaissance style, three
/// storeys of cross windows, stepped gables, steep slate roofs, the entrance bay with its great gable and the slender
/// spire. The front (+z) looks at the Broerstraat.
/// </summary>
internal sealed class Academy : Landmark
{
    public override double X => -155.34;
    public override double Y => -34.73;
    public override double Angle => 1.155;

    private const uint Brick = 0x9c4632, Sand = 0xdccfa8, Slate = 0x3d434d, Copper = 0x5f9e8a, Door = 0x3a2416;
    private const double Eave = 13.2;

    private static readonly double[] Outline =
    [
        -6.8, -35.78, -9.79, 9.35, 40.48, 8.76, 39.99, -1.24, 42.1, -1.37, 41.61, -12.52, 42.95, -12.54, 42.71, -22.28, 51.67, -22.63, 51.32, -27.49, 55.37, -27.67, 55.03, -36.59, 69.96, -37.03, 69.94, -34.42, 71.04, -34.46, 72.28, -33.37, 72.37, -31, 71.25, -29.81, 70.05, -29.81, 70.16, -27.22, 67.95, -27.14, 68.4, -10.72, 72.55, -10.84, 73.25, 10.4, 69.08, 10.53, 69.6, 27.07, 71.81, 26.98, 71.92, 29.57, 73.03, 29.52, 74.26, 30.62, 74.34, 32.98, 73.26, 34.12, 72.06, 34.12, 72.17, 36.71, 57.96, 37.16, 57.95, 34.33, 56.71, 35.55, 53.91, 35.88, 50.84, 33.72, 50.5, 29.95, 51.54, 28.93, 40.85, 29.35, 37.52, 32.95, 32.68, 28.66, 34.12, 26.95, -9.8, 27.11, -9.78, 35.68, -10.27, 35.69, -10.2, 36.37, -17.42, 36, -17.44, 26.06, -15.74, 26.05, -15.88, 11.21, -18.96, 11.06, -18.88, 9.43, -22.52, 9.2, -23.51, 10.96, -26.81, 9.05, -34.04, 8.98, -34.78, 10.77, -38.11, 8.63, -41.53, 8.42, -41.68, 12.79, -42.04, 12.78, -42.1, 13.77, -52.59, 13.18, -52.46, 0.26, -62.01, -0.29, -62, -1.16, -73.97, -1.14, -74.22, -6.83, -61.93, -7.08, -41.45, -6.63, -41.41, -5.59, -41.05, -5.59, -41.49, 5.76, -38.25, 5.83, -37.22, 4.23, -34.1, 6.27, -26.93, 6.18, -25, 4.45, -21.92, 6.04, -18.73, 6.23, -16.27, -37.1, -10.33, -37.14, -10.26, -35.58,
    ];

    private static readonly Vector2[] Ring =
        [.. Enumerable.Range(0, Outline.Length / 2).Select(i => new Vector2((float)Outline[2 * i], (float)Outline[2 * i + 1]))];

    // the wings as rectangles under their roofs: x0, x1, z0, z1, ridge along x, height of the roof
    private static readonly (double X0, double X1, double Z0, double Z1, bool AlongX, double Rise)[] Roofs =
    [
        (-74, -61.5, -6.9, -1.1, true, 3), (-62, -41.3, -6.7, -0.3, true, 3.5), (-52.4, -41.5, -0.3, 13.2, false, 5.5),
        (-41.5, -16.5, 6.4, 8.8, true, 2.5), (-16, -9.9, -37, 11.2, false, 4.5), (-17.4, -9.8, 11.2, 36, false, 5),
        (-9.8, 40.5, 9.2, 26.9, true, 8), (40.5, 69.4, 10.4, 28.8, true, 8.5), (51.3, 69.4, 27, 35, false, 7),
        (40, 72.6, -10.8, 10.4, false, 8), (42.8, 68, -27.4, -10.8, false, 7), (55.2, 70, -36.6, -27.2, false, 5),
    ];

    // the front: the long wall of the middle wing
    private const double FrontZ = 27.05, Middle = 12;

    private static IEnumerable<Kit.Face> Faces()
    {
        for (var i = 0; i < Ring.Length; i++)
        {
            Vector2 a = Ring[i], b = Ring[(i + 1) % Ring.Length];
            if ((b - a).Length() < 0.3f) continue;
            var along = (b - a).Normalized();
            var normal = new Vector2(along.Y, -along.X);
            if (Geometry2D.IsPointInPolygon((a + b) / 2 + normal * 0.15f, Ring)) normal = -normal;
            yield return Kit.Face.Of(a, b, normal);
        }
    }

    public override void Far(Kit kit)
    {
        foreach (var face in Faces()) kit.Wall(face, -0.5, Eave, Brick, Skin.Brick);
        kit.Cap(Ring, Eave, 0x55585e);
        foreach (var r in Roofs) kit.Roof(r.X0, r.X1, r.Z0, r.Z1, Eave, r.Rise, r.AlongX, 0.7, Slate);
        kit.Box(Middle - 3, Eave, 20, Middle + 3, 30, 26, Brick, Skin.Brick);
        kit.Shaft(Middle, 23, 30, 56, 3, 0, 8, Copper);
    }

    public override void Near(Kit kit, Kit fine, IReadOnlyList<HallRoom> rooms)
    {
        foreach (var face in Faces())
        {
            var front = face.Out.Y > 0.9f && Math.Abs(face.A.Y - FrontZ) < 0.6f && face.Length > 30;
            var length = face.Length;
            var holes = new List<Hole>();
            var doors = new List<Hole>();
            var bays = (int)((length - 0.8) / 3.4);
            if (length is > 2.4 and < 3.4) bays = 1;
            for (var k = 0; k < bays; k++)
            {
                var s = length * (k + 0.5) / bays;
                var x = face.At(s, 0).X;
                if (front && Math.Abs(x - Middle) < 6.5) continue;
                holes.Add(new(s - 0.75, s + 0.75, 1.3, 3.9));
                holes.Add(new(s - 0.75, s + 0.75, 5.2, 8.3));
                holes.Add(new(s - 0.75, s + 0.75, 9.4, 12, front));
            }
            if (front)
            {
                var m = Math.Abs(face.At(0, 0).X - Middle);
                doors.Add(new(m - 2.1, m + 2.1, 0, 5.2, true));
                foreach (var d in new[] { -4.4, 4.4 }) holes.Add(new(m + d - 0.8, m + d + 0.8, 1.3, 4.2, true));
                holes.Add(new(m - 3.4, m + 3.4, 6.4, 12.4, true));
                foreach (var d in new[] { -5.0, 5.0 }) holes.Add(new(m + d - 0.6, m + d + 0.6, 7, 11, true));
            }
            kit.Wall(face, -0.5, Eave, Brick, Skin.Brick, [.. holes, .. doors]);
            foreach (var h in holes)
            {
                kit.Window(face, h, true, Brick, Sand);
                // the stone blocks beside every window
                for (var y = h.Y0 + 0.2; y < h.Y1 - 0.8; y += 0.75)
                {
                    fine.On(face, h.S0 - 0.28, h.S0, y, y + 0.22, 0, 0.04, Sand);
                    fine.On(face, h.S1, h.S1 + 0.28, y, y + 0.22, 0, 0.04, Sand);
                }
            }
            foreach (var h in doors) kit.Door(face, h, Sand, Door, 0.6);
            // plinth and the bands between the storeys
            Band(kit, face, 0, 1.0, 0.12, 0x9a927f, doors);
            Band(kit, face, 4.45, 4.75, 0.1, Sand, doors);
            Band(kit, face, 8.7, 8.95, 0.08, Sand, []);
            kit.On(face, -0.1, length + 0.1, Eave - 0.55, Eave - 0.2, 0, 0.2, Sand, Skin.Stone);
            kit.On(face, -0.25, length + 0.25, Eave - 0.2, Eave + 0.1, 0, 0.36, Sand, Skin.Stone);
            for (var s = 0.3; s < length - 0.3; s += 0.7) fine.On(face, s, s + 0.2, Eave - 0.85, Eave - 0.55, 0, 0.14, Sand);
            // stepped gables along the long walls
            if (length > 9 && !front)
                for (var s = length / 2 % 11.0 + 0.5; s < length - 3; s += 11)
                    if (s > 3) Gable(kit, face, s, 4.6, 4.6);
            if (front)
                foreach (var x in new[] { -5.0, 3, 21, 29 })
                    Gable(kit, face, Math.Abs(face.At(0, 0).X - x), 4.4, 4.4);
        }
        kit.Cap(Ring, Eave, 0x55585e);
        foreach (var r in Roofs)
        {
            kit.Roof(r.X0, r.X1, r.Z0, r.Z1, Eave + 0.02, r.Rise, r.AlongX, 0.7, Slate);
            // little dormers and chimneys
            double from = r.AlongX ? r.X0 : r.Z0, to = r.AlongX ? r.X1 : r.Z1, mid = r.AlongX ? (r.Z0 + r.Z1) / 2 : (r.X0 + r.X1) / 2;
            var half = r.AlongX ? (r.Z1 - r.Z0) / 2 : (r.X1 - r.X0) / 2;
            if (r.Rise < 4.6) continue;
            for (var u = from + half * 0.7 + 1; u < to - half * 0.7 - 1; u += 4.4)
                foreach (var side in new[] { -1, 1 })
                {
                    var v = mid + side * half * 0.62;
                    double x = r.AlongX ? u : v, z = r.AlongX ? v : u, y = Eave + r.Rise * 0.34;
                    fine.Box(x - 0.55, y - 0.2, z - 0.55, x + 0.55, y + 1.3, z + 0.55, Sand, Skin.Stone);
                    fine.Shaft(x, z, y + 1.3, y + 2.4, 0.9, 0, 4, Slate, Skin.Slate, Math.PI / 4);
                    double fx = r.AlongX ? x : x + side * 0.57, fz = r.AlongX ? z + side * 0.57 : z;
                    fine.Box(fx - (r.AlongX ? 0.3 : 0.02), y + 0.2, fz - (r.AlongX ? 0.02 : 0.3), fx + (r.AlongX ? 0.3 : 0.02), y + 1.1, fz + (r.AlongX ? 0.02 : 0.3), 0x24323c, Skin.Glass);
                }
            var chimney = from + (to - from) * 0.3;
            double cx = r.AlongX ? chimney : mid, cz = r.AlongX ? mid : chimney;
            kit.Box(cx - 0.5, Eave + r.Rise - 1.4, cz - 0.4, cx + 0.5, Eave + r.Rise + 1.5, cz + 0.4, Brick, Skin.Brick);
            kit.Box(cx - 0.62, Eave + r.Rise + 1.5, cz - 0.52, cx + 0.62, Eave + r.Rise + 1.75, cz + 0.52, Sand, Skin.Stone);
        }
        Frontispiece(kit, fine);
        Spire(kit, fine);
    }

    private static void Band(Kit kit, Kit.Face face, double y0, double y1, double proud, uint colour, IReadOnlyList<Hole> breaks)
    {
        var from = 0.0;
        foreach (var h in breaks)
        {
            if (h.S0 - 0.3 > from) kit.On(face, from, h.S0 - 0.3, y0, y1, 0, proud, colour, Skin.Stone);
            from = h.S1 + 0.3;
        }
        if (face.Length > from) kit.On(face, from, face.Length, y0, y1, 0, proud, colour, Skin.Stone);
    }

    private static void Gable(Kit kit, Kit.Face face, double s, double wide, double rise)
    {
        kit.StepGable(face, s, wide, Eave, rise, 3, Brick);
        var h = new Hole(s - 0.55, s + 0.55, Eave + 0.5, Eave + 2.3, true);
        kit.Fill(face, h, -0.03, 0x24323c, Skin.Glass);
        kit.Head(face, h, 0.2, 0.1, Sand);
        // the roof behind the gable
        var back = 3.2;
        Vector3 l = face.At(s - wide / 2 + 0.2, Eave), r = face.At(s + wide / 2 - 0.2, Eave), top = face.At(s, Eave + rise - 0.8);
        var into = -face.Normal * (float)back;
        kit.Quad(l, top, top + into, l + into, Vector3.Up - (r - l).Normalized(), Slate, Skin.Slate);
        kit.Quad(top, r, r + into, top + into, Vector3.Up + (r - l).Normalized(), Slate, Skin.Slate);
    }

    // the middle bay: stands forward in sandstone, columns at the door, a balcony and the great gable with the clock
    private static void Frontispiece(Kit kit, Kit fine)
    {
        var face = Kit.Face.Of(new((float)(Middle - 6), (float)FrontZ), new((float)(Middle + 6), (float)FrontZ), Vector2.Down);
        foreach (var s in new[] { 0.3, 3.0, 9.0, 11.7 })
        {
            kit.On(face, s - 0.35, s + 0.35, 1.0, Eave, 0, 0.45, Sand, Skin.Stone);
            fine.On(face, s - 0.45, s + 0.45, 4.3, 4.9, 0, 0.56, Sand);
            fine.On(face, s - 0.45, s + 0.45, 8.6, 9.1, 0, 0.56, Sand);
            var at = face.At(s, 0, 0.25);
            kit.Shaft(at.X, at.Z, Eave, Eave + 2.4, 0.32, 0.32, 8, Sand, Skin.Stone);
            kit.Shaft(at.X, at.Z, Eave + 2.4, Eave + 4.6, 0.42, 0, 8, Copper, Skin.Metal);
        }
        kit.StepGable(face, 6, 10.4, Eave, 8.6, 5, Brick);
        kit.Clock(face, 6, Eave + 4.2, 1.25, 0.08);
        foreach (var s in new[] { 3.7, 8.3 })
        {
            var h = new Hole(s - 0.6, s + 0.6, Eave + 0.7, Eave + 2.8, true);
            kit.Fill(face, h, -0.04, 0x24323c, Skin.Glass);
            kit.Head(face, h, 0.24, 0.12, Sand);
        }
        // the balcony over the door and four steps down to the street
        kit.On(face, 2.4, 9.6, 5.5, 5.8, 0, 1.0, Sand, Skin.Stone);
        for (var s = 2.6; s < 9.5; s += 0.45) fine.On(face, s, s + 0.14, 5.8, 6.5, 0.75, 0.9, Sand);
        kit.On(face, 2.4, 9.6, 6.5, 6.7, 0.65, 1.0, Sand, Skin.Stone);
        for (var i = 0; i < 3; i++)
            kit.On(face, 2.6 - i * 0.35, 9.4 + i * 0.35, -0.5, 0.16 - i * 0.05, 0, 0.7 + i * 0.4, 0xa8a08c, Skin.Stone);
    }

    // the slender spire on the ridge behind the front: a brick foot, an open lantern and a copper needle
    private static void Spire(Kit kit, Kit fine)
    {
        const double x = Middle, z = 18, top = 59;
        kit.Box(x - 3, Eave, z - 3, x + 3, 27, z + 3, Brick, Skin.Brick);
        kit.Box(x - 3.3, 27, z - 3.3, x + 3.3, 27.7, z + 3.3, Sand, Skin.Stone);
        foreach (var (a, b, out_) in new[]
                 {
                     (new Vector2(-3, -3), new Vector2(3, -3), Vector2.Up), (new Vector2(3, -3), new Vector2(3, 3), Vector2.Right),
                     (new Vector2(3, 3), new Vector2(-3, 3), Vector2.Down), (new Vector2(-3, 3), new Vector2(-3, -3), Vector2.Left),
                 })
        {
            var face = Kit.Face.Of(a + new Vector2((float)x, (float)z), b + new Vector2((float)x, (float)z), out_);
            kit.Clock(face, 3, 24.6, 1.0, 0.06);
        }
        foreach (var (dx, dz) in new[] { (-3, -3), (3, -3), (3, 3), (-3, 3) })
        {
            kit.Shaft(x + dx, z + dz, 26, 29.5, 0.55, 0.55, 8, Sand, Skin.Stone);
            kit.Shaft(x + dx, z + dz, 29.5, 33, 0.7, 0, 8, Copper, Skin.Metal);
        }
        for (var i = 0; i < 8; i++)
        {
            var a = i * Math.Tau / 8 + Math.Tau / 16;
            kit.Box(x + Math.Cos(a) * 2.2 - 0.25, 27.7, z + Math.Sin(a) * 2.2 - 0.25, x + Math.Cos(a) * 2.2 + 0.25, 33.5, z + Math.Sin(a) * 2.2 + 0.25, Sand, Skin.Stone);
        }
        kit.Shaft(x, z, 33.5, 34.6, 2.9, 2.9, 8, Sand, Skin.Stone);
        kit.Shaft(x, z, 34.6, 39, 2.6, 1.5, 8, Copper, Skin.Metal);
        kit.Shaft(x, z, 39, 43, 1.1, 1.1, 8, 0x2c343a);
        kit.Shaft(x, z, 43, 43.6, 1.7, 1.7, 8, Sand, Skin.Stone);
        kit.Shaft(x, z, 43.6, top - 2, 1.45, 0.14, 8, Copper, Skin.Metal);
        kit.Beam(Kit.V(x, top - 2, z), Kit.V(x, top, z), 0.14, 0xc9a24a, Skin.Metal);
        fine.Shaft(x, z, top - 1.1, top - 0.6, 0.35, 0.35, 8, 0xc9a24a, Skin.Metal);
    }

    public override IEnumerable<Sign> Signs()
    {
        yield return new(Kit.V(Middle, 5.65, FrontZ + 1.03), 0, "ACADEMIEGEBOUW", 0.3f, 0x3a2416);
    }
}

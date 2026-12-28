using Gde.Interiors;
using Godot;

namespace Gde.Game.Landmarks;

/// <summary>
/// The Euroborg on its four footprints: glazed ground floor with doors, bronze louvres over dark glass above, green
/// seats in blocks under a cantilevered roof on white trusses and four light masts. No club logo and no sponsor of the
/// real stadium. Local frame: metres from the middle of the pitch.
/// </summary>
internal sealed class Stadium : Landmark
{
    public override double X => 1804.3;
    public override double Y => 1457.4;

    private const uint Concrete = 0xb9b5ab, Dark = 0x2a2e33, Bronze = 0xab9170, Green = 0x2f8a4a, White = 0xeceae2, Steel = 0xd5d8da;

    // the stands: middle, length, depth and turn after the four footprints; +z of a stand looks at the pitch
    private static readonly (double X, double Y, double Length, double Depth, double Angle, string Gate)[] Stands =
    [
        (1803.06, 1386.05, 135.7, 25.2, -0.017, "NOORDTRIBUNE"), (1858.08, 1456.5, 131.6, 28.1, 1.554, "OOSTTRIBUNE"),
        (1805.45, 1528.75, 135.7, 25.2, 3.125, "ZUIDTRIBUNE"), (1750.43, 1458.3, 131.6, 28.1, -1.588, "WESTTRIBUNE"),
    ];

    private Transform3D Stand(int i)
    {
        var (x, y, _, _, angle, _) = Stands[i];
        var at = Local(x, y);
        return new Transform3D(new Basis(Vector3.Up, (float)-angle), Kit.V(at.X, 0, at.Y));
    }

    public override void Far(Kit kit)
    {
        for (var i = 0; i < Stands.Length; i++)
        {
            var (_, _, length, depth, _, _) = Stands[i];
            double hl = length / 2, hz = depth / 2;
            kit.Place = Stand(i);
            kit.Box(-hl, 0, -hz, hl, 16, -hz + 5, Bronze, Skin.Plain);
            kit.Quad(Kit.V(-hl, 1, hz - 1), Kit.V(hl, 1, hz - 1), Kit.V(hl, 12, -hz + 5), Kit.V(-hl, 12, -hz + 5), Vector3.Up, Green);
            kit.Box(-hl, 17.4, -hz, hl, 18.2, hz, Steel, Skin.Metal);
        }
        kit.Place = Transform3D.Identity;
        Masts(kit);
    }

    public override void Near(Kit kit, Kit fine, IReadOnlyList<HallRoom> rooms)
    {
        for (var i = 0; i < Stands.Length; i++)
        {
            var (_, _, length, depth, _, _) = Stands[i];
            kit.Place = fine.Place = Stand(i);
            Build(kit, fine, length / 2, depth / 2);
        }
        kit.Place = fine.Place = Transform3D.Identity;
        Masts(kit);
    }

    private static void Build(Kit kit, Kit fine, double hl, double hz)
    {
        var back = Kit.Face.Of(new((float)-hl, (float)-hz), new((float)hl, (float)-hz), Vector2.Up);
        var length = back.Length;

        // ground floor: piers, shop glass and pairs of doors down to the pavement
        var holes = new List<Hole>();
        var doors = new List<Hole>();
        var bays = (int)(length / 5.2);
        var pitch = length / bays;
        for (var k = 0; k < bays; k++)
        {
            var s = pitch * (k + 0.5);
            var hole = new Hole(s - pitch / 2 + 0.45, s + pitch / 2 - 0.45, k % 4 == 1 ? 0 : 0.5, 3.6);
            (k % 4 == 1 ? doors : holes).Add(hole);
        }
        kit.Wall(back, -0.5, 4.2, Concrete, Skin.Stone, [.. holes, .. doors]);
        foreach (var h in holes)
        {
            kit.Reveal(back, h, 0.3, Dark);
            kit.Fill(back, h, 0.3, 0x1e2c36, Skin.Glass);
            for (var s = h.S0; s <= h.S1 + 0.01; s += (h.S1 - h.S0) / 3) fine.Beam(back.At(s, h.Y0, -0.26), back.At(s, h.Y1, -0.26), 0.09, Steel, Skin.Metal);
            fine.Beam(back.At(h.S0, 2.7, -0.26), back.At(h.S1, 2.7, -0.26), 0.09, Steel, Skin.Metal);
        }
        var gate = 0;
        foreach (var h in doors)
        {
            kit.Reveal(back, h, 0.8, Dark);
            kit.Fill(back, h, 0.8, 0x25343c, Skin.Glass);
            for (var k = 0; k <= 4; k++)
                fine.Beam(back.At(h.S0 + (h.S1 - h.S0) * k / 4, 0, -0.75), back.At(h.S0 + (h.S1 - h.S0) * k / 4, 2.7, -0.75), 0.11, Green, Skin.Metal);
            fine.Beam(back.At(h.S0, 2.7, -0.75), back.At(h.S1, 2.7, -0.75), 0.14, Green, Skin.Metal);
            kit.On(back, h.S0 - 0.2, h.S1 + 0.2, 3.65, 4.15, 0, 0.9, Green);
            kit.On(back, h.S0, h.S1, -0.2, 0.02, -0.8, 0.6, 0x8f887a, Skin.Paving);
            gate++;
        }

        // above it dark glass behind upright bronze louvres, floor bands, a green line under the roof
        kit.Wall(back, 4.2, 16.4, 0x23313a, Skin.Glass);
        for (double s = 0.3, k = 0; s < length - 0.2; s += 0.9, k++)
        {
            var proud = 0.45 + 0.1 * ((int)k % 3);
            (((int)k % 2 == 0) ? kit : fine).On(back, s, s + 0.32, 4.5, 15.9, 0.02, proud, (int)k % 7 == 3 ? 0x8d775a : Bronze, Skin.Metal);
        }
        foreach (var y in new[] { 4.2, 8.2, 12.2 }) kit.On(back, 0, length, y, y + 0.35, 0, 0.3, Concrete, Skin.Stone);
        kit.On(back, 0, length, 15.9, 16.4, 0, 0.7, Green);
        kit.On(back, 0, length, 16.4, 17.9, -0.3, 0.1, Dark);
        kit.On(back, -0.1, length + 0.1, -0.5, 0.05, 0, 0.5, 0x8f887a, Skin.Paving);

        // the ends, closed from the ground to the slope of the roof
        foreach (var (x, out_) in new[] { (-hl, -1f), (hl, 1f) })
        {
            Vector3 P(double y, double z) => Kit.V(x, y, z);
            var normal = new Vector3(out_, 0, 0);
            kit.Quad(P(-0.5, -hz), P(-0.5, hz - 1), P(1.4, hz - 1), P(12.4, -hz + 5), normal, Concrete, Skin.Stone);
            kit.Quad(P(-0.5, -hz), P(12.4, -hz + 5), P(17.9, -hz + 5), P(17.9, -hz), normal, 0x6b6257, Skin.Plain);
        }
        kit.Quad(Kit.V(-hl, -0.5, hz - 1), Kit.V(hl, -0.5, hz - 1), Kit.V(hl, 1.4, hz - 1), Kit.V(-hl, 1.4, hz - 1), Vector3.Back, Concrete, Skin.Stone);
        // boards along the pitch, invented names only
        kit.Box(-hl + 6, 0, hz - 0.95, hl - 6, 0.95, hz - 0.8, 0x1f6b3a);

        // the stand: rows of seats rising away from the pitch, in blocks with stairs between
        const int rows = 14;
        double front = hz - 1.2, depth = (front - (-hz + 5)) / rows;
        for (var r = 0; r < rows; r++)
        {
            double z1 = front - r * depth, z0 = z1 - depth, y = 1.4 + r * 0.84;
            kit.Box(-hl + 0.1, y - 0.9, z0, hl - 0.1, y, z1, Concrete, Skin.Plain);
            var blocks = (int)((2 * hl - 2) / 11);
            var wide = (2 * hl - 2) / blocks;
            for (var b = 0; b < blocks; b++)
            {
                double x0 = -hl + 1 + b * wide + 0.6, x1 = x0 + wide - 1.2;
                // a band of pale seats draws a wave through the green
                var pale = Math.Abs(r - (3 + b % 5 * 2)) < 1;
                kit.Box(x0, y + 0.28, z0 + 0.45, x1, y + 0.42, z0 + 0.95, pale ? White : Green);
                kit.Box(x0, y + 0.42, z0 + 0.35, x1, y + 0.85, z0 + 0.47, pale ? White : Green);
                for (var x = x0; x < x1; x += 0.6) fine.Box(x, y + 0.42, z0 + 0.34, x + 0.06, y + 0.9, z0 + 0.98, 0x1d5a30);
                fine.Box(x1 + 0.2, y, z0, x1 + 1.0, y + 0.42, z0 + depth / 2, 0x9d998f);
            }
        }
        kit.Box(-hl + 0.1, -0.2, -hz + 0.6, hl - 0.1, 12.4, -hz + 5, 0x3b4046);

        // the roof: a slab reaching over the seats, hung from white trusses on masts behind the facade
        Vector3 R(double x, double z, double over) => Kit.V(x, 17.9 + (15.6 - 17.9) * (z + hz) / (2 * hz + 0.8) + over, z);
        double zb = -hz - 0.6, zf = hz + 0.8;
        kit.Quad(R(-hl, zb, 0.45), R(hl, zb, 0.45), R(hl, zf, 0.45), R(-hl, zf, 0.45), Vector3.Up, 0xc7cbce, Skin.Metal);
        kit.Quad(R(-hl, zb, 0), R(hl, zb, 0), R(hl, zf, 0), R(-hl, zf, 0), Vector3.Down, 0x8d949a, Skin.Metal);
        kit.Quad(R(-hl, zf, 0), R(hl, zf, 0), R(hl, zf, 0.45), R(-hl, zf, 0.45), Vector3.Back, White);
        kit.Quad(R(-hl, zb, 0), R(hl, zb, 0), R(hl, zb, 0.45), R(-hl, zb, 0.45), Vector3.Forward, White);
        for (var x = -hl + 6; x < hl - 3; x += 11.2)
        {
            kit.Beam(Kit.V(x, 16.4, -hz + 0.4), Kit.V(x, 23.5, -hz + 0.4), 0.4, White, Skin.Metal);
            kit.Beam(Kit.V(x, 23.5, -hz + 0.4), R(x, hz - 1, 0.45), 0.18, White, Skin.Metal);
            kit.Beam(Kit.V(x, 23.5, -hz + 0.4), R(x, 0, 0.45), 0.14, White, Skin.Metal);
            kit.Beam(R(x, zb, 0.6), R(x, zf, 0.6), 0.3, White, Skin.Metal);
            fine.Box(x - 0.8, 15.2 + 0.0, hz - 0.4, x + 0.8, 15.55, hz, 0xfff0c0, Skin.Lamp);
        }
    }

    private void Masts(Kit kit)
    {
        foreach (var (x, y) in new[] { (1737.0, 1372.0), (1872.0, 1374.0), (1874.0, 1542.0), (1739.0, 1544.0) })
        {
            var at = Local(x, y);
            var toPitch = Math.Atan2(-at.Y, -at.X);
            kit.Shaft(at.X, at.Y, -0.5, 36, 0.8, 0.35, 10, Steel, Skin.Metal);
            kit.Box(at.X - 0.4, 33.2, at.Y - 3.2, at.X + 0.4, 36.8, at.Y + 3.2, Dark, Skin.Metal, toPitch);
            for (var i = -2; i <= 2; i++)
                for (var j = 0; j < 3; j++)
                {
                    double px = at.X + Math.Cos(toPitch) * 0.5 - Math.Sin(toPitch) * i * 1.15, pz = at.Y + Math.Sin(toPitch) * 0.5 + Math.Cos(toPitch) * i * 1.15;
                    kit.Box(px - 0.12, 33.5 + j * 1.1, pz - 0.42, px + 0.12, 34.3 + j * 1.1, pz + 0.42, 0xfff0c0, Skin.Lamp, toPitch);
                }
        }
    }

    public override IEnumerable<Sign> Signs()
    {
        for (var i = 0; i < Stands.Length; i++)
        {
            var place = Stand(i);
            var (_, _, _, depth, angle, gate) = Stands[i];
            yield return new(place * Kit.V(0, 17.1, -depth / 2 - 0.25), Mathf.Pi - (float)angle, i == 3 ? "EUROBORG" : gate, i == 3 ? 1.4f : 0.9f);
        }
    }
}

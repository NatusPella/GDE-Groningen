using System.Text.Json;

namespace Gde.Baker;

/// <summary>Barriers of closed roads (roadclosures3d.js) and the fronts of cafes and snack bars (eaterymesh.js, horecazaken.json).</summary>
internal sealed partial class DetailParts
{
    private void RoadBarriers()
    {
        const int red = 0xc8322b, white = 0xf1efe8, post = 0x4a4d52, segments = 6;
        foreach (var b in Barriers)
        {
            var group = Matrix.Place(b.X, 0, b.Y, -(b.Angle + Math.PI / 2));
            var piece = b.Width / segments;
            var bar = Box(piece, 0.14, 0.08);
            for (var i = 0; i < segments; i++)
                Capture(bar, group * Matrix.Place(-b.Width / 2 + piece * (i + 0.5), 1.0, 0), FromHex(i % 2 != 0 ? white : red), Near);
            var pole = Box(0.16, 1.25, 0.16);
            foreach (var s in (ReadOnlySpan<int>)[-1, 1])
                Capture(pole, group * Matrix.Place(s * (b.Width / 2 + 0.1), 1.25 / 2, 0), FromHex(post), Near);
            Count("barrierSpots");
        }
    }

    // ---------------------------------------------------------------- horeca

    /// <summary>Place, direction of the facade, its width, kind, name, and 1 when it is in a building.</summary>
    private readonly record struct Business(double X, double Y, double A, double W, int Kind, int Name, bool InBuilding);

    private static List<Business> Businesses(string game)
    {
        using var file = Json(DataSrc.Shared(game, "horecazaken.json"));
        return file.RootElement.GetProperty("zaken").EnumerateArray()
            .Select(z => new Business(z[0].GetDouble(), z[1].GetDouble(), z[2].GetDouble(), z[3].GetDouble(), (int)z[4].GetDouble(), (int)z[5].GetDouble(), z[6].GetDouble() == 1))
            .ToList();
    }

    private static readonly double[][] Awnings = [[0.55, 0.12, 0.12], [0.16, 0.38, 0.22], [0.9, 0.7, 0.12], [0.88, 0.45, 0.6]];
    private static readonly double[] Wood = [0.32, 0.2, 0.12], Wall = [0.62, 0.55, 0.45], Table = [0.55, 0.38, 0.22], Chair = [0.2, 0.25, 0.3],
        Chalk = [0.12, 0.14, 0.13], ChalkLine = [0.9, 0.9, 0.85];
    private static readonly int[] SignColours = [0x3b1d14, 0x17352a, 0xf0c020, 0xe87aa0], Letters = [0xf2d9a0, 0xf0ead2, 0x2a1608, 0xfffaf0];

    /// <summary>Flat arrays as the game builds them: positions and colours as floats.</summary>
    private sealed class Layer
    {
        public readonly List<float> Positions = [], Colors = [];
        public readonly List<int> Indices = [];

        public void Quad(ReadOnlySpan<P> corners, double[] c)
        {
            var first = Positions.Count / 3;
            foreach (var p in corners)
            {
                Positions.AddRange([(float)p.X, (float)p.Up, (float)p.Y]);
                Colors.AddRange([(float)Math.Pow(c[0], 2.2), (float)Math.Pow(c[1], 2.2), (float)Math.Pow(c[2], 2.2)]);
            }
            Indices.AddRange([first, first + 1, first + 2, first, first + 2, first + 3]);
        }

        public Shape Shape => new([.. Positions], [.. Indices], [.. Colors]);
    }

    // u along the facade, v out of it
    private readonly record struct Front(double X, double Y, double Nx, double Ny)
    {
        public double Tx => -Ny;
        public double Ty => Nx;

        public P At(double u, double v, double z) => new(X + u * Tx + v * Nx, z, Y + u * Ty + v * Ny);

        /// <summary>A crate with a foot at height z0.</summary>
        public void Crate(Layer layer, double ou, double ov, double z0, double du, double dv, double dz, double[] c)
        {
            var me = this;
            P Corner(double u, double v, double z) => me.At(ou + u, ov + v, z);
            double hu = du / 2, hv = dv / 2;
            P[] o = [Corner(-hu, -hv, z0), Corner(hu, -hv, z0), Corner(hu, hv, z0), Corner(-hu, hv, z0)];
            P[] t = [Corner(-hu, -hv, z0 + dz), Corner(hu, -hv, z0 + dz), Corner(hu, hv, z0 + dz), Corner(-hu, hv, z0 + dz)];
            layer.Quad([t[0], t[3], t[2], t[1]], c);
            for (var i = 0; i < 4; i++)
            {
                var j = (i + 1) % 4;
                layer.Quad([o[i], o[j], t[j], t[i]], c);
            }
        }

        /// <summary>A flat face, <paramref name="out_"/> metres before the wall.</summary>
        public void Face(Layer layer, double ou, double out_, double z0, double du, double dz, double[] c, bool turned = false)
        {
            P a = At(ou + -du / 2, out_, z0), b = At(ou + du / 2, out_, z0), d = At(ou + du / 2, out_, z0 + dz), e = At(ou + -du / 2, out_, z0 + dz);
            layer.Quad(turned ? [b, a, e, d] : [a, b, d, e], c);
        }
    }

    // horecanamen.js plekHash
    private static uint PlaceHash(double x, double y)
    {
        static uint Mix(uint n)
        {
            unchecked
            {
                var h = (n ^ 0x9e3779b9) * 2246822519;
                h ^= h >> 15;
                h *= 3266489917;
                return h ^ (h >> 13);
            }
        }
        return Mix(unchecked(Mix((uint)(int)JsMath.Round(x)) + Mix((uint)(int)(JsMath.Round(y) + 77))));
    }

    private void Horeca(DetailMap map, IEnumerable<Business> businesses)
    {
        double[] white = [1, 1, 1], glowing = [0.95, 0.8, 0.5];
        foreach (var z in businesses)
        {
            bool Free(double x, double y) => !(map.OnRoad(x, y, 0.4) || map.OnBuilding(x, y));
            Layer props = new(), board = new(), glow = new();
            var f = new Front(z.X, z.Y, Math.Cos(z.A), Math.Sin(z.A));
            // the hanging sign, read from both sides
            var bw = Math.Min(4.6, Math.Max(2.6, z.W * 0.7));
            double bh = bw / 4, height = z.InBuilding ? 3.15 : 2.9;
            // in front of the fascia of the shop front, which would cut it in half
            f.Face(board, 0, 0.2, height, bw, bh, white);
            f.Face(board, 0, 0.195, height, bw, bh, white, true);
            // a free-standing pavilion gets its own body
            if (!z.InBuilding)
            {
                f.Crate(props, 0, -1.5, 0, z.W, 3, 2.8, Wall);
                f.Crate(props, 0, -1.5, 2.8, z.W + 0.4, 3.4, 0.18, Wood);
            }
            f.Crate(props, 0, 0.6, 2.55, Math.Min(5, z.W * 0.8), 1.2, 0.09, Awnings[z.Kind]);
            f.Crate(props, 0, 0.04, 0, 1.0, 0.08, 2.1, Wood);
            foreach (var s in (ReadOnlySpan<int>)[-1, 1]) f.Face(glow, s * 1.9, 0.06, 0.9, 1.5, 1.2, glowing);
            f.Crate(props, 1.4, 1.1, 0, 0.6, 0.35, 0.95, Chalk);
            f.Face(props, 1.4, 1.29, 0.25, 0.5, 0.6, ChalkLine);
            if (z.Kind != 2)
            {
                var count = Math.Max(1, Math.Min(3, (int)Math.Floor(z.W / 4)));
                var hash = (int)PlaceHash(z.X, z.Y);
                for (var i = 0; i < count; i++)
                {
                    var ou = (i - (count - 1) / 2.0) * 2.4 + ((hash >> (i * 3)) % 3 - 1) * 0.15;
                    var ov = 2.1 + (i % 2) * 0.3;
                    double x = f.X + ou * f.Tx + ov * f.Nx, y = f.Y + ou * f.Ty + ov * f.Ny;
                    if (!(Free(x, y) && Free(x + 0.9 * f.Nx, y + 0.9 * f.Ny) && Free(x - 0.9 * f.Nx, y - 0.9 * f.Ny))) continue;
                    f.Crate(props, ou, ov, 0.7, 0.8, 0.8, 0.05, Table);
                    f.Crate(props, ou, ov, 0, 0.1, 0.1, 0.7, Table);
                    foreach (var sv in (ReadOnlySpan<double>)[-0.75, 0.75])
                    {
                        f.Crate(props, ou, ov + sv, 0.42, 0.4, 0.4, 0.05, Chair);
                        f.Crate(props, ou, ov + sv, 0, 0.06, 0.06, 0.42, Chair);
                    }
                }
            }
            var identity = Matrix.Place(0, 0, 0);
            Capture(props.Shape, identity, 0, Small);
            Capture(glow.Shape, identity, 0, Small);
            // the sign has one plain colour, not the colours of its corners
            Capture(new Shape([.. board.Positions], [.. board.Indices]), identity,
                FromHex(z.Kind >= 0 && z.Kind < SignColours.Length ? SignColours[z.Kind] : 0x2a2a2a), Small);
            var width = Math.Min(4.6, Math.Max(2.6, z.W * 0.7));
            Sign(z.X + f.Nx * 0.22, z.Y + f.Ny * 0.22, (z.InBuilding ? 3.15 : 2.9) + width / 8, f.Nx, f.Ny, width / 9, width * 0.92,
                z.Kind >= 0 && z.Kind < Letters.Length ? Letters[z.Kind] : 0xffffff,
                z.Name >= 0 && z.Name < HorecaNames.Length ? HorecaNames[z.Name] : "");
            Count("businesses");
        }
    }
}

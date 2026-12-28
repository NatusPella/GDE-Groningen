namespace Gde.Baker.Interiors;

/// <summary>The pane beside a front door (entrance.look): rank, kind and size, quantised (interiorlook.js).</summary>
internal readonly record struct PaneKey(double K, int Kind, int Wd, int Hd);

/// <summary>The colours of the room behind a pane (interiorlook.js homeLook).</summary>
internal sealed record Look(int Wall, int Floor, int Accent, int Fabric, int Furniture, int? Rug, bool Carpet, int Wood);

internal static class Looks
{
    public const int PaneHome = 0, PaneGround = 1, PaneShop = 2, PaneOffice = 3;

    // IG_WALL, IG_FABRIC and IG_WOOD after the world palette, as 0xrrggbb
    private static readonly int[] Walls = [0xf5e8c2, 0xedd4b0, 0xb5e8c2, 0xa3d9f5, 0xf2e09c, 0xe6bdad, 0xd1c4d9, 0x85d1d6];
    private static readonly int[] Fabrics = [0xc93b38, 0x529e59, 0xf2c236, 0x336bb8, 0x299e9e, 0xcc788a, 0xeb8033, 0x82669e];
    private static readonly int[] Woods = [0xd1944d, 0xdec294, 0x945c33, 0x8fbfcc];
    private const int OfficeWall = 0xe3e3e0, OfficeFloor = 0x303d45;

    // the palette values of the shader have two decimals
    private static double Channel(int rgb, int shift) => Js.Round(((rgb >> shift) & 255) / 255.0 * 100) / 100;
    private static int Scaled(int rgb, double by) =>
        ((int)Js.Round(Channel(rgb, 16) * by * 255) << 16) | ((int)Js.Round(Channel(rgb, 8) * by * 255) << 8) | (int)Js.Round(Channel(rgb, 0) * by * 255);

    public static PaneKey Key(double rank, int kind, double w, double h)
    {
        var r = Math.Min(0.999, Math.Max(0, rank));
        double k = kind == PaneShop ? (int)Math.Floor(r * 32) << 3 : Math.Floor(r * 256);
        return new PaneKey(k, kind, (int)Math.Min(63, Math.Max(1, Js.Round(w * 10))), (int)Math.Min(63, Math.Max(1, Js.Round(h * 10))));
    }

    private static uint HashU(uint x)
    {
        unchecked
        {
            x ^= x >> 16;
            x *= 0x7feb352d;
            x ^= x >> 15;
            x *= 0x846ca68b;
            x ^= x >> 16;
            return x;
        }
    }

    private static double Frac(double x) => x - Math.Floor(x);

    private static Look Room(PaneKey k)
    {
        var s1 = (HashU(Js.ToUint32((k.K * 8 + k.Kind) * 977 + k.Wd * 61 + k.Hd)) >> 8) / 16777216.0;
        double Next(double m, double a) => Frac((float)((float)(s1 * m) + a));
        double s2 = Next(13.37, 0.21), s3 = Next(71.93, 0.47), s4 = Next(31.17, 0.83), s5 = Next(5.71, 0.13);
        var ground = k.Kind == PaneGround;
        var office = k.Kind == PaneOffice;
        var furniture = (int)Math.Floor(s2 * 4.99);
        if (furniture == 3 && ground) furniture = 0;
        var carpet = s3 < 0.22;
        var fabric = Fabrics[(int)Math.Floor(s4 * 7.99)];
        return new Look(
            office ? OfficeWall : Walls[(int)Math.Floor(s1 * 7.99)],
            office ? OfficeFloor : carpet ? Scaled(Fabrics[(int)Math.Floor(s2 * 7.99)], 0.8) : Woods[(int)Math.Floor(s3 * 3.99)],
            fabric, fabric, furniture,
            s4 > 0.45 ? Fabrics[(int)Math.Floor(s4 * 7.99)] : null,
            carpet, Woods[(int)Math.Floor(s5 * 3.99)]);
    }

    /// <summary>The look of a home or office: from the pane beside the door, or by seed.</summary>
    public static Look Home(PaneKey? pane, double seed01) => Room(pane ?? Key(seed01, PaneGround, 1.2, 1.3));
}

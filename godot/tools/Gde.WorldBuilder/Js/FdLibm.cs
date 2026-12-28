namespace Gde.WorldBuilder;

/// <summary>
/// Sine, cosine, arctangent of fdlibm (Sun Microsystems, 1993: "Permission to use, copy, modify, and distribute this
/// software is freely granted, provided that this notice is preserved"), which V8 uses for Math. The .NET runtime calls
/// the C library instead and differs in the last bit for some inputs.
/// </summary>
internal static class FdLibm
{
    private static int Hi(double x) => (int)(BitConverter.DoubleToInt64Bits(x) >> 32);
    private static uint Lo(double x) => (uint)BitConverter.DoubleToInt64Bits(x);
    private static double Make(int hi, uint lo) => BitConverter.Int64BitsToDouble((long)hi << 32 | lo);

    private static double KernelSin(double x, double y, bool tail)
    {
        const double s1 = -1.66666666666666324348e-01, s2 = 8.33333333332248946124e-03, s3 = -1.98412698298579493134e-04,
            s4 = 2.75573137070700676789e-06, s5 = -2.50507602534068634195e-08, s6 = 1.58969099521155010221e-10;
        if ((Hi(x) & 0x7fffffff) < 0x3e400000 && (int)x == 0) return x;
        var z = x * x;
        var v = z * x;
        var r = s2 + z * (s3 + z * (s4 + z * (s5 + z * s6)));
        return !tail ? x + v * (s1 + z * r) : x - ((z * (0.5 * y - v * r) - y) - v * s1);
    }

    private static double KernelCos(double x, double y)
    {
        const double c1 = 4.16666666666666019037e-02, c2 = -1.38888888888741095749e-03, c3 = 2.48015872894767294178e-05,
            c4 = -2.75573143513906633035e-07, c5 = 2.08757232129817482790e-09, c6 = -1.13596475577881948265e-11;
        var ix = Hi(x) & 0x7fffffff;
        if (ix < 0x3e400000 && (int)x == 0) return 1;
        var z = x * x;
        var r = z * (c1 + z * (c2 + z * (c3 + z * (c4 + z * (c5 + z * c6)))));
        if (ix < 0x3FD33333) return 1 - (0.5 * z - (z * r - x * y));
        var qx = ix > 0x3fe90000 ? 0.28125 : Make(ix - 0x00200000, 0);
        var hz = 0.5 * z - qx;
        var a = 1 - qx;
        return a - (hz - (z * r - x * y));
    }

    private static readonly int[] TwoOverPi =
    [
        0xA2F983, 0x6E4E44, 0x1529FC, 0x2757D1, 0xF534DD, 0xC0DB62, 0x95993C, 0x439041, 0xFE5163, 0xABDEBB, 0xC561B7,
        0x246E3A, 0x424DD2, 0xE00649, 0x2EEA09, 0xD1921C, 0xFE1DEB, 0x1CB129, 0xA73EE8, 0x8235F5, 0x2EBB44, 0x84E99C,
        0x7026B4, 0x5F7E41, 0x3991D6, 0x398353, 0x39F49C, 0x845F8B, 0xBDF928, 0x3B1FF8, 0x97FFDE, 0x05980F, 0xEF2F11,
        0x8B5A0A, 0x6D1F6D, 0x367ECF, 0x27CB09, 0xB74F46, 0x3F669E, 0x5FEA2D, 0x7527BA, 0xC7EBE5, 0xF17B3D, 0x0739F7,
        0x8A5292, 0xEA6BFB, 0x5FB11F, 0x8D5D08, 0x560330, 0x46FC7B, 0x6BABF0, 0xCFBC20, 0x9AF436, 0x1DA9E3, 0x91615E,
        0xE61B08, 0x659985, 0x5F14A0, 0x68408D, 0xFFD880, 0x4D7327, 0x310606, 0x1556CA, 0x73A8C9, 0x60E27B, 0xC08C6B,
    ];

    private static readonly double[] PiOver2 =
    [
        1.57079625129699707031e+00, 7.54978941586159635335e-08, 5.39030252995776476554e-15, 3.28200341580791294123e-22,
        1.27065575308067607349e-29, 1.22933308981111328932e-36, 2.73370053816464559624e-44, 2.16741683877804819444e-51,
    ];

    private static int RemPio2(double x, out double y0, out double y1)
    {
        const double invpio2 = 6.36619772367581382433e-01, pio2_1 = 1.57079632673412561417e+00, pio2_1t = 6.07710050650619224932e-11,
            pio2_2 = 6.07710050630396597660e-11, pio2_2t = 2.02226624879595063154e-21, pio2_3 = 2.02226624871116645580e-21,
            pio2_3t = 8.47842766036889956997e-32, two24 = 16777216.0;
        var hx = Hi(x);
        var ix = hx & 0x7fffffff;
        if (ix <= 0x413921fb)
        {
            var t = Math.Abs(x);
            var n = (int)(t * invpio2 + 0.5);
            double fn = n;
            var r = t - fn * pio2_1;
            var w = fn * pio2_1t;
            var j = ix >> 20;
            y0 = r - w;
            var i = j - ((Hi(y0) >> 20) & 0x7ff);
            if (i > 16)
            {
                var u = r;
                w = fn * pio2_2;
                r = u - w;
                w = fn * pio2_2t - ((u - r) - w);
                y0 = r - w;
                i = j - ((Hi(y0) >> 20) & 0x7ff);
                if (i > 49)
                {
                    u = r;
                    w = fn * pio2_3;
                    r = u - w;
                    w = fn * pio2_3t - ((u - r) - w);
                    y0 = r - w;
                }
            }
            y1 = (r - y0) - w;
            if (hx >= 0) return n;
            y0 = -y0;
            y1 = -y1;
            return -n;
        }
        var e0 = (ix >> 20) - 1046;
        var z = Make(ix - (e0 << 20), Lo(x));
        Span<double> tx = stackalloc double[3];
        for (var i = 0; i < 2; i++)
        {
            tx[i] = (int)z;
            z = (z - tx[i]) * two24;
        }
        tx[2] = z;
        var nx = 3;
        while (tx[nx - 1] == 0) nx--;
        var q = KernelRemPio2(tx[..nx], e0, out y0, out y1);
        if (hx >= 0) return q;
        y0 = -y0;
        y1 = -y1;
        return -q;
    }

    // precision 2 (double in two parts), as fdlibm calls it
    private static int KernelRemPio2(ReadOnlySpan<double> x, int e0, out double y0, out double y1)
    {
        const double two24 = 16777216.0, twon24 = 5.96046447753906250000e-08;
        const int jk = 4, jp = 4;
        Span<int> iq = stackalloc int[20];
        Span<double> f = stackalloc double[20], fq = stackalloc double[20], q = stackalloc double[20];
        var jx = x.Length - 1;
        var jv = (e0 - 3) / 24;
        if (jv < 0) jv = 0;
        var q0 = e0 - 24 * (jv + 1);
        for (int i = 0, j = jv - jx; i <= jx + jk; i++, j++) f[i] = j < 0 ? 0 : TwoOverPi[j];
        for (var i = 0; i <= jk; i++)
        {
            double fw = 0;
            for (var j = 0; j <= jx; j++) fw += x[j] * f[jx + i - j];
            q[i] = fw;
        }
        var jz = jk;
        int n, ih;
        double z;
        while (true)
        {
            z = q[jz];
            for (int i = 0, j = jz; j > 0; i++, j--)
            {
                double fw = (int)(twon24 * z);
                iq[i] = (int)(z - two24 * fw);
                z = q[j - 1] + fw;
            }
            z = Math.ScaleB(z, q0);
            z -= 8.0 * Math.Floor(z * 0.125);
            n = (int)z;
            z -= n;
            ih = 0;
            if (q0 > 0)
            {
                var i = iq[jz - 1] >> (24 - q0);
                n += i;
                iq[jz - 1] -= i << (24 - q0);
                ih = iq[jz - 1] >> (23 - q0);
            }
            else if (q0 == 0) ih = iq[jz - 1] >> 23;
            else if (z >= 0.5) ih = 2;
            if (ih > 0)
            {
                n += 1;
                var carry = 0;
                for (var i = 0; i < jz; i++)
                {
                    var j = iq[i];
                    if (carry == 0)
                    {
                        if (j != 0) { carry = 1; iq[i] = 0x1000000 - j; }
                    }
                    else iq[i] = 0xffffff - j;
                }
                if (q0 == 1) iq[jz - 1] &= 0x7fffff;
                else if (q0 == 2) iq[jz - 1] &= 0x3fffff;
                if (ih == 2)
                {
                    z = 1 - z;
                    if (carry != 0) z -= Math.ScaleB(1.0, q0);
                }
            }
            if (z != 0) break;
            var bits = 0;
            for (var i = jz - 1; i >= jk; i--) bits |= iq[i];
            if (bits != 0) break;
            var k = 1;
            while (iq[jk - k] == 0) k++;
            for (var i = jz + 1; i <= jz + k; i++)
            {
                f[jx + i] = TwoOverPi[jv + i];
                double fw = 0;
                for (var j = 0; j <= jx; j++) fw += x[j] * f[jx + i - j];
                q[i] = fw;
            }
            jz += k;
        }
        if (z == 0)
        {
            jz -= 1;
            q0 -= 24;
            while (iq[jz] == 0) { jz--; q0 -= 24; }
        }
        else
        {
            z = Math.ScaleB(z, -q0);
            if (z >= two24)
            {
                double fw = (int)(twon24 * z);
                iq[jz] = (int)(z - two24 * fw);
                jz += 1;
                q0 += 24;
                iq[jz] = (int)fw;
            }
            else iq[jz] = (int)z;
        }
        var scale = Math.ScaleB(1.0, q0);
        for (var i = jz; i >= 0; i--)
        {
            q[i] = scale * iq[i];
            scale *= twon24;
        }
        for (var i = jz; i >= 0; i--)
        {
            double fw = 0;
            for (var k = 0; k <= jp && k <= jz - i; k++) fw += PiOver2[k] * q[i + k];
            fq[jz - i] = fw;
        }
        double sum = 0;
        for (var i = jz; i >= 0; i--) sum += fq[i];
        y0 = ih == 0 ? sum : -sum;
        sum = fq[0] - sum;
        for (var i = 1; i <= jz; i++) sum += fq[i];
        y1 = ih == 0 ? sum : -sum;
        return n & 7;
    }

    public static double Sin(double x)
    {
        var ix = Hi(x) & 0x7fffffff;
        if (ix <= 0x3fe921fb) return KernelSin(x, 0, false);
        if (ix >= 0x7ff00000) return double.NaN;
        var n = RemPio2(x, out var a, out var b);
        return (n & 3) switch { 0 => KernelSin(a, b, true), 1 => KernelCos(a, b), 2 => -KernelSin(a, b, true), _ => -KernelCos(a, b) };
    }

    public static double Cos(double x)
    {
        var ix = Hi(x) & 0x7fffffff;
        if (ix <= 0x3fe921fb) return KernelCos(x, 0);
        if (ix >= 0x7ff00000) return double.NaN;
        var n = RemPio2(x, out var a, out var b);
        return (n & 3) switch { 0 => KernelCos(a, b), 1 => -KernelSin(a, b, true), 2 => -KernelCos(a, b), _ => KernelSin(a, b, true) };
    }

    private static readonly double[] AtanHi = [4.63647609000806093515e-01, 7.85398163397448278999e-01, 9.82793723247329054082e-01, 1.57079632679489655800e+00];
    private static readonly double[] AtanLo = [2.26987774529616870924e-17, 3.06161699786838301793e-17, 1.39033110312309984516e-17, 6.12323399573676603587e-17];
    private static readonly double[] At =
    [
        3.33333333333329318027e-01, -1.99999999998764832476e-01, 1.42857142725034663711e-01, -1.11111104054623557880e-01,
        9.09088713343650656196e-02, -7.69187620504482999495e-02, 6.66107313738753120669e-02, -5.83357013379057348645e-02,
        4.97687799461593236017e-02, -3.65315727442169155270e-02, 1.62858201153657823623e-02,
    ];

    public static double Atan(double x)
    {
        var hx = Hi(x);
        var ix = hx & 0x7fffffff;
        int id;
        if (ix >= 0x44100000)
        {
            if (double.IsNaN(x)) return x + x;
            return hx > 0 ? AtanHi[3] + AtanLo[3] : -AtanHi[3] - AtanLo[3];
        }
        if (ix < 0x3fdc0000)
        {
            if (ix < 0x3e200000) return x;
            id = -1;
        }
        else
        {
            x = Math.Abs(x);
            if (ix < 0x3ff30000)
            {
                if (ix < 0x3fe60000) { id = 0; x = (2 * x - 1) / (2 + x); }
                else { id = 1; x = (x - 1) / (x + 1); }
            }
            else if (ix < 0x40038000) { id = 2; x = (x - 1.5) / (1 + 1.5 * x); }
            else { id = 3; x = -1.0 / x; }
        }
        var z = x * x;
        var w = z * z;
        var s1 = z * (At[0] + w * (At[2] + w * (At[4] + w * (At[6] + w * (At[8] + w * At[10])))));
        var s2 = w * (At[1] + w * (At[3] + w * (At[5] + w * (At[7] + w * At[9]))));
        if (id < 0) return x - x * (s1 + s2);
        z = AtanHi[id] - (x * (s1 + s2) - AtanLo[id] - x);
        return hx < 0 ? -z : z;
    }

    public static double Atan2(double y, double x)
    {
        const double tiny = 1.0e-300, pio4 = 7.8539816339744827900e-01, pio2 = 1.5707963267948965580e+00,
            pi = 3.1415926535897931160e+00, piLo = 1.2246467991473531772e-16;
        if (double.IsNaN(x) || double.IsNaN(y)) return x + y;
        int hx = Hi(x), hy = Hi(y);
        uint lx = Lo(x), ly = Lo(y);
        int ix = hx & 0x7fffffff, iy = hy & 0x7fffffff;
        if (x == 1.0) return Atan(y);
        var m = ((hy >> 31) & 1) | ((hx >> 30) & 2);
        if ((iy | (int)ly) == 0)
            return m switch { 0 or 1 => y, 2 => pi + tiny, _ => -pi - tiny };
        if ((ix | (int)lx) == 0) return hy < 0 ? -pio2 - tiny : pio2 + tiny;
        if (ix == 0x7ff00000)
        {
            if (iy == 0x7ff00000)
                return m switch { 0 => pio4 + tiny, 1 => -pio4 - tiny, 2 => 3 * pio4 + tiny, _ => -3 * pio4 - tiny };
            return m switch { 0 => 0.0, 1 => -0.0, 2 => pi + tiny, _ => -pi - tiny };
        }
        if (iy == 0x7ff00000) return hy < 0 ? -pio2 - tiny : pio2 + tiny;
        var k = (iy - ix) >> 20;
        double z;
        if (k > 60) z = pio2 + 0.5 * piLo;
        else if (hx < 0 && k < -60) z = 0.0;
        else z = Atan(Math.Abs(y / x));
        return m switch { 0 => z, 1 => -z, 2 => pi - (z - piLo), _ => (z - piLo) - pi };
    }
}

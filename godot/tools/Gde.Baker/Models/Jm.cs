namespace Gde.Baker.Models;

/// <summary>
/// Math as V8 does it, for the model builders: a builder must give the triangles the JavaScript builder gave, and several
/// choose colours and shapes by a hash of a sine. Never call Math.Sin, Math.Cos, Math.Atan2 or Math.Round in a builder:
/// use these (Math.Sqrt, Abs, Floor, Ceiling, Min and Max are the same in both).
/// </summary>
internal static class Jm
{
    public const double Pi = Math.PI, Tau = Math.PI * 2;

    public static double Sin(double x) => FdLibm.Sin(x);

    public static double Cos(double x) => FdLibm.Cos(x);

    public static double Atan(double x) => FdLibm.Atan(x);

    /// <summary>Math.asin as V8 computes it (fdlibm __ieee754_asin).</summary>
    public static double Asin(double x)
    {
        const double pio2Hi = 1.57079632679489655800e+00, pio2Lo = 6.12323399573676603587e-17, pio4Hi = 7.85398163397448278999e-01;
        static double P(double t) => t * (1.66666666666666657415e-01 + t * (-3.25565818622400915405e-01 + t * (2.01212532134862925881e-01
            + t * (-4.00555345006794114027e-02 + t * (7.91534994289814532176e-04 + t * 3.47933107596021167570e-05)))));
        static double Q(double t) => 1.0 + t * (-2.40339491173441421878e+00 + t * (2.02094576023350569471e+00
            + t * (-6.88283971605453293030e-01 + t * 7.70381505559019352791e-02)));
        var hx = (int)(BitConverter.DoubleToInt64Bits(x) >> 32);
        var ix = hx & 0x7fffffff;
        if (ix >= 0x3ff00000) return Math.Abs(x) == 1 ? x * pio2Hi + x * pio2Lo : double.NaN;
        if (ix < 0x3fe00000)
        {
            if (ix < 0x3e400000) return x;
            var t2 = x * x;
            return x + x * (P(t2) / Q(t2));
        }
        var t = (1.0 - Math.Abs(x)) * 0.5;
        double p = P(t), q = Q(t), root = Math.Sqrt(t), result;
        if (ix >= 0x3FEF3333) result = pio2Hi - (2.0 * (root + root * (p / q)) - pio2Lo);
        else
        {
            var w = BitConverter.Int64BitsToDouble(BitConverter.DoubleToInt64Bits(root) & unchecked((long)0xffffffff00000000));
            var c = (t - w * w) / (root + w);
            var a = 2.0 * root * (p / q) - (pio2Lo - 2.0 * c);
            var b = pio4Hi - 2.0 * w;
            result = pio4Hi - (a - b);
        }
        return hx > 0 ? result : -result;
    }

    public static double Atan2(double y, double x) => FdLibm.Atan2(y, x);

    /// <summary>Math.round: half goes up (C# rounds half to even).</summary>
    public static double Round(double x) => JsMath.Round(x);

    public static double Hypot(double a, double b) => JsMath.Hypot(a, b);

    /// <summary>Math.hypot of three numbers as V8 computes it.</summary>
    public static double Hypot(double a, double b, double c)
    {
        a = Math.Abs(a);
        b = Math.Abs(b);
        c = Math.Abs(c);
        var max = Math.Max(a, Math.Max(b, c));
        if (max == 0) return 0;
        double sum = 0, compensation = 0;
        foreach (var v in (ReadOnlySpan<double>)[a, b, c])
        {
            var n = v / max;
            var summand = n * n - compensation;
            var preliminary = sum + summand;
            compensation = preliminary - sum - summand;
            sum = preliminary;
        }
        return Math.Sqrt(sum) * max;
    }

    /// <summary>hash2 of game/js/rng.js.</summary>
    public static double Hash2(double a, double b)
    {
        var h = Sin(a * 127.1 + b * 311.7) * 43758.5453;
        return h - Math.Floor(h);
    }

    /// <summary>hash3 of game/js/rng.js.</summary>
    public static double Hash3(double a, double b, double c)
    {
        var h = Sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
        return h - Math.Floor(h);
    }
}

/// <summary>mulberry32 of game/js/rng.js.</summary>
internal sealed class Mulberry32(uint seed)
{
    private uint _a = seed;

    public double Next()
    {
        unchecked
        {
            _a += 0x6D2B79F5;
            var t = _a;
            t = (t ^ (t >> 15)) * (t | 1);
            t ^= t + (t ^ (t >> 7)) * (t | 61);
            return (t ^ (t >> 14)) / 4294967296.0;
        }
    }
}

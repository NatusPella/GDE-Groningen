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

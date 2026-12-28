using System.Globalization;

namespace Gde.Baker.Interiors;

/// <summary>The rest of JavaScript the interior code leans on: its seeded generators (rng.js) and how it writes a number.</summary>
internal static class Js
{
    /// <summary>rng.js hash2: the sin hash, 0..1.</summary>
    public static double Hash2(double a, double b)
    {
        var h = Fdlibm.Sin(a * 127.1 + b * 311.7) * 43758.5453;
        return h - Math.Floor(h);
    }

    /// <summary>rng.js hash3.</summary>
    public static double Hash3(double a, double b, double c)
    {
        var h = Fdlibm.Sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
        return h - Math.Floor(h);
    }

    /// <summary>Math.hypot (JsMath.cs).</summary>
    public static double Hypot(double a, double b) => JsMath.Hypot(a, b);

    /// <summary>Math.round: half goes up.</summary>
    public static double Round(double x) => JsMath.Round(x);

    /// <summary>v &gt;&gt;&gt; 0 of a finite number.</summary>
    public static uint ToUint32(double v)
    {
        if (!double.IsFinite(v)) return 0;
        var m = Math.Truncate(v) % 4294967296.0;
        if (m < 0) m += 4294967296.0;
        return (uint)m;
    }

    /// <summary>String(number), as a template literal writes it.</summary>
    public static string Num(double v)
    {
        if (double.IsNaN(v)) return "NaN";
        if (double.IsPositiveInfinity(v)) return "Infinity";
        if (double.IsNegativeInfinity(v)) return "-Infinity";
        if (v == 0) return "0";
        // the shortest digits that round-trip are the same in both; only the notation differs
        var shortest = Math.Abs(v).ToString("R", CultureInfo.InvariantCulture);
        var e = shortest.IndexOf('E');
        var mantissa = e < 0 ? shortest : shortest[..e];
        var exponent = e < 0 ? 0 : int.Parse(shortest[(e + 1)..], CultureInfo.InvariantCulture);
        var dot = mantissa.IndexOf('.');
        var digits = dot < 0 ? mantissa : mantissa.Remove(dot, 1);
        var point = (dot < 0 ? mantissa.Length : dot) + exponent; // digits before the decimal point
        var lead = digits.Length - digits.TrimStart('0').Length;
        digits = digits.Trim('0');
        point -= lead;
        var sign = v < 0 ? "-" : "";
        if (point > 21 || point <= -6)
        {
            var tail = digits.Length > 1 ? "." + digits[1..] : "";
            var x = point - 1;
            return $"{sign}{digits[0]}{tail}e{(x < 0 ? "-" : "+")}{Math.Abs(x)}";
        }
        if (point <= 0) return sign + "0." + new string('0', -point) + digits;
        if (point >= digits.Length) return sign + digits + new string('0', point - digits.Length);
        return sign + digits[..point] + "." + digits[point..];
    }
}

/// <summary>rng.js mulberry32.</summary>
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

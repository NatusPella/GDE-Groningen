namespace Gde.Environment;

public enum SummerKind { Helder, Hitte, Bewolkt, Bui, Bries, Zacht }

/// <summary>What a calendar day and clock add on top of the weather machine. All 0..1 except temperature and wind angle.</summary>
public readonly record struct SummerLayer(
    SummerKind Kind, double TempC, double Heat, double Overcast, double Rain, bool Thunder, double Mist,
    double Rainbow, double Glow, double Flies, double Wind, double WindAngle);

/// <summary>Summer variety per day (game/js/summerday.js): a pure function of day and clock, the same for everyone.</summary>
public static class Summer
{
    public const double MinTempC = 14, MaxRain = 0.85;
    private static readonly double[] Weight = [0.24, 0.16, 0.18, 0.16, 0.14, 0.12];
    private static readonly double[] BaseTemp = [25, 31, 20, 24, 21, 22];

    private static double Hash(int day, int channel)
    {
        unchecked
        {
            var a = (uint)((day + 1) * (int)0x9E3779B1) ^ (uint)((channel + 7) * (int)0x85EBCA6B);
            a = (a ^ (a >> 15)) * (a | 1);
            a ^= a + (a ^ (a >> 7)) * (a | 61);
            return (a ^ (a >> 14)) / 4294967296.0;
        }
    }

    private static SummerKind Pick(int day)
    {
        var r = Hash(day, 1);
        for (var k = 0; k < Weight.Length; k++)
        {
            r -= Weight[k];
            if (r < 0) return (SummerKind)k;
        }
        return SummerKind.Helder;
    }

    public static SummerKind KindOf(int day)
    {
        var s = Pick(day);
        if (s is SummerKind.Bui or SummerKind.Hitte && Pick(day - 1) == s) return Hash(day, 2) < 0.5 ? SummerKind.Zacht : SummerKind.Helder;
        return s;
    }

    /// <summary>How parched the grass is 0..1: every hot day of the past week yellows it, a shower brings it back.</summary>
    public static double Drought(int day, double hour)
    {
        double At(int d)
        {
            double sum = 0;
            for (var back = 0; back < 6; back++)
            {
                var kind = KindOf(d - back);
                sum += (1 - back / 6.0) * (kind == SummerKind.Hitte ? 0.55 : kind == SummerKind.Bui ? -0.6 : kind == SummerKind.Helder ? 0.12 : 0);
            }
            return Math.Clamp(sum, 0, 1);
        }
        // eased over midnight, so the colour never jumps
        var t = DayClock.WrapHour(hour) / 24;
        return At(day - 1) + (At(day) - At(day - 1)) * t;
    }

    public static double Temperature(SummerKind kind, double hour)
    {
        var curve = 0.5 + 0.5 * Math.Cos((DayClock.WrapHour(hour) - 15) / 24 * Math.PI * 2);
        return Math.Max(MinTempC, BaseTemp[(int)kind] - 8 * (1 - curve));
    }

    public static SummerLayer Layer(int day, double hour, double declination)
    {
        var kind = KindOf(day);
        var start = 13 + Hash(day, 3) * 5.5;
        var length = 0.5 + Hash(day, 4) * 0.8;
        var thunderDay = kind == SummerKind.Bui && Hash(day, 5) < 0.55;
        var mistDay = kind is SummerKind.Helder or SummerKind.Zacht or SummerKind.Hitte && Hash(day, 6) < (kind == SummerKind.Hitte ? 0.25 : 0.4);
        var windAngle = Hash(day, 7) * Math.PI * 2;
        var wind = kind == SummerKind.Bries ? 0.65 + Hash(day, 8) * 0.35 : 0.15 + Hash(day, 8) * 0.3;
        var peak = thunderDay ? MaxRain : 0.55;

        var u = DayClock.WrapHour(hour);
        var sun = Sun.ElevationDegrees(u, declination);
        var daylight = Sun.SmoothStep(-2, 12, sun);
        var temp = Temperature(kind, u);
        var heat = kind == SummerKind.Hitte ? Math.Clamp((temp - 27) / 5, 0, 1) * daylight : 0;

        var clouds = kind switch { SummerKind.Bewolkt => 0.55 + 0.1 * Math.Sin(u * 0.9 + windAngle), SummerKind.Zacht => 0.18, SummerKind.Bries => 0.25, _ => 0.0 };
        var after = u - (start + length);
        double rain = 0;
        if (kind == SummerKind.Bui)
        {
            var build = Sun.SmoothStep(start - 1.2, start - 0.1, u);
            var fade = 1 - Sun.SmoothStep(start + length, start + length + 0.25, u);
            var clearing = 1 - Sun.SmoothStep(start + length + 0.05, start + length + 0.9, u);
            clouds = Math.Max(clouds, 0.2 + 0.7 * build * clearing);
            rain = peak * Sun.SmoothStep(start - 0.2, start + 0.1, u) * fade;
        }
        clouds = Math.Clamp(clouds, 0, 1);
        rain = Math.Min(rain, MaxRain);
        var mist = mistDay && u < 12 ? 0.5 * Sun.SmoothStep(-7, -1, sun) * (1 - Sun.SmoothStep(8, 22, sun)) : 0;
        var rainbow = kind == SummerKind.Bui && after > 0 && after < 0.75 && sun > 2 && sun < 42
            ? Sun.SmoothStep(0, 0.1, after) * (1 - Sun.SmoothStep(0.45, 0.75, after)) * (1 - Math.Clamp((clouds - 0.3) / 0.5, 0, 1))
            : 0;
        var dry = (1 - Math.Clamp(rain * 3, 0, 1)) * (1 - Math.Clamp((clouds - 0.3) / 0.4, 0, 1));
        var warm = kind switch { SummerKind.Hitte => 1.0, SummerKind.Helder => 0.8, SummerKind.Zacht => 0.6, SummerKind.Bries => 0.35, SummerKind.Bui => 0.3, _ => 0.2 };
        var glow = u >= 16 ? Sun.SmoothStep(25, 10, sun) * Sun.SmoothStep(-8, -1, sun) * dry * warm : 0;
        var flies = u >= 17 ? Math.Max(0, Sun.SmoothStep(8, 0, sun) * Sun.SmoothStep(-9, -3, sun) * (1 - Sun.SmoothStep(-3, -12, sun)) * dry * warm * (1 - 0.8 * wind)) : 0;

        return new SummerLayer(kind, temp, heat, clouds, rain, thunderDay && rain >= 0.75, mist, rainbow, glow, flies, wind, windAngle);
    }
}

using Gde.Core;

namespace Gde.CityLife;

public enum VenueKind { Cafe, Snack, Church }

/// <summary>
/// Cafés, snack bars and churches that are open (venuelife.js): music and people in the evening and the night, a queue
/// for chips after closing time and a few people at the open church. Pure, from the hour and the weekday alone.
/// </summary>
public static class Nightlife
{
    public const double MinDistance = 22, MaxDistance = 110, MusicRange = 55;
    public const int MaxGroups = 4;

    private static double Norm(double h) => (h % 24 + 24) % 24;

    private static double Smooth(double a, double b, double x)
    {
        var t = Math.Clamp((x - a) / (b - a), 0, 1);
        return t * t * (3 - 2 * t);
    }

    /// <summary>The hours before six belong to the evening before. 0 is Sunday.</summary>
    private static (double Hour, double Late, int Weekday) Evening(double hour, int weekday)
    {
        var h = Norm(hour);
        var wd = ((weekday % 7) + 7) % 7;
        return h < 6 ? (h, h + 24, (wd + 6) % 7) : (h, h, wd);
    }

    private static bool Weekend(int wd) => wd is 4 or 5 or 6;

    public static bool Open(VenueKind kind, double hour, int weekday)
    {
        var (h, late, wd) = Evening(hour, weekday);
        return kind switch
        {
            VenueKind.Cafe => late >= 11 && late < (Weekend(wd) ? 27 : 25.5),
            VenueKind.Snack => late >= 11 && late < (Weekend(wd) ? 28.5 : 26),
            _ => wd == 0 ? h >= 9 && h < 17 : h >= 10 && h < 17,
        };
    }

    public static double MusicLevel(double hour, int weekday)
    {
        if (!Open(VenueKind.Cafe, hour, weekday)) return 0;
        var (_, late, wd) = Evening(hour, weekday);
        var close = Weekend(wd) ? 27 : 25.5;
        return Math.Clamp(Smooth(19.5, 23, late) * (1 - Smooth(close - 0.6, close, late)) * (Weekend(wd) ? 1 : 0.7), 0, 1);
    }

    /// <summary>How busy it is at the door, 0 to 1.</summary>
    public static double Crowd(VenueKind kind, double hour, int weekday, double wet = 0)
    {
        if (!Open(kind, hour, weekday)) return 0;
        var (h, late, wd) = Evening(hour, weekday);
        var dry = 1 - Math.Clamp(wet, 0, 1) * 0.6;
        switch (kind)
        {
            case VenueKind.Cafe: return Math.Max(0.15 * Smooth(15, 18, late), MusicLevel(hour, weekday)) * dry;
            case VenueKind.Snack:
                double out_ = Weekend(wd) ? 27 : 25.5, shut = Weekend(wd) ? 28.5 : 26;
                var rush = Smooth(out_ - 0.6, out_ + 0.1, late) * (1 - Smooth(shut - 0.6, shut, late));
                var dinner = 0.35 * Smooth(17, 18, late) * (1 - Smooth(19.5, 20.5, late));
                return Math.Max(rush * (Weekend(wd) ? 1 : 0.6), dinner) * dry;
            default:
                var service = wd == 0 ? Smooth(9.2, 9.6, h) * (1 - Smooth(11.2, 11.8, h)) : 0;
                return Math.Max(service, 0.25) * dry;
        }
    }

    public static int GroupSize(double crowd, double roll) => Math.Clamp(2 + (int)Math.Floor(roll * 2 + crowd * 2), 2, 5);
}

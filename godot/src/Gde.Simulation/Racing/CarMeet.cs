using Gde.Core;
using Gde.Vehicles;

namespace Gde.Racing;

public readonly record struct MeetSite(string Id, double X, double Y, double Radius);

/// <summary>The visible tuning of a car: parts and a paint of <see cref="TrafficLooks"/>.</summary>
public readonly record struct TunedLook(TuningParts Parts, int Paint);

/// <summary>
/// The car meet and the tuned cars of the streets (game/js/tuningmeet.js, tuningworld.js). Everything follows from
/// the game day, the place or the variant of a car, so every player sees the same cars and nothing goes over the net.
/// </summary>
public static class CarMeet
{
    public static readonly IReadOnlyList<MeetSite> Sites = [new("haren", 3087, 5158, 650), new("reitdiep", -4265, 412, 650)];

    public const double WeekendChance = 0.16, WeekChance = 0.05, SiteBayShare = 0.5, LotShare = 0.3, MaxShare = 0.03;
    private const int FromHour = 19, ToHour = 1, LotsPerMeet = 60;
    private const double LotCell = 128, CityRadius = 4000, ParkedShare = 0.012;

    // game/js has parking lots with ids, the port has bays only: a square of the city stands for a lot
    private static readonly WorldPos CityCentre = new(191.86, 138.11);

    private static readonly string[] Loud = ["rood", "geel", "oranje", "blauw", "paars", "groen", "zwart"];

    /// <summary>vehiclelook.js seedOf: FNV-1a over the parts as text.</summary>
    public static uint Seed(string tag, long a = long.MinValue, long b = long.MinValue)
    {
        var h = 2166136261u;
        unchecked
        {
            foreach (var c in tag) h = (h ^ c) * 16777619u;
            if (a != long.MinValue)
                foreach (var c in a.ToString(System.Globalization.CultureInfo.InvariantCulture)) h = (h ^ c) * 16777619u;
            if (b != long.MinValue)
                foreach (var c in b.ToString(System.Globalization.CultureInfo.InvariantCulture)) h = (h ^ c) * 16777619u;
        }
        return h;
    }

    private static double Unit(uint seed) => seed % 100000 / 100000.0;

    /// <summary>Where the rare site meet of this day is, or null. Friday and Saturday are far more likely.</summary>
    public static MeetSite? SiteOfDay(int day)
    {
        var weekday = Gde.Environment.Calendar.WeekdayOf(day);
        if (Unit(Seed("treffendag", day)) >= (weekday is 5 or 6 ? WeekendChance : WeekChance)) return null;
        return Sites[(int)(Seed("treffenplek", day) % (uint)Sites.Count)];
    }

    /// <summary>The site meet that is on right now: 19 to 01 o'clock, the night belongs to the evening before.</summary>
    public static MeetSite? SiteNow(int day, double hour)
    {
        if (hour is >= ToHour and < FromHour) return null;
        return SiteOfDay(hour < ToHour ? day - 1 : day);
    }

    /// <summary>The weekly meets at the lots: Friday and Saturday evening, Sunday afternoon.</summary>
    public static bool Weekly(int day, double hour)
    {
        var weekday = Gde.Environment.Calendar.WeekdayOf(day);
        return weekday is 5 or 6 && hour >= FromHour || weekday is 6 or 0 && hour < ToHour || weekday == 0 && hour is >= 13 and < 17;
    }

    public static bool AtSite(double x, double y, int day) =>
        SiteOfDay(day) is { } site && (x - site.X) * (x - site.X) + (y - site.Y) * (y - site.Y) <= site.Radius * site.Radius;

    public static bool AtLot(double x, double y) =>
        CityCentre.DistanceTo(new WorldPos(x, y)) < CityRadius
        && Seed("treffen", (long)Math.Floor(x / LotCell), (long)Math.Floor(y / LotCell)) % LotsPerMeet == 0;

    /// <summary>The look a parked car of this bay gets today, or null for an ordinary one.</summary>
    public static TunedLook? Parked(double x, double y, int day)
    {
        long bx = (long)Math.Round(x), by = (long)Math.Round(y);
        if (AtSite(x, y, day) && Unit(Seed("treffenvak", bx * 100003 + by, day)) < SiteBayShare) return Look(Seed("look", bx * 100003 + by, day));
        var share = AtLot(x, y) ? LotShare : CityCentre.DistanceTo(new WorldPos(x, y)) < CityRadius ? ParkedShare : 0;
        return Unit(Seed("pimp", bx, by)) < share ? Look(Seed("look", bx, by)) : null;
    }

    /// <summary>A few cars of the moving traffic are tuned too: at most <see cref="MaxShare"/>, more in the evening.</summary>
    public static TunedLook? Traffic(int variant)
    {
        var kind = TrafficLooks.Of(false, variant).Kind;
        var weight = kind switch
        {
            "hatch" => 1, "sedan" => 0.8, "wagon" => 0.7, "sport" => 2.4, "suv" => 0.9, "tokkie" => 2,
            "elektrisch" => 0.5, "van" => 0.2, _ => 0.0,
        };
        if (weight <= 0) return null;
        var profile = TrafficLooks.Profiles[(variant & 7) % TrafficLooks.Profiles.Count];
        var share = weight * profile switch { "centrum" => 0.018, "student" => 0.02, "chic" => 0.015, "industrie" => 0.008, "bakfiets" => 0.005, _ => 0.006 };
        var hour = ((variant >> 3) & 31) % 24;
        share *= hour >= 18 || hour < 2 ? 1.6 : hour is >= 6 and < 9 ? 0.5 : 1;
        return Unit(Seed("pimp", variant)) < Math.Min(MaxShare, share) ? Look(Seed("look", variant)) : null;
    }

    private static TunedLook Look(uint seed)
    {
        var parts = TuningParts.Exhaust;
        if ((seed & 1) != 0) parts |= TuningParts.Grip;
        if ((seed & 2) != 0) parts |= TuningParts.Engine;
        if ((seed & 4) != 0) parts |= TuningParts.Diff;
        return new TunedLook(parts, TrafficLooks.ShopPaint(Loud[(int)((seed >> 3) % (uint)Loud.Length)]));
    }
}

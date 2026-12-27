using System.Text.Json;

namespace Gde.Province;

/// <summary>
/// The measured course of a day (game/js/drukte.js, game/data/drukte_profielen.json): cars, cyclists and walkers by weekday,
/// 1 being the busiest hour of an ordinary working day. From the game clock only, so every screen agrees.
/// </summary>
public sealed class BusynessProfiles
{
    private const int HolidayUntilDay = 3;
    private const double FootFlat = 0.35, CarFloor = 0.15, BikeFloor = 0.35, FootFloor = 0.2;

    private readonly double[] _car = new double[24], _carWeekend = new double[24];
    // working day, Saturday, Sunday
    private readonly double[][] _bike = new double[3][], _foot = new double[3][];
    private double _carHoliday = 1, _bikeHoliday = 1, _bikeSaturdayHoliday = 1;

    private BusynessProfiles() { }

    public static BusynessProfiles Parse(string json)
    {
        using var document = JsonDocument.Parse(json);
        var root = document.RootElement;
        var result = new BusynessProfiles();
        var street = root.GetProperty("auto").GetProperty("straat");
        var work = Hours(street.GetProperty("werk"));
        var peak = work.Max();
        var weekendShare = street.GetProperty("weekendVol").GetDouble();
        var weekend = Hours(street.GetProperty("weekend"));
        for (var h = 0; h < 24; h++) (result._car[h], result._carWeekend[h]) = (work[h] / peak, weekend[h] * weekendShare / peak);

        var bike = root.GetProperty("fiets");
        var bikePeak = Hours(bike.GetProperty("werk")).Max();
        string[] names = ["werk", "za", "zo"];
        double[] volume = [1, bike.GetProperty("zaVol").GetDouble(), bike.GetProperty("zoVol").GetDouble()];
        for (var d = 0; d < 3; d++)
        {
            result._bike[d] = [.. Hours(bike.GetProperty(names[d])).Select(v => v * volume[d] / bikePeak)];
            result._foot[d] = [.. result._bike[d].Select(v => FootFlat * volume[d] + (1 - FootFlat) * v)];
        }
        if (root.TryGetProperty("zomer", out var summer))
        {
            if (summer.TryGetProperty("autoWerk", out var car) && car.TryGetProperty("straat", out var factor)) result._carHoliday = factor.GetDouble();
            if (summer.TryGetProperty("fietsWerk", out var cyclists)) result._bikeHoliday = cyclists.GetDouble();
            if (summer.TryGetProperty("fietsZa", out var saturday)) result._bikeSaturdayHoliday = saturday.GetDouble();
        }
        return result;
    }

    private static double[] Hours(JsonElement list)
    {
        var hours = new double[24];
        for (var h = 0; h < 24; h++) hours[h] = list[h].GetDouble();
        return hours;
    }

    // between the middles of the hours, round the clock
    private static double At(double[] profile, double hour)
    {
        var h = (hour % 24 + 24) % 24;
        var i = (int)h % 24;
        var f = h - Math.Floor(h);
        double a = profile[(i + 23) % 24], b = profile[i], c = profile[(i + 1) % 24];
        return f < 0.5 ? a + (b - a) * (f + 0.5) : b + (c - b) * (f - 0.5);
    }

    // 0 is Sunday, as Rhythm.WeekdayOfDay
    private static int Kind(int weekday) => weekday == 0 ? 2 : weekday == 6 ? 1 : 0;

    public double Cars(double hour, int weekday, int day)
    {
        var work = Kind(weekday) == 0;
        var v = At(work ? _car : _carWeekend, hour) * (work && day <= HolidayUntilDay ? _carHoliday : 1);
        return Math.Clamp(v, CarFloor, 1);
    }

    public double Bikes(double hour, int weekday, int day)
    {
        var kind = Kind(weekday);
        var holiday = day > HolidayUntilDay ? 1 : kind == 0 ? _bikeHoliday : kind == 1 ? _bikeSaturdayHoliday : 1;
        return Math.Clamp(At(_bike[kind], hour) * holiday, BikeFloor, 1);
    }

    public double Walkers(double hour, int weekday, int day)
    {
        var kind = Kind(weekday);
        var holiday = day <= HolidayUntilDay && kind == 0 ? Math.Min(1, (1 + _bikeHoliday) / 2) : 1;
        return Math.Clamp(At(_foot[kind], hour) * holiday, FootFloor, 1);
    }
}

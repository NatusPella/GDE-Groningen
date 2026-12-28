using System.Text.Json;

namespace Gde.Traffic;

public enum RoadKind { Motorway, Ring, Regional, Street, Village }

/// <summary>
/// How busy cars, bikes and walkers are by the hour and the day (game/js/drukte.js), from counts of
/// Rijkswaterstaat, the municipality of Groningen and Utrecht (game/data/drukte_profielen.json). Every factor is
/// at most one: the busiest hour of a working day is the full street. The clock and the day are shared, so every
/// player gets the same figures.
/// </summary>
public sealed class TrafficProfiles
{
    /// <summary>The summer holiday runs up to and including this game day.</summary>
    public const int VacationUntilDay = 3;
    private const double WalkFlat = 0.35, CarFloor = 0.15, BikeFloor = 0.35, WalkFloor = 0.3, CarRain = 0.15, WalkRain = 0.3;

    private enum Day { Work, Saturday, Sunday }

    // cars by road kind and day, then bikes and walkers by day: 24 values each, scaled to the working day peak
    private readonly double[][] _cars = new double[5 * 3][], _bikes = new double[3][], _walkers = new double[3][];
    private readonly double[] _carHoliday = [1, 1, 1, 1, 1];
    private double _bikeHoliday = 1, _bikeSaturdayHoliday = 1;

    public static TrafficProfiles? Load(string path) => File.Exists(path) ? Parse(File.ReadAllText(path)) : null;

    public static TrafficProfiles Parse(string json)
    {
        using var document = JsonDocument.Parse(json);
        var root = document.RootElement;
        var p = new TrafficProfiles();
        var bikes = root.GetProperty("fiets");
        var (saturday, sunday) = (bikes.GetProperty("zaVol").GetDouble(), bikes.GetProperty("zoVol").GetDouble());
        var peak = Peak(bikes.GetProperty("werk"));
        foreach (var day in (ReadOnlySpan<Day>)[Day.Work, Day.Saturday, Day.Sunday])
        {
            var (key, volume) = day switch { Day.Saturday => ("za", saturday), Day.Sunday => ("zo", sunday), _ => ("werk", 1.0) };
            p._bikes[(int)day] = Scaled(bikes.GetProperty(key), volume / peak);
            // no open figures for walkers: the rhythm of the bikes, a third of it flat
            p._walkers[(int)day] = [.. p._bikes[(int)day].Select(v => WalkFlat * volume + (1 - WalkFlat) * v)];
        }
        string[] kinds = ["snelweg", "ring", "regionaal", "straat", "dorp"];
        for (var k = 0; k < kinds.Length; k++)
        {
            var car = root.GetProperty("auto").GetProperty(kinds[k]);
            var work = car.GetProperty("werk");
            var carPeak = Peak(work);
            var weekend = Scaled(car.GetProperty("weekend"), car.GetProperty("weekendVol").GetDouble() / carPeak);
            (p._cars[k * 3], p._cars[k * 3 + 1], p._cars[k * 3 + 2]) = (Scaled(work, 1 / carPeak), weekend, weekend);
        }
        if (root.TryGetProperty("zomer", out var summer))
        {
            p._bikeHoliday = summer.GetProperty("fietsWerk").GetDouble();
            p._bikeSaturdayHoliday = summer.GetProperty("fietsZa").GetDouble();
            if (summer.TryGetProperty("autoWerk", out var cars))
                for (var k = 0; k < kinds.Length; k++)
                    if (cars.TryGetProperty(kinds[k], out var f)) p._carHoliday[k] = f.GetDouble();
        }
        return p;
    }

    private static double Peak(JsonElement hours) => hours.EnumerateArray().Max(v => v.GetDouble());

    private static double[] Scaled(JsonElement hours, double factor) =>
        [.. hours.EnumerateArray().Select(v => Math.Max(0, v.GetDouble() * factor))];

    // linear between the middles of the hours, round the clock
    private static double At(double[] profile, double hour)
    {
        var h = (hour % 24 + 24) % 24;
        var i = (int)Math.Floor(h) % 24;
        var f = h - Math.Floor(h);
        double a = profile[(i + 23) % 24], b = profile[i], c = profile[(i + 1) % 24];
        return f < 0.5 ? a + (b - a) * (f + 0.5) : b + (c - b) * (f - 0.5);
    }

    // weekday 0 is Sunday
    private static Day KindOfDay(int weekday) => weekday == 0 ? Day.Sunday : weekday == 6 ? Day.Saturday : Day.Work;

    public double Cars(RoadKind kind, double hour, int weekday, int day, double wet)
    {
        var type = KindOfDay(weekday);
        var v = At(_cars[(int)kind * 3 + (int)type], hour);
        if (day <= VacationUntilDay && type == Day.Work) v *= _carHoliday[(int)kind];
        return Math.Max(CarFloor, Math.Min(1, Math.Min(1, v) * (1 - CarRain * Math.Clamp(wet, 0, 1))));
    }

    public double Bikes(double hour, int weekday, int day, double wet)
    {
        var type = KindOfDay(weekday);
        var v = At(_bikes[(int)type], hour);
        if (day <= VacationUntilDay) v *= type == Day.Work ? _bikeHoliday : type == Day.Saturday ? _bikeSaturdayHoliday : 1;
        return Math.Max(BikeFloor, Math.Min(1, Math.Min(1, v) * (1 - CarRain * Math.Clamp(wet, 0, 1))));
    }

    public double Walkers(double hour, int weekday, int day, double wet)
    {
        var type = KindOfDay(weekday);
        var v = At(_walkers[(int)type], hour);
        if (day <= VacationUntilDay && type == Day.Work) v *= Math.Min(1, (1 + _bikeHoliday) / 2);
        v = Math.Max(WalkFloor, Math.Min(1, v));
        return Math.Min(1, v * (1 - WalkRain * Math.Clamp(wet, 0, 1)));
    }
}

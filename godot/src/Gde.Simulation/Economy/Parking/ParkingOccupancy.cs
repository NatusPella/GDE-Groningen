namespace Gde.Parking;

/// <summary>
/// How full the parking places are (game/js/parkeerbezetting.js). Pure and fixed by place, day and hour, never by who
/// looks, so every player sees the same street. A rising chance only adds cars, a falling one only takes them away.
/// </summary>
public static class ParkingOccupancy
{
    /// <summary>The fullest the residential curve gets; kerb places without data count against this.</summary>
    public const double KerbFull = 0.92;
    /// <summary>The first days of the calendar are the school holiday.</summary>
    public const int VacationDays = 3;
    private const double TrafficWeight = 0.35;

    private static readonly (double Hour, double Share)[][] Curves = Build();

    // per kind: working day, Saturday, Sunday; pairs of hour and share
    private static (double, double)[][] Build()
    {
        string[] table =
        [
            "0 92 6 90 8 72 11 55 16 55 18 72 21 86 24 92|0 90 8 82 12 66 17 68 21 84 24 90|0 90 9 84 14 72 18 78 22 88 24 90", // woon
            "0 85 6 83 8 60 11 45 16 45 18 64 21 78 24 85|0 84 9 74 13 58 18 62 22 80 24 84|0 84 10 76 15 62 20 74 24 84", // wijk
            "0 90 6 88 8 70 11 60 16 62 19 80 22 88 24 90|0 88 9 74 13 70 18 76 22 86 24 88|0 88 10 70 16 70 21 82 24 88", // schil
            "0 45 6 36 8 55 10 84 13 94 17 92 20 78 23 55 24 45|0 50 7 32 10 86 14 97 18 92 22 75 24 50|0 46 8 30 12 60 15 80 18 70 22 55 24 46", // centrum
            "0 6 7 8 9 45 11 84 16 86 18 60 20 22 24 6|0 6 8 12 10 72 13 96 17 86 19 40 24 6|0 5 11 12 13 42 17 40 19 12 24 5", // winkel
            "0 38 5 34 7 72 9 86 16 80 18 84 21 62 24 38|0 40 8 50 14 62 21 55 24 40|0 40 10 44 17 60 21 56 24 40", // station
            "0 12 8 22 12 34 17 30 20 50 23 22 24 12|0 15 10 30 14 44 20 62 24 15|0 10 12 30 18 40 24 10", // evenement
            "0 4 6 5 7.5 45 9 88 16 86 18 34 20 8 24 4|0 3 9 12 14 16 20 5 24 3|0 3 12 6 24 3", // kantoor
            "0 22 6 20 9 60 13 72 17 66 20 40 24 22|0 22 9 45 13 70 18 55 24 22|0 20 12 38 17 36 24 20", // terrein
            "0 46 6 42 9 76 14 82 18 70 22 55 24 46|0 50 9 60 14 86 20 72 24 50|0 46 11 50 16 66 22 50 24 46", // garage
            "0 10 6 16 8 80 16 82 19 46 22 16 24 10|0 10 9 36 16 42 21 16 24 10|0 10 12 30 17 30 24 10", // pr
            "0 58 6 55 9 36 16 34 19 46 22 56 24 58|0 56 9 44 15 42 21 54 24 56|0 56 11 46 17 48 22 56 24 56", // dorp
            "0 72 7 66 10 44 17 46 21 64 24 72|0 70 12 48 24 70|0 70 12 50 24 70", // laad
            "0 55 24 55|0 55 24 55|0 55 24 55", // deelauto
            "0 30 9 40 15 40 24 30|0 30 24 34|0 28 24 30", // invalide
            "0 3 6 6 8 34 12 30 17 22 19 8 24 3|0 3 9 22 14 18 24 3|0 2 24 4", // laden
            "0 55 5 35 9 30 18 34 23 60 24 55|0 70 6 40 20 45 24 70|0 68 8 35 24 60", // taxi
            "0 2 7.5 6 8.5 40 9.2 8 14.5 6 15.5 40 16.3 8 24 2|0 2 24 3|0 2 24 3", // kiss
            "0 86 6 84 8 50 11 30 16 32 18 60 21 80 24 86|0 86 9 72 14 60 19 72 24 86|0 86 10 78 16 72 21 82 24 86", // oprit
        ];
        return [.. table.SelectMany(kind => kind.Split('|')).Select(curve =>
        {
            var v = curve.Split(' ').Select(n => double.Parse(n, System.Globalization.CultureInfo.InvariantCulture)).ToArray();
            return Enumerable.Range(0, v.Length / 2).Select(i => (v[2 * i], v[2 * i + 1] / 100)).ToArray();
        })];
    }

    /// <summary>The chance from the curve alone; weekday 0 is Sunday.</summary>
    public static double Base(BayClass kind, double hour, int weekday)
    {
        var curve = Curves[(int)kind * 3 + (weekday == 0 ? 2 : weekday == 6 ? 1 : 0)];
        var h = (hour % 24 + 24) % 24;
        var i = 1;
        while (i < curve.Length - 1 && curve[i].Hour < h) i++;
        var (from, to) = (curve[i - 1], curve[i]);
        return from.Share + (to.Share - from.Share) * (h - from.Hour) / (to.Hour - from.Hour);
    }

    // 0 to 1: rises from a to b, stays to c, falls to d
    private static double Ramp(double h, double a, double b, double c, double d) =>
        h <= a || h >= d ? 0 : h < b ? (h - a) / (b - a) : h <= c ? 1 : (d - h) / (d - c);

    /// <summary>Whether places of this kind fill up with the traffic on the roads; null for places it says nothing about.</summary>
    public static bool? FollowsTraffic(BayClass kind) => kind switch
    {
        BayClass.Office or BayClass.ParkAndRide or BayClass.Shop or BayClass.Centre or BayClass.Station or BayClass.Event or BayClass.Garage or BayClass.CarPark => true,
        BayClass.Home or BayClass.District or BayClass.InnerRing or BayClass.Driveway or BayClass.Village => false,
        _ => null,
    };

    /// <summary>The curve with late shopping on Thursday, going out on Friday and Saturday, the holiday and the traffic (0 to 1).</summary>
    public static double Chance(BayClass kind, double hour, int weekday, int day, double? traffic = null)
    {
        var h = (hour % 24 + 24) % 24;
        var p = Base(kind, h, weekday);
        if (kind == BayClass.Shop && weekday == 4) p = Math.Max(p, 0.7 * Ramp(h, 17, 18, 20.5, 21.5));
        if (kind is BayClass.Centre or BayClass.Shop && weekday is 5 or 6)
            p = Math.Min(1, p + (kind == BayClass.Centre ? 0.14 : 0.04) * Ramp(h, 19.5, 21, 23.5, 24.01));
        if (day <= VacationDays)
        {
            var daytime = Ramp(h, 6, 9, 17, 20);
            if (kind is BayClass.Office or BayClass.ParkAndRide) p *= 1 - 0.22 * daytime;
            else if (kind is BayClass.Home or BayClass.District or BayClass.InnerRing) p *= 1 - 0.08 * daytime;
            else if (kind is BayClass.Centre or BayClass.Event) p = Math.Min(1, p * (1 + 0.1 * daytime));
        }
        if (traffic is { } busy && FollowsTraffic(kind) is { } rides)
            p *= rides ? 1 - TrafficWeight + TrafficWeight * Math.Clamp(busy, 0, 1) : 1 - 0.2 * TrafficWeight * Math.Clamp(busy, 0, 1);
        return Math.Clamp(p, 0, 1);
    }

    /// <summary>A number from 0 to 1 that a place keeps for the whole day.</summary>
    public static double Roll(long key, int day, int salt = 11)
    {
        unchecked
        {
            var h = ((ulong)key ^ ((ulong)day * 0x9E3779B97F4A7C15ul) ^ ((ulong)salt * 0xC2B2AE3D27D4EB4Ful)) * 0xff51afd7ed558ccdul;
            h ^= h >> 33;
            h *= 0xc4ceb9fe1a85ec53ul;
            h ^= h >> 33;
            return (h >> 11) * (1.0 / (1ul << 53));
        }
    }

    // ---- not every car stands straight in its bay ----

    private static double Sloppiness(BayClass kind) => kind switch
    {
        BayClass.Disabled => 0.15, BayClass.Office => 0.2, BayClass.Centre or BayClass.SharedCar => 0.25,
        BayClass.Charger or BayClass.Garage or BayClass.ParkAndRide => 0.3, BayClass.Station => 0.4, BayClass.InnerRing or BayClass.CarPark or BayClass.Taxi => 0.5,
        BayClass.Driveway or BayClass.Loading => 0.7, BayClass.Village => 0.75, BayClass.Shop => 0.85, _ => 0.6,
    };

    /// <summary>The chance a car stands nose in (across) or with the traffic (along).</summary>
    public static double NoseIn(BayClass kind, bool along) => along ? 0.78 + 0.2 * (1 - Sloppiness(kind)) : 0.55 + 0.35 * (1 - Sloppiness(kind));

    /// <summary>
    /// How a car of this size stands in its bay: turned (radians), moved along and across (metres). Fixed per place, and
    /// inside the bay plus 12 cm; on the line (20 cm) only when no other bay lies beside it.
    /// </summary>
    public static (double Turn, double Along, double Across) Imperfect(long key, BayClass kind, double length, double width, double bayLength, double bayWidth, bool alone)
    {
        var s = Sloppiness(kind);
        double U(int i) => Roll(key, i, 41);
        var skewed = U(1) < 0.04 * (0.4 + s * 1.6);
        var (low, high) = skewed ? (8.0, 15.0) : (2.0, 6.0);
        var turn = (low + (high - low) * U(2)) * Math.PI / 180 * (U(3) < 0.5 ? -1 : 1) * (skewed ? 1 : 0.5 + s);
        var onLine = alone && U(4) < 0.03 * (0.3 + s * 1.7);
        var margin = onLine ? 0.2 : 0.12;
        var side = U(6) < 0.5 ? -1 : 1;
        var across = (0.05 + 0.2 * U(5)) * side * (0.3 + s);
        var along = (U(7) - 0.5) * 2 * Math.Max(0, (bayLength - length) / 2) * (0.3 + s * 0.7);
        if (onLine) across = side * (bayWidth / 2 + margin - width / 2);
        for (var k = 0; k < 6; k++)
        {
            double c = Math.Cos(turn), sn = Math.Abs(Math.Sin(turn));
            var roomL = bayLength / 2 + margin - (length / 2 * c + width / 2 * sn);
            var roomW = bayWidth / 2 + margin - (width / 2 * c + length / 2 * sn);
            if (roomL >= 0 && roomW >= 0) return (turn, Math.Clamp(along, -roomL, roomL), Math.Clamp(across, -roomW, roomW));
            turn *= 0.6;
        }
        return (0, 0, 0);
    }
}

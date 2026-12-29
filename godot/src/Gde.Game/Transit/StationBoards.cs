using Gde.Transit;

namespace Gde.Game.Transit;

/// <summary>A departure board beside a station shelter: the shelter (centre, length, angle) and the name of the stop.</summary>
public readonly record struct StationBoard(double X, double Y, double Len, double Angle, string Stop)
{
    /// <summary>Just past the end of the shelter.</summary>
    public (double X, double Y) Post => (X + Math.Cos(Angle) * (Len / 2 + 1.1), Y + Math.Sin(Angle) * (Len / 2 + 1.1));
}

/// <summary>
/// The boards at the station shelters (game/js/stationbord3d.js, #1740): one per stop, the rows of herostations_sites.js
/// with a stop name; StationBoardTests keeps them equal. Everything follows from the file and the shared clock.
/// </summary>
public static class StationBoards
{
    public const double Reach = 60;
    public const int Shown = 2;
    private const double StopReach = 60;

    public static readonly StationBoard[] All =
    [
        new(-646.22, -1147.98, 8, -2.696, "Groningen, Station Noord"),
        new(-2988.01, -1866.56, 8, 1.769, "Groningen, P+R Reitdiep"),
        new(-3208.96, -12210.22, 8, 5.434, "Winsum, Station"),
        new(-19.38, 895.74, 8, 3.312, "Groningen, Hoofdstation"),
        new(-3439.46, 2476.33, 8, 1.402, "Hoogkerk, P+R Hoogkerk A7"),
        new(-10685.97, -3085.22, 8, 3.657, "Zuidhorn, Station"),
        new(-12289.51, 4012.31, 8, 5.544, "Leek, P+R Leek A7"),
        new(-19589.42, 7623.18, 8, 4.166, "Marum, P+R Marum"),
        new(1885.35, -2106.01, 8, -2.416, "Groningen, P+R Kardinge"),
        new(3414.51, -691.83, 8, 2.681, "Groningen, P+R Meerstad"),
        new(1911.59, 1220.56, 8, 2.368, "Groningen, P+R Euroborg"),
        new(1498.39, 1622.82, 8, 4.212, "Groningen, Station Europapark"),
        new(3574.76, 4958.19, 8, 2.63, "Haren, Station"),
        new(12012.51, -13010.63, 8, 4.02, "Loppersum, Station"),
        new(12582.21, -22674.15, 8, -2.787, "Uithuizermeeden, Station"),
        new(19665.85, -12188.6, 8, 6.277, "Appingedam, Station"),
        new(19969.3, -11624.39, 8, 1.587, "Appingedam, Busstation"),
        new(23746.61, -13143.7, 8, 3.14, "Delfzijl, Station"),
        new(21674.64, 12484, 8, 2.251, "Veendam, Station"),
        new(27722.62, 5409.09, 8, 0.894, "Scheemda, Station"),
        new(26709.46, 25385.51, 8, 0.798, "Stadskanaal, Busstation"),
    ];

    /// <summary>Fills <paramref name="found"/> (cleared first) with the nearest boards within reach, at most two.</summary>
    public static void Near(double x, double y, List<int> found)
    {
        found.Clear();
        for (var i = 0; i < All.Length; i++)
            if (Distance(i) < Reach * Reach) found.Add(i);
        found.Sort((a, b) => Distance(a).CompareTo(Distance(b)));
        if (found.Count > Shown) found.RemoveRange(Shown, found.Count - Shown);

        double Distance(int i) => (All[i].X - x) * (All[i].X - x) + (All[i].Y - y) * (All[i].Y - y);
    }

    /// <summary>The stops of the timetable a board reads: those of its name, else those around the shelter.</summary>
    public static void Stops(RealTimetable timetable, in StationBoard board, List<int> found)
    {
        found.Clear();
        for (var i = 0; i < timetable.StopCount; i++)
            if (timetable.Name(i) == board.Stop) found.Add(i);
        if (found.Count == 0) timetable.StopsNear(board.X, board.Y, StopReach, found);
    }
}

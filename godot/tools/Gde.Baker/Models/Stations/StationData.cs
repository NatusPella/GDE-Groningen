namespace Gde.Baker;

/// <summary>A station model on the map: its centre, size in metres and angle in radians.</summary>
internal readonly record struct StationRect(double X, double Y, double Len, double Wid, double Angle)
{
    /// <summary>How far a point lies outside the rectangle; 0 inside.</summary>
    public double Distance(double x, double y)
    {
        double c = Math.Cos(Angle), s = Math.Sin(Angle), dx = x - X, dy = y - Y;
        double u = Math.Abs(c * dx + s * dy) - Len / 2, v = Math.Abs(-s * dx + c * dy) - Wid / 2;
        return double.Hypot(Math.Max(u, 0), Math.Max(v, 0));
    }
}

/// <summary>
/// The rows of the station tables of the JavaScript game the baker needs itself (herostationfootprints.js and
/// herostations_sites.js, #1740); StationDataTests keeps them equal.
/// </summary>
internal static class StationData
{
    /// <summary>Station buildings: they get the inside of a station hall.</summary>
    public static readonly StationRect[] Buildings =
    [
        new(-3348.26, -15690.43, 17.8, 7, 4.798), // Baflo
        new(23681.38, -13152.83, 20.9, 9.7, 2.997), // Delfzijl
        new(13856.78, 6388.97, 19, 11.2, 0.048), // Hoogezand-Sappemeer
        new(-1787.48, -7989.84, 14.3, 10, -1.559), // Sauwerd
        new(27718.3, 5475.35, 16.5, 6.9, 6.988), // Scheemda
        new(31655.42, 8309.57, 51.9, 12.2, 0.174), // Winschoten
        new(20370.79, 6298.27, 45.1, 11.6, 6.097), // Zuidbroek
    ];

    /// <summary>Platform roofs that the map already has as a building.</summary>
    public static readonly StationRect[] Roofs =
    [
        new(-41.43, 1029.74, 163.3, 14.4, 3.072), // Groningen
        new(-39.95, 1050.47, 163.7, 13.1, 3.063), // Groningen
        new(13.48, 981.14, 338.4, 13.2, 6.211), // Groningen
        new(-42.97, 1007.7, 163.8, 12.6, -0.063), // Groningen
        new(-97.02, 971.29, 155.2, 10.6, 6.212), // Groningen
        new(1408.72, 1627.43, 61.3, 8.7, 3.814), // Groningen Europapark
        new(1442.7, 1631.4, 47.8, 12.1, 0.662), // Groningen Europapark
        new(1381.14, 1629.75, 47.6, 12.4, -2.482), // Groningen Europapark
        new(-588.36, -1150.38, 76, 5.7, 2.148), // Groningen Noord
        new(-601.24, -1158.68, 75.9, 5.8, -0.996), // Groningen Noord
        new(6948.06, -21276.19, 42.5, 13.7, -3.081), // Uithuizen
        new(-10485.27, -2996.02, 45.8, 5, 0.806), // Zuidhorn
    ];

    /// <summary>The bus shelters at the junctions and park and ride sites.</summary>
    public static readonly StationRect[] Shelters =
    [
        new(-646.22, -1147.98, 8, 2.6, -2.696), // Groningen Noord
        new(-2988.01, -1866.56, 8, 2.6, 1.769), // P+R Reitdiep
        new(-3208.96, -12210.22, 8, 2.6, 5.434), // Winsum
        new(-19.38, 895.74, 8, 2.6, 3.312), // Groningen
        new(-0.31, 897.68, 8, 2.6, 3.243), // Groningen
        new(113.91, 865.91, 8, 2.6, 6.223), // Groningen
        new(-3439.46, 2476.33, 8, 2.6, 1.402), // P+R Hoogkerk A7
        new(-3420.76, 2500.33, 8, 2.6, 1.411), // P+R Hoogkerk A7
        new(-3409.99, 2485.12, 8, 2.6, -2.869), // P+R Hoogkerk A7
        new(-3398.74, 2515.7, 8, 2.6, 2.451), // P+R Hoogkerk A7
        new(-3383.19, 2468.74, 8, 2.6, 0.262), // P+R Hoogkerk A7
        new(-176.18, 1093.5, 8, 2.6, 6.239), // Groningen
        new(-144.83, 1094.69, 8, 2.6, 3.075), // Groningen
        new(-129.78, 1090.91, 8, 2.6, 6.213), // Groningen
        new(-93.37, 1080.41, 8, 2.6, -0.067), // Groningen
        new(36.37, 1087.79, 8, 2.6, 3.074), // Groningen
        new(83.87, 1086.09, 8, 2.6, 3.074), // Groningen
        new(-10685.97, -3085.22, 8, 2.6, 3.657), // Zuidhorn
        new(-12289.51, 4012.31, 8, 2.6, 5.544), // P+R Leek A7
        new(-12232.8, 3967.6, 8, 2.6, 5.658), // P+R Leek A7
        new(-19589.42, 7623.18, 8, 2.6, 4.166), // P+R Marum
        new(-19522.67, 7679.55, 8, 2.6, 1.033), // P+R Marum
        new(-19504.73, 7648.49, 8, 2.6, 2.684), // P+R Marum
        new(1885.35, -2106.01, 8, 2.6, -2.416), // P+R Kardinge
        new(1908.03, -2106.97, 8, 2.6, 0.761), // P+R Kardinge
        new(1906.64, -2120.47, 8, 2.6, 2.861), // P+R Kardinge
        new(1929.11, -2087.29, 8, 2.6, 1.803), // P+R Kardinge
        new(1919.09, -2106.63, 8, 2.6, 4.947), // P+R Kardinge
        new(3414.51, -691.83, 8, 2.6, 2.681), // P+R Meerstad
        new(1911.59, 1220.56, 8, 2.6, 2.368), // P+R Euroborg
        new(1498.39, 1622.82, 8, 2.6, 4.212), // Groningen Europapark
        new(1515.5, 1576.17, 8, 2.6, 1.066), // Groningen Europapark
        new(1515.79, 1655.23, 8, 2.6, 4.21), // Groningen Europapark
        new(1530.5, 1603.57, 8, 2.6, 1.066), // Groningen Europapark
        new(3574.76, 4958.19, 8, 2.6, 2.63), // Haren
        new(3610.14, 4943.79, 8, 2.6, 0.827), // Haren
        new(12012.51, -13010.63, 8, 2.6, 4.02), // Loppersum
        new(12582.21, -22674.15, 8, 2.6, -2.787), // Roodeschool
        new(19665.85, -12188.6, 8, 2.6, 6.277), // Appingedam
        new(19969.3, -11624.39, 8, 2.6, 1.587), // Appingedam busstation
        new(23746.61, -13143.7, 8, 2.6, 3.14), // Delfzijl
        new(23757.91, -13175.05, 8, 2.6, -0.145), // Delfzijl
        new(21674.64, 12484, 8, 2.6, 2.251), // Veendam
        new(27722.62, 5409.09, 8, 2.6, 0.894), // Scheemda
        new(27753.24, 5468.43, 8, 2.6, -2.509), // Scheemda
        new(26709.46, 25385.51, 8, 2.6, 0.798), // Stadskanaal busstation
    ];

    /// <summary>The lift heads at the mouths of the station tunnels.</summary>
    public static readonly StationRect[] Mouths =
    [
        new(-39.91, 1110.01, 4, 3, 1.263), // Groningen
        new(1445.33, 1610.02, 4, 3, -2.614), // Groningen Europapark
        new(1479.13, 1594.11, 4, 3, -1.001), // Groningen Europapark
        new(1405.11, 1648.79, 4, 3, 2.111), // Groningen Europapark
        new(31683.14, 8348.8, 4, 3, 1.661), // Winschoten
    ];

    private const double BuildingReach = 8, ShelterReach = 4.5, MouthReach = 60;

    /// <summary>Whether the building with this middle is a station building (herostations_registry.js, MATCH_R).</summary>
    public static bool IsStationBuilding(double x, double y) => Buildings.Any(r => double.Hypot(r.X - x, r.Y - y) < BuildingReach);

    /// <summary>Whether a footpath or cycle path with this point is a station tunnel, which is finished inside.</summary>
    public static bool IsStationPassage(double x, double y) => Mouths.Any(r => double.Hypot(r.X - x, r.Y - y) < MouthReach);

    /// <summary>Whether a station shelter stands here, so that the plain one of the street is left out.</summary>
    public static bool ShelterNear(double x, double y) => Shelters.Any(r => r.Distance(x, y) < ShelterReach);
}

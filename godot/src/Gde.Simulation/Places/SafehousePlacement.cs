namespace Gde.Places;

/// <summary>Where a home can stand near the point inside its area (safehuisplek.js): the closest free spot in growing rings.</summary>
public static class SafehousePlacement
{
    private static readonly double[] Rings = [0, 40, 80, 140, 220, 320, 450, 650, 900];
    private const int Directions = 16;

    /// <summary>isFree says whether a home fits there (dry, clear of buildings and roads).</summary>
    public static bool Find(double x, double y, Func<double, double, bool> isFree, out double spotX, out double spotY)
    {
        foreach (var radius in Rings)
            for (var i = 0; i < (radius == 0 ? 1 : Directions); i++)
            {
                var a = i * Math.Tau / Directions;
                (spotX, spotY) = (x + Math.Cos(a) * radius, y + Math.Sin(a) * radius);
                if (isFree(spotX, spotY)) return true;
            }
        (spotX, spotY) = (x, y);
        return false;
    }
}

namespace Gde.Ui;

/// <summary>
/// Where the tenant's worker is on a field that is leased out (farmworkers.js): up and down the rows during working
/// hours, at walking pace. A view only; the lease itself is paid by the simulation.
/// </summary>
public static class FarmhandRules
{
    public const double Near = 230, RowGap = 8, Pace = 0.8, DrivePace = 2.8;
    public const int Max = 4;

    public static bool Works(double hour) => hour is >= 7 and < 18;

    /// <summary>Position and way of walking (radians) in a square field around (cx, cy).</summary>
    public static (double X, double Y, double Heading) At(double cx, double cy, double hectares, double seconds, double pace = Pace)
    {
        var side = Math.Sqrt(Math.Max(0.2, hectares) * 10000) * 0.9;
        var rows = Math.Max(1, (int)(side / RowGap));
        var walked = Math.Max(0, seconds) * pace % (rows * side);
        var row = Math.Min(rows - 1, (int)(walked / side));
        var along = walked - row * side;
        var back = row % 2 == 1;
        return (cx - side / 2 + (back ? side - along : along), cy - side / 2 + (row + 0.5) * side / rows, back ? Math.PI : 0);
    }
}

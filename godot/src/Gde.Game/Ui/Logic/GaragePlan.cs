namespace Gde.Ui;

/// <summary>
/// The hall of a parking garage (garageplan.js): u along the long side from the exit wall, v across. Rows of bays with
/// the aisles between them, columns on the lines, and where somebody on foot can go.
/// </summary>
public static class GaragePlan
{
    public const double Length = 46, Width = 32, BayWidth = 2.6, BayDepth = 5, Column = 0.6, Depth = 6.8, Ceiling = 3.4;
    private const double End = 5.5, Body = 0.3, ExitDepth = 2.2, ExitHalf = 3.5;

    public static readonly (double U, double V) Arrive = (5.2, -8);
    private static readonly double[] RowMiddle = [-13.5, -2.5, 2.5, 13.5];
    private static readonly int PerRow = (int)((Length - 2 * End) / BayWidth);
    private static readonly double First = End + (Length - 2 * End - PerRow * BayWidth) / 2;

    public static int Bays => PerRow * RowMiddle.Length;

    /// <summary>The middle of a bay; the two middle rows fill first.</summary>
    public static (double U, double V) Bay(int i)
    {
        i %= Bays;
        var row = (i / PerRow) switch { 0 => 1, 1 => 2, 2 => 0, _ => 3 };
        return (First + (i % PerRow + 0.5) * BayWidth, RowMiddle[row]);
    }

    private static readonly double[] ColumnRows = [-11, -5, 0, 5, 11];

    public static IEnumerable<(double U, double V)> Columns()
    {
        for (var k = 0; k <= PerRow; k += 3)
            foreach (var v in ColumnRows)
                yield return (First + k * BayWidth, v);
    }

    public static bool Exit(double u, double v) => u <= ExitDepth && Math.Abs(v) <= ExitHalf;

    /// <summary>Whether somebody can stand here with <paramref name="cars"/> bays taken.</summary>
    public static bool Free(double u, double v, int cars, double body = Body)
    {
        if (u < body || u > Length - body || Math.Abs(v) > Width / 2 - body) return false;
        foreach (var (cu, cv) in Columns())
            if (Math.Abs(u - cu) < Column / 2 + body && Math.Abs(v - cv) < Column / 2 + body) return false;
        for (var i = 0; i < Math.Min(cars, Bays); i++)
        {
            var (bu, bv) = Bay(i);
            if (Math.Abs(u - bu) < 1 + body && Math.Abs(v - bv) < 2.25 + body) return false;
        }
        return true;
    }
}

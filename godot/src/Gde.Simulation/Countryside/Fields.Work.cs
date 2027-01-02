namespace Gde.Countryside;

/// <summary>
/// What a field looks like where its machine has been: a pure question of the clock, so the boundary runs with the
/// machine, every screen of a group sees the same strip and nothing has to be saved.
/// </summary>
public sealed partial class Fields
{
    /// <summary>How far ahead of the middle of a machine the ground is already done: its header or front wheels.</summary>
    public const double Reach = 3.5;
    private const int LongestPeriod = 25;

    /// <summary>The work that changes the ground: harvested, mown, ploughed or sown.</summary>
    public static bool Marks(FieldTask task) => task is FieldTask.Harvest or FieldTask.Mow or FieldTask.Plough;

    private static bool WorkDay(Parcel parcel, int day) => Parcel.Hash((ulong)parcel.Id, 3 + (ulong)day) % 4 == 0;

    /// <summary>
    /// How far the last working day on this field got, 0 to 1. The strip stays until its farmer starts anew on a later
    /// working day or the calendar gives the field other work. Null: nothing was done here.
    /// </summary>
    public double? Done(Parcel parcel, int day, double hour)
    {
        if (!Marks(TaskOf(parcel, day))) return null;
        var period = PeriodOf(parcel, day);
        for (var d = day; d >= 0 && day - d < LongestPeriod && PeriodOf(parcel, d) == period; d--)
            if (WorkDay(parcel, d) && (d < day || hour >= WorkFrom)) return Pose(parcel, d, d < day ? WorkUntil : Math.Min(hour, WorkUntil)).Progress;
        return null;
    }

    /// <summary>The farmer comes today: until the machine gets there the crop stands.</summary>
    public bool Due(Parcel parcel, int day) => Marks(TaskOf(parcel, day)) && WorkDay(parcel, day);

    private (double Side, int Rows, double Period, double Total) Lanes(Parcel parcel)
    {
        var side = SideOf(parcel);
        var rows = Math.Max(1, (int)(side / RowSpacing));
        return (side, rows, side + Turn, rows * (side + Turn) - Turn);
    }

    /// <summary>Whether the machine that got this far has been over a point. Negative reach: behind its back axle.</summary>
    public bool Passed(Parcel parcel, double progress, double x, double y, double reach = Reach)
    {
        if (progress <= 0) return false;
        var (side, rows, period, total) = Lanes(parcel);
        var angle = RowAngle(parcel);
        double dx = x - parcel.CentreX, dy = y - parcel.CentreY;
        var u = dx * Math.Cos(angle) + dy * Math.Sin(angle);
        var row = (int)Math.Round((dy * Math.Cos(angle) - dx * Math.Sin(angle)) / RowSpacing + (rows - 1) / 2.0);
        if (row < 0 || row >= rows || Math.Abs(u) > side / 2 + RowSpacing / 2) return false;
        var distance = progress * total;
        var at = Math.Min(rows - 1, (int)(distance / period));
        if (row != at) return row < at;
        return (row % 2 == 0 ? u + side / 2 : side / 2 - u) <= distance - at * period + reach;
    }

    /// <summary>Points down the middle of the done rows, for the straw or hay the machine leaves behind.</summary>
    public void Swaths(Parcel parcel, double progress, double step, List<(double X, double Y)> into)
    {
        into.Clear();
        var (side, rows, _, _) = Lanes(parcel);
        var angle = RowAngle(parcel);
        double cos = Math.Cos(angle), sin = Math.Sin(angle);
        for (var row = 0; row < rows; row++)
        {
            var v = (row - (rows - 1) / 2.0) * RowSpacing;
            for (var u = -side / 2; u <= side / 2; u += step)
            {
                double x = parcel.CentreX + u * cos - v * sin, y = parcel.CentreY + u * sin + v * cos;
                if (Passed(parcel, progress, x, y, -Reach) && parcel.Contains(x, y)) into.Add((x, y));
            }
        }
    }
}

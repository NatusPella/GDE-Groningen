namespace Gde.Countryside;

/// <summary>
/// The rows of a parcel: straight lines along its longest side, clipped to the ring. u runs along a row and v across,
/// both in metres from the centre of the parcel.
/// </summary>
public static class Rows
{
    /// <summary>Puts the u of every crossing of the row at v into the list, in pairs: the row is inside from each first to each second.</summary>
    public static void Cross(Parcel parcel, double cos, double sin, double v, List<double> into)
    {
        into.Clear();
        var ring = parcel.Ring;
        for (int i = 0, j = ring.Length - 1; i < ring.Length; j = i++)
        {
            var (au, av) = Local(parcel, cos, sin, ring[j].X, ring[j].Y);
            var (bu, bv) = Local(parcel, cos, sin, ring[i].X, ring[i].Y);
            if (av > v != bv > v) into.Add(au + (bu - au) * (v - av) / (bv - av));
        }
        into.Sort();
    }

    public static (double U, double V) Local(Parcel parcel, double cos, double sin, double x, double y)
    {
        double dx = x - parcel.CentreX, dy = y - parcel.CentreY;
        return (dx * cos + dy * sin, -dx * sin + dy * cos);
    }

    public static (double X, double Y) World(Parcel parcel, double cos, double sin, double u, double v) =>
        (parcel.CentreX + u * cos - v * sin, parcel.CentreY + u * sin + v * cos);

    /// <summary>How far the ring reaches across the rows: the lowest and highest v.</summary>
    public static (double From, double To) Across(Parcel parcel, double cos, double sin)
    {
        double from = double.MaxValue, to = double.MinValue;
        foreach (var p in parcel.Ring)
        {
            var (_, v) = Local(parcel, cos, sin, p.X, p.Y);
            (from, to) = (Math.Min(from, v), Math.Max(to, v));
        }
        return (from, to);
    }

    /// <summary>
    /// Behind the harvester the field is bare: the rows below this v, for the square of rows that Fields.Pose drives.
    /// </summary>
    public static double CutBelow(Parcel parcel, double progress)
    {
        var side = Math.Min(Math.Sqrt(parcel.Area) * 0.8, 300);
        var rows = Math.Max(1, (int)(side / Fields.RowSpacing));
        return (progress * rows - 0.5 - (rows - 1) / 2.0) * Fields.RowSpacing;
    }
}

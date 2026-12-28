namespace Gde.Countryside;

/// <summary>
/// What stands on a field and who works there: a pure function of the parcel, the day and the hour, so every machine in a
/// session sees the same without a message or a save.
/// </summary>
public sealed class Fields(CountrysideData data)
{
    public const double WorkFrom = 7, WorkUntil = 19, RowSpacing = 7, WetLimit = 0.45;

    public string CropOf(Parcel parcel)
    {
        if (parcel.Use == ParcelUse.Meadow) return "gras";
        if (parcel.Use == ParcelUse.Orchard) return "fruit";
        var set = data.Crops.GetValueOrDefault(data.RegionAt(parcel.CentreX, parcel.CentreY)) ?? data.Crops["default"];
        return set[(int)(Parcel.Hash((ulong)parcel.Id, 1) % (ulong)set.Length)];
    }

    /// <summary>Parcels run a few days ahead of or behind each other.</summary>
    private static int PeriodOf(Parcel parcel, int day) => CountrysideData.Period(day + (int)(Parcel.Hash((ulong)parcel.Id, 2) % 7) - 3);

    public CropStage StageOf(Parcel parcel, int day) => data.Stages[CropOf(parcel)][PeriodOf(parcel, day)];

    public FieldTask TaskOf(Parcel parcel, int day) => data.Tasks[CropOf(parcel)][PeriodOf(parcel, day)];

    /// <summary>About one field in four with work to do has its farmer out on a given day.</summary>
    public bool Worked(Parcel parcel, int day, double hour, double wetness) =>
        hour >= WorkFrom && hour < WorkUntil && wetness < WetLimit && TaskOf(parcel, day) != FieldTask.None &&
        Parcel.Hash((ulong)parcel.Id, 3 + (ulong)day) % 4 == 0;

    private static double Unit(Parcel parcel, ulong what) => Parcel.Hash((ulong)parcel.Id, what) % 1000 / 1000.0;

    /// <summary>
    /// Round bales in a row on a hay meadow: about one meadow in three from 1 ha, only where no herd grazes (the same
    /// number as the herds are planned with) and only after the first cut (game/js/parcelambience.js balePositions).
    /// </summary>
    public static void Bales(Parcel parcel, int day, List<(double X, double Y, double Angle)> into)
    {
        into.Clear();
        if (parcel.Use != ParcelUse.Meadow || parcel.Area < 10_000 || PeriodOf(parcel, day) is not (1 or 2)) return;
        if ((Parcel.Hash(Parcel.Hash((ulong)parcel.Id, 4), 1) >> 11) * (1.0 / (1UL << 53)) < 0.73 || Unit(parcel, 30) >= 0.66) return;
        var angle = RowAngle(parcel);
        double cos = Math.Cos(angle), sin = Math.Sin(angle);
        var side = Math.Sqrt(parcel.Area);
        var count = Math.Clamp((int)(parcel.Area / 2500), 3, 10);
        var across = (Unit(parcel, 31) - 0.5) * side * 0.4;
        for (var i = 0; i < count; i++)
        {
            var along = (i - (count - 1) / 2.0) * 4.2;
            double x = parcel.CentreX + along * cos - across * sin, y = parcel.CentreY + along * sin + across * cos;
            if (parcel.Contains(x, y)) into.Add((x, y, angle + Math.PI / 2 + (Unit(parcel, (ulong)(40 + i)) - 0.5) * 0.2));
        }
    }

    /// <summary>A tractor left at the edge of a field of 3 ha or more, on one in four, and only while nobody works there.</summary>
    public (double X, double Y, double Heading)? ParkedTractor(Parcel parcel, int day, double hour, double wetness)
    {
        if (parcel.Use != ParcelUse.Field || parcel.Area < 30_000 || Parcel.Hash((ulong)parcel.Id, 32) % 4 != 0) return null;
        if (Worked(parcel, day, hour, wetness)) return null;
        var corner = parcel.Ring[(int)(Parcel.Hash((ulong)parcel.Id, 33) % (ulong)parcel.Ring.Length)];
        var (dx, dy) = (parcel.CentreX - corner.X, parcel.CentreY - corner.Y);
        var length = Math.Sqrt(dx * dx + dy * dy);
        if (length < 8) return null;
        double x = corner.X + dx / length * 7, y = corner.Y + dy / length * 7;
        return parcel.Contains(x, y) ? (x, y, RowAngle(parcel) + 0.3) : null;
    }

    /// <summary>Direction of the rows: along the longest side of the parcel.</summary>
    public static double RowAngle(Parcel parcel)
    {
        double best = 0, angle = 0;
        for (var i = 0; i < parcel.Ring.Length; i++)
        {
            var a = parcel.Ring[i];
            var b = parcel.Ring[(i + 1) % parcel.Ring.Length];
            var length = (b.X - a.X) * (b.X - a.X) + (b.Y - a.Y) * (b.Y - a.Y);
            if (length > best) (best, angle) = (length, Math.Atan2(b.Y - a.Y, b.X - a.X));
        }
        return angle;
    }

    /// <summary>
    /// Where the machine is: up and down rows that cover the parcel (rowPose of parcelfarm.js), the whole field in one
    /// working day. Rows are clipped to a square of the parcel's area around its centre.
    /// </summary>
    public FarmerView Pose(Parcel parcel, int day, double hour)
    {
        var side = Math.Min(Math.Sqrt(parcel.Area) * 0.8, 300);
        var rows = Math.Max(1, (int)(side / RowSpacing));
        var progress = Math.Clamp((hour - WorkFrom) / (WorkUntil - WorkFrom), 0, 1);
        var distance = progress * rows * side;
        var row = Math.Min(rows - 1, (int)(distance / side));
        var along = distance - row * side;
        var u = row % 2 == 0 ? along - side / 2 : side / 2 - along;
        var v = (row - (rows - 1) / 2.0) * RowSpacing;
        var angle = RowAngle(parcel);
        double x = parcel.CentreX + u * Math.Cos(angle) - v * Math.Sin(angle), y = parcel.CentreY + u * Math.Sin(angle) + v * Math.Cos(angle);
        return new FarmerView(parcel.Id, TaskOf(parcel, day), x, y, row % 2 == 0 ? angle : angle + Math.PI, true, progress);
    }
}

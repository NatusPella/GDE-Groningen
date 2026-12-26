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

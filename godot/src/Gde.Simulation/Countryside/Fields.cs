namespace Gde.Countryside;

/// <summary>
/// What stands on a field and who works there: a pure function of the parcel, the day and the hour, so every machine in a
/// session sees the same without a message or a save.
/// </summary>
public sealed partial class Fields(CountrysideData data)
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

    /// <summary>Walking pace of a machine in the field in m/s: low enough to step in (VehicleSystem's enter speed).</summary>
    public const double TopPace = 2.8;
    private const double HourSeconds = Gde.Environment.DayClock.DaySeconds / 24, Turn = Math.PI * RowSpacing / 2;
    private static readonly double[] Fits = [1, 0.8, 0.65, 0.5, 0.35];
    private readonly Dictionary<long, double> _sides = [];

    /// <summary>Side of the square of rows: the largest one whose corners and headlands stay on the parcel.</summary>
    private double SideOf(Parcel parcel)
    {
        if (_sides.TryGetValue(parcel.Id, out var known)) return known;
        var full = Math.Min(Math.Sqrt(parcel.Area) * 0.8, 300);
        var angle = RowAngle(parcel);
        double cos = Math.Cos(angle), sin = Math.Sin(angle), side = full * Fits[^1];
        foreach (var fit in Fits)
        {
            var half = full * fit / 2;
            var inside = true;
            foreach (var (u, v) in (ReadOnlySpan<(double, double)>)[(-1, -1), (1, -1), (1, 1), (-1, 1), (0, -1), (0, 1), (-1, 0), (1, 0)])
            {
                double a = u * (half + RowSpacing / 2), b = v * half;
                inside &= parcel.Contains(parcel.CentreX + a * cos - b * sin, parcel.CentreY + a * sin + b * cos);
            }
            if (!inside) continue;
            side = full * fit;
            break;
        }
        return _sides[parcel.Id] = side;
    }

    /// <summary>
    /// Where the machine is: up and down rows that cover the parcel (rowPose of parcelfarm.js) with a turn on the
    /// headland, at a real pace from the start of the working day. A big field is not finished in one day.
    /// </summary>
    public FarmerView Pose(Parcel parcel, int day, double hour) => Pose(parcel, day, hour, out _);

    public FarmerView Pose(Parcel parcel, int day, double hour, out double speed)
    {
        var side = SideOf(parcel);
        var rows = Math.Max(1, (int)(side / RowSpacing));
        var period = side + Turn;
        var total = rows * period - Turn;
        var seconds = (WorkUntil - WorkFrom) * HourSeconds;
        var pace = Math.Min(total / seconds, TopPace);
        var distance = Math.Clamp((hour - WorkFrom) * HourSeconds * pace, 0, total);
        speed = distance < total ? pace : 0;
        var row = Math.Min(rows - 1, (int)(distance / period));
        var along = distance - row * period;
        var way = row % 2 == 0 ? 1 : -1;
        var v = (row - (rows - 1) / 2.0) * RowSpacing;
        double u, local;
        if (along <= side) (u, local) = (way * (along - side / 2), way > 0 ? 0 : Math.PI);
        else
        {
            var bend = (along - side) / Turn * Math.PI;
            u = way * (side / 2 + Math.Sin(bend) * RowSpacing / 2);
            v += (1 - Math.Cos(bend)) * RowSpacing / 2;
            local = way > 0 ? bend : Math.PI - bend;
        }
        var angle = RowAngle(parcel);
        double x = parcel.CentreX + u * Math.Cos(angle) - v * Math.Sin(angle), y = parcel.CentreY + u * Math.Sin(angle) + v * Math.Cos(angle);
        var task = TaskOf(parcel, day);
        return new FarmerView(parcel.Id, task, x, y, angle + local, true, total > 0 ? distance / total : 1, FarmRigs.RigFor(CropOf(parcel), task));
    }
}

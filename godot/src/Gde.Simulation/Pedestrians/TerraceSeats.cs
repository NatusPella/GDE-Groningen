namespace Gde.Pedestrians;

/// <summary>A chair on a café terrace: where it stands and which way the sitter looks, in radians.</summary>
public readonly record struct TerraceSeat(double X, double Y, double Heading);

/// <summary>
/// The chairs of the café terraces, where passers-by sit down (game/js/terraceseats.js). They follow from the eating
/// places alone, so the chairs stand the same for everyone.
/// </summary>
public sealed class TerraceSeats
{
    private const double Cell = 50, OutFront = 1.9, Apart = 0.65;
    private readonly Dictionary<(int, int), List<TerraceSeat>> _grid = [];

    public TerraceSeats(IEnumerable<(double X, double Y, double Angle)> places)
    {
        foreach (var (x, y, angle) in places)
            foreach (var seat in At(x, y, angle))
            {
                var key = Key(seat.X, seat.Y);
                if (!_grid.TryGetValue(key, out var list)) _grid[key] = list = [];
                list.Add(seat);
            }
    }

    /// <summary>The two chairs of one place, facing each other over a table in front of the door.</summary>
    public static TerraceSeat[] At(double x, double y, double angle)
    {
        double nx = Math.Cos(angle), ny = Math.Sin(angle), tx = -ny, ty = nx, cx = x + nx * OutFront, cy = y + ny * OutFront;
        var along = Math.Atan2(ty, tx);
        return [new(cx - tx * Apart, cy - ty * Apart, along), new(cx + tx * Apart, cy + ty * Apart, along + Math.PI)];
    }

    /// <summary>Terraces are out on dry days between eleven and eleven.</summary>
    public static bool Open(double hour, double wetness) => hour is >= 11 and < 23 && wetness <= 0.3;

    private static (int, int) Key(double x, double y) => ((int)Math.Floor(x / Cell), (int)Math.Floor(y / Cell));

    /// <summary>The nearest chair within reach that <paramref name="taken"/> does not claim, or null.</summary>
    public TerraceSeat? Free(double x, double y, double reach, Func<TerraceSeat, bool> taken)
    {
        TerraceSeat? best = null;
        var closest = reach * reach;
        var (kx, ky) = Key(x, y);
        for (var i = -1; i <= 1; i++)
        for (var j = -1; j <= 1; j++)
        {
            if (!_grid.TryGetValue((kx + i, ky + j), out var list)) continue;
            foreach (var seat in list)
            {
                var d = (seat.X - x) * (seat.X - x) + (seat.Y - y) * (seat.Y - y);
                if (d < closest && !taken(seat)) (best, closest) = (seat, d);
            }
        }
        return best;
    }
}

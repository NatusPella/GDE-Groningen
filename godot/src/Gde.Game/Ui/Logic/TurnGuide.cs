namespace Gde.Ui;

public enum TurnKind { Left, Right, SharpLeft, SharpRight }

/// <summary>A turn of the route: how far along it is, where it is and the heading after it (atan2 in world x, y).</summary>
public readonly record struct Turn(TurnKind Kind, double Metres, double X, double Y, double Heading);

/// <summary>
/// The next turns of a route (hudgps.js, turnarrows.js), so the card "Over 200 m rechtsaf" and the arrows in the
/// street always mean the same corner. World y points south, so a right turn is a positive change of heading.
/// </summary>
public static class TurnGuide
{
    /// <summary>Bends of at least ~35 degrees count; from ~125 degrees it is a sharp turn.</summary>
    private const double MinTurn = 0.6, Sharp = 2.2;
    /// <summary>Kinks closer together than this are one corner; shorter steps are noise.</summary>
    private const double MergeM = 14, StepM = 2;

    /// <summary>
    /// Fills <paramref name="into"/> with the turns within <paramref name="ahead"/> metres along the route, which
    /// starts at (x, y) and goes on with point <paramref name="next"/> and further. Returns how many; no allocations.
    /// </summary>
    public static int Find(double x, double y, IReadOnlyList<Gde.World.Point> route, int next, double ahead, Span<Turn> into)
    {
        var count = 0;
        double ax = x, ay = y, along = 0;
        var i = next;
        while (count < into.Length && Step(route, ref i, ax, ay, out var bx, out var by))
        {
            along += Math.Sqrt((bx - ax) * (bx - ax) + (by - ay) * (by - ay));
            if (along > ahead) break;
            // the heading after the corner: over the next metres, so two short kinks read as one turn
            var j = i + 1;
            double cx = bx, cy = by, run = 0, px = bx, py = by;
            while (run < MergeM && Step(route, ref j, px, py, out var qx, out var qy))
            {
                run += Math.Sqrt((qx - px) * (qx - px) + (qy - py) * (qy - py));
                (cx, cy, px, py) = (qx, qy, qx, qy);
                j++;
            }
            if (run <= 0) break;
            var before = Math.Atan2(by - ay, bx - ax);
            var after = Math.Atan2(cy - by, cx - bx);
            var bend = Math.IEEERemainder(after - before, Math.Tau);
            (ax, ay) = (bx, by);
            i++;
            if (Math.Abs(bend) < MinTurn) continue;
            var right = bend > 0;
            var kind = Math.Abs(bend) > Sharp ? right ? TurnKind.SharpRight : TurnKind.SharpLeft : right ? TurnKind.Right : TurnKind.Left;
            into[count++] = new Turn(kind, along, bx, by, after);
            // the rest of a merged corner is not a second turn
            while (i < j - 1 && Step(route, ref i, ax, ay, out var sx, out var sy) && Math.Sqrt((sx - bx) * (sx - bx) + (sy - by) * (sy - by)) < MergeM)
            {
                along += Math.Sqrt((sx - ax) * (sx - ax) + (sy - ay) * (sy - ay));
                (ax, ay) = (sx, sy);
                i++;
            }
        }
        return count;
    }

    // the next point at least a step away; the last point always counts
    private static bool Step(IReadOnlyList<Gde.World.Point> route, ref int i, double x, double y, out double toX, out double toY)
    {
        for (; i < route.Count; i++)
        {
            (toX, toY) = (route[i].X, route[i].Y);
            var far = (toX - x) * (toX - x) + (toY - y) * (toY - y);
            if (far >= StepM * StepM || i == route.Count - 1 && far > 0) return true;
        }
        (toX, toY) = (x, y);
        return false;
    }

    /// <summary>Below this the card says "Nu".</summary>
    public const double Now = 25;

    /// <summary>The distance as a navigation voice rounds it.</summary>
    public static int Rounded(double metres) => (int)(metres < 100 ? Math.Round(metres / 10) * 10 : Math.Round(metres / 50) * 50);

    /// <summary>Whole minutes for the remaining metres: the current speed when moving, else a usual speed.</summary>
    public static int Minutes(double metres, double speed, double usual)
    {
        var v = Math.Max(usual * 0.6, Math.Abs(speed) > 2 ? Math.Abs(speed) : usual);
        return Math.Max(1, (int)Math.Round(metres / v / 60));
    }
}

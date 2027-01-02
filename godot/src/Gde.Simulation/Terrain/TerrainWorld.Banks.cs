using Gde.Core;
using Gde.Vehicles;

namespace Gde.Terrain;

/// <summary>
/// The banks under raised roads and railways as solid ground: who comes from the meadow goes up the slope, and the abutment
/// under a deck stops them. A street that runs through lower down keeps its room.
/// </summary>
public sealed partial class TerrainWorld
{
    /// <summary>So near in height a way is the one that lies on the bank, and carries who stands there itself.</summary>
    private const double OnBank = 0.6;
    /// <summary>This far under the top of a bank a way runs below it (Gde.Baker, Roads.BankOnLane), with so much beside it.</summary>
    private const double Below = 0.5, Beside = 0.15;

    /// <summary>
    /// The top of the bank at a point, or null where there is none. <paramref name="paved"/> is true where a road or path on
    /// top of it is the surface.
    /// </summary>
    private double? BankAt(double x, double y, out bool paved)
    {
        paved = false;
        var best = double.NegativeInfinity;
        var (i, j) = TileOf(x, y);
        for (var a = i - 1; a <= i + 1; a++)
        for (var b = j - 1; b <= j + 1; b++)
        {
            if (Tile(a, b) is not { } tile) continue;
            foreach (var n in tile.BankGrid.At(x, y))
                if (!tile.Banks[n].Deck) best = Math.Max(best, TopOf(tile.Banks[n], x, y));
        }
        if (double.IsNegativeInfinity(best)) return null;
        for (var a = i - 1; a <= i + 1; a++)
        for (var b = j - 1; b <= j + 1; b++)
        {
            if (Tile(a, b) is not { } tile) continue;
            foreach (var n in tile.RoadGrid.At(x, y))
            {
                ref readonly var s = ref tile.Segments[n];
                if (s.Tunnel || !On(s with { Half = s.Half + Beside }, x, y, out var z)) continue;
                if (Math.Abs(z - best) <= OnBank && On(s, x, y, out _)) paved = true;
                // no bank over what runs below it: the lanes of a lower road, and further down its pavement and the
                // paths too (the baker cuts the slope there)
                else if (!s.Deck && (z < best - OnBank && s.Cars && On(s, x, y, out _) || z < best - Below)) return null;
            }
        }
        return best;
    }

    private double TopOf(in Bank b, double x, double y)
    {
        double dx = b.Bx - b.Ax, dy = b.By - b.Ay, l2 = dx * dx + dy * dy;
        if (l2 < 1e-9) return double.NegativeInfinity;
        var t = ((x - b.Ax) * dx + (y - b.Ay) * dy) / l2;
        var along = Math.Clamp(t, 0, 1);
        double ex = b.Ax + dx * along - x, ey = b.Ay + dy * along - y, off = Math.Sqrt(ex * ex + ey * ey) - b.Half;
        double top = b.Za + (b.Zb - b.Za) * along, run = (b.UpA + (b.UpB - b.UpA) * along) * Bank.Run;
        if (off >= run && off > 0) return double.NegativeInfinity;
        // round the end of a piece as round the outside of a bend, but not past an abutment
        if (t < 0 && !Rounds(b, false, x, y) || t > 1 && !Rounds(b, true, x, y)) return double.NegativeInfinity;
        return off <= 0 ? top : top + (TerrainHeight(x, y) - top) * (off / run);
    }

    // whether the slope goes round an end here: between two pieces only in the wedge the bend leaves open, or a long slope
    // would come out from under the abutment at the end of the next piece
    private bool Rounds(in Bank b, bool atB, double x, double y)
    {
        var end = atB ? b.B : b.A;
        if (end == BankEnd.Runs)
            return atB ? (x - b.Bx) * b.After.X + (y - b.By) * b.After.Y <= 0 : (x - b.Ax) * b.Before.X + (y - b.Ay) * b.Before.Y >= 0;
        return !Ends(b, atB) && !UnderDeck(x, y, atB ? b.Zb : b.Za);
    }

    private bool UnderDeck(double x, double y, double top)
    {
        var (i, j) = TileOf(x, y);
        for (var a = i - 1; a <= i + 1; a++)
        for (var b = j - 1; b <= j + 1; b++)
        {
            if (Tile(a, b) is not { } tile) continue;
            foreach (var n in tile.RoadGrid.At(x, y))
                if (tile.Segments[n].Deck && On(tile.Segments[n], x, y, out var z) && Math.Abs(z - top) < 2) return true;
        }
        return false;
    }

    // whether the bank stops at an abutment at one of its ends
    private bool Ends(in Bank bank, bool atB)
    {
        var end = atB ? bank.B : bank.A;
        if (end != BankEnd.Way) return end == BankEnd.Abutment;
        double dx = bank.Bx - bank.Ax, dy = bank.By - bank.Ay, length = Math.Sqrt(dx * dx + dy * dy), way = atB ? 1 / length : -1 / length;
        double x = (atB ? bank.Bx : bank.Ax) + dx * way, y = (atB ? bank.By : bank.Ay) + dy * way, top = atB ? bank.Zb : bank.Za;
        var (i, j) = TileOf(x, y);
        for (var a = i - 1; a <= i + 1; a++)
        for (var b = j - 1; b <= j + 1; b++)
        {
            if (Tile(a, b) is not { } tile) continue;
            foreach (var n in tile.RoadGrid.At(x, y))
                if (tile.Segments[n].Deck && On(tile.Segments[n], x, y, out var z) && Math.Abs(z - top) < OnBank) return true;
            foreach (var n in tile.BankGrid.At(x, y))
                if (tile.Banks[n].Deck && OnDeck(tile.Banks[n], x, y, out var z) && Math.Abs(z - top) < OnBank) return true;
        }
        return false;
    }

    private static bool OnDeck(in Bank b, double x, double y, out double z) =>
        On(new RoadSegment(b.Ax, b.Ay, b.Bx, b.By, b.Half, b.Za, b.Zb, default, false), x, y, out z);

    /// <summary>The deck of a railway bridge here, at most <paramref name="limit"/> high, or negative infinity.</summary>
    private double RailDeck(double x, double y, double limit)
    {
        var best = double.NegativeInfinity;
        var (i, j) = TileOf(x, y);
        for (var a = i - 1; a <= i + 1; a++)
        for (var b = j - 1; b <= j + 1; b++)
        {
            if (Tile(a, b) is not { } tile) continue;
            foreach (var n in tile.BankGrid.At(x, y))
                if (tile.Banks[n].Deck && OnDeck(tile.Banks[n], x, y, out var z) && z <= limit) best = Math.Max(best, z);
        }
        return best;
    }

    /// <summary>Whether a spot lies inside a bank for something at this height: higher than it can step.</summary>
    public bool InBank(double x, double y, double z) => BankAt(x, y, out _) is { } top && top > z + StepUp;

    /// <summary>The top of the bank here, for whoever must not look at it from inside (the camera); null where there is none.</summary>
    public double? BankTop(double x, double y) => BankAt(x, y, out _);

    private const double MostTilt = 0.7;

    /// <summary>
    /// How something on wheels stands on a bank: nose up and right side down, in radians. Null where no bank is near, so that
    /// it costs nothing in an ordinary street.
    /// </summary>
    public (double Nose, double Right)? Stand(WorldPos at, double heading, double halfLength, double halfWidth)
    {
        var (i, j) = TileOf(at.X, at.Y);
        var near = false;
        for (var a = i - 1; a <= i + 1; a++)
        for (var b = j - 1; b <= j + 1; b++)
            near |= _tiles.TryGetValue((a, b), out var tile) && tile is not null && !tile.BankGrid.At(at.X, at.Y).IsEmpty;
        if (!near) return null;
        var (uy, ux) = Math.SinCos(heading);
        double front = Under(ux * halfLength, uy * halfLength), back = Under(-ux * halfLength, -uy * halfLength);
        double right = Under(-uy * halfWidth, ux * halfWidth), left = Under(uy * halfWidth, -ux * halfWidth);
        return (Tilt(front - back, halfLength), Tilt(left - right, halfWidth));

        // a wheel past the edge of a deck hangs on in the air
        double Under(double dx, double dy)
        {
            var reach = Math.Sqrt(dx * dx + dy * dy) + 0.3;
            var z = GroundHeight(at.X + dx, at.Y + dy, at.Height);
            return Math.Abs(z - at.Height) <= reach ? z : at.Height;
        }
        static double Tilt(double rise, double half) => Math.Clamp(Math.Atan2(rise, 2 * half), -MostTilt, MostTilt);
    }

    // the abutments near a spot, for whoever is in front of one
    private int Abutments(TerrainTile tile, double x, double y, double radius, Span<Obstacle> found, int count)
    {
        if (tile.Banks.Length == 0) return count;
        for (var cx = Grid.CellOf(x - radius); cx <= Grid.CellOf(x + radius); cx++)
        for (var cy = Grid.CellOf(y - radius); cy <= Grid.CellOf(y + radius); cy++)
            foreach (var n in tile.BankGrid.InCell(cx, cy))
            {
                ref readonly var b = ref tile.Banks[n];
                if (b.Deck) continue;
                double dx = b.Bx - b.Ax, dy = b.By - b.Ay, length = Math.Sqrt(dx * dx + dy * dy);
                if (length < 1e-4) continue;
                for (var k = 0; k < 2; k++)
                {
                    var atB = k == 1;
                    if ((atB ? b.B : b.A) == BankEnd.Runs || (atB ? b.UpB : b.UpA) < StepUp) continue;
                    double ex = atB ? b.Bx : b.Ax, ey = atB ? b.By : b.Ay, ox = atB ? dx / length : -dx / length, oy = atB ? dy / length : -dy / length;
                    var ahead = (x - ex) * ox + (y - ey) * oy;
                    if (ahead < 0 || ahead > radius || !Ends(b, atB)) continue;
                    double left = Wing(b, ex, ey, ox, oy, -1, atB), right = Wing(b, ex, ey, ox, oy, 1, atB);
                    var wall = new Obstacle(ex + oy * left, ey - ox * left, ex - oy * right, ey + ox * right, 0, (atB ? b.Zb : b.Za) - 0.15);
                    if (count == found.Length) return count;
                    if (Distance2(wall.Ax, wall.Ay, wall.Bx, wall.By, x, y) <= radius * radius && !found[..count].Contains(wall)) found[count++] = wall;
                }
            }
        return count;
    }

    // how far the wall reaches to one side: to where the slope beside it is low enough to step on, and not over a street
    private double Wing(in Bank b, double ex, double ey, double ox, double oy, int side, bool atB)
    {
        double reach = b.Half, end = b.Half + ((atB ? b.UpB : b.UpA) - StepUp) * Bank.Run;
        while (reach < end)
        {
            var next = Math.Min(end, reach + 1);
            if (BankAt(ex - ox * 0.3 - oy * next * side, ey - oy * 0.3 + ox * next * side, out _) is null) break;
            reach = next;
        }
        return reach;
    }
}

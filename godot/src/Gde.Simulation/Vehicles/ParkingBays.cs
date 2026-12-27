using Gde.World;

namespace Gde.Vehicles;

public readonly record struct Bay(long Key, double X, double Y, double Heading, string Model, int Paint);

/// <summary>
/// Kerb places along the slow streets of the loaded tiles (game/js/parkedcars.js). The same street always
/// gives the same places with the same vehicle. Immutable, so it can be built off the game thread.
/// </summary>
public sealed class ParkingBays
{
    private const double Cell = 64, Gap = 6.4, EndClear = 7, Kerb = 3.4, OtherRoad = 2.8, Fill = 0.3, MaxSpeed = 14.5;
    private readonly Dictionary<(int, int), List<Bay>> _cells = [];

    public static readonly ParkingBays Empty = new();

    private ParkingBays() { }

    public int Count { get; private set; }

    /// <param name="profile">The neighbourhood profile of <see cref="TrafficLooks.Profiles"/> at a spot.</param>
    public ParkingBays(NavGraph graph, IReadOnlyList<TileContent>? tiles = null, Func<double, double, int>? profile = null)
    {
        if (tiles is not null)
        {
            var yards = new List<Bay>();
            TrailerYards.Add(tiles, yards);
            foreach (var bay in yards) Keep(bay);
        }
        var streets = new List<(NavNode A, NavNode B, double Speed, bool Bridge)>();
        var segments = new Dictionary<(int, int), List<int>>();
        foreach (var edge in graph.Edges)
        {
            var (a, b) = (graph.Nodes[edge.From], graph.Nodes[edge.To]);
            // every road once, whichever way the edge runs
            if ((edge.Access & Access.Car) == 0 || a.X > b.X || (a.X == b.X && a.Y >= b.Y)) continue;
            for (var x = Index(Math.Min(a.X, b.X) - OtherRoad); x <= Index(Math.Max(a.X, b.X) + OtherRoad); x++)
            for (var y = Index(Math.Min(a.Y, b.Y) - OtherRoad); y <= Index(Math.Max(a.Y, b.Y) + OtherRoad); y++)
            {
                if (!segments.TryGetValue((x, y), out var list)) segments[(x, y)] = list = [];
                list.Add(streets.Count);
            }
            streets.Add((a, b, edge.SpeedMps, edge.Bridge));
        }
        for (var s = 0; s < streets.Count; s++)
        {
            var (a, b, speed, bridge) = streets[s];
            double dx = b.X - a.X, dy = b.Y - a.Y, length = Math.Sqrt(dx * dx + dy * dy);
            if (bridge || speed > MaxSpeed || length < 2 * EndClear) continue;
            dx /= length;
            dy /= length;
            var k = 0;
            for (var along = EndClear; along <= length - EndClear; along += Gap, k++)
                for (var side = -1; side <= 1; side += 2)
                {
                    var hash = Hash((long)Math.Round(a.X * 10), (long)Math.Round(a.Y * 10), (long)Math.Round(b.X * 10) * 31 + (long)Math.Round(b.Y * 10), k * 2 + side);
                    if ((hash & 1023) >= Fill * 1024) continue;
                    double x = a.X + dx * along - dy * side * Kerb, y = a.Y + dy * along + dx * side * Kerb;
                    if (OnOtherRoad(x, y, s)) continue;
                    var variant = TrafficLooks.Variant((int)((hash >> 16) & 0x7fffffff), profile?.Invoke(x, y) ?? 0, 12);
                    var roll = (int)((hash >> 10) % 100);
                    var look = TrafficLooks.Of(roll < 14, variant, parked: true);
                    var model = roll switch
                    {
                        >= 16 and < 18 => "brommer",
                        18 => "klassieker",
                        _ => look.Model,
                    };
                    var bay = new Bay((long)(hash & long.MaxValue) | 1, x, y, Math.Atan2(dy, dx) + (side > 0 ? 0 : Math.PI), model, look.Paint);
                    Keep(bay);
                }
        }

        bool OnOtherRoad(double x, double y, int own)
        {
            if (!segments.TryGetValue((Index(x), Index(y)), out var near)) return false;
            foreach (var i in near)
            {
                if (i == own) continue;
                var (a, b, _, _) = streets[i];
                double ex = b.X - a.X, ey = b.Y - a.Y, l2 = ex * ex + ey * ey;
                var t = l2 > 0 ? Math.Clamp(((x - a.X) * ex + (y - a.Y) * ey) / l2, 0, 1) : 0;
                double ox = x - a.X - ex * t, oy = y - a.Y - ey * t;
                if (ox * ox + oy * oy < OtherRoad * OtherRoad) return true;
            }
            return false;
        }
    }

    private void Keep(Bay bay)
    {
        var key = (Index(bay.X), Index(bay.Y));
        if (!_cells.TryGetValue(key, out var cell)) _cells[key] = cell = [];
        cell.Add(bay);
        Count++;
    }

    private static int Index(double v) => (int)Math.Floor(v / Cell);

    /// <summary>Adds the places within the radius to <paramref name="found"/>.</summary>
    public void Near(double x, double y, double radius, List<Bay> found)
    {
        for (var i = Index(x - radius); i <= Index(x + radius); i++)
        for (var j = Index(y - radius); j <= Index(y + radius); j++)
        {
            if (!_cells.TryGetValue((i, j), out var cell)) continue;
            foreach (var bay in cell)
                if ((bay.X - x) * (bay.X - x) + (bay.Y - y) * (bay.Y - y) <= radius * radius) found.Add(bay);
        }
    }

    private static ulong Hash(long a, long b, long c, long d)
    {
        unchecked
        {
            var h = 14695981039346656037ul;
            foreach (var v in (ReadOnlySpan<long>)[a, b, c, d])
                h = (h ^ (ulong)v) * 1099511628211ul;
            h ^= h >> 33;
            h *= 0xff51afd7ed558ccdul;
            return h ^ (h >> 33);
        }
    }
}

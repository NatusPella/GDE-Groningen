using Gde.Parking;
using Gde.World;

namespace Gde.Vehicles;

/// <summary>
/// A place for a parked vehicle. A place from the real data has a size (<paramref name="Length"/> above zero): there
/// the car of the day is chosen as it appears, and <paramref name="Alone"/> says nothing lies beside it.
/// </summary>
public readonly record struct Bay(long Key, double X, double Y, double Heading, string Model, int Paint,
    BayClass Kind = BayClass.Home, double Length = 0, double Width = 0, int Profile = 0, bool Alone = false)
{
    public bool Real => Length > 0;
}

/// <summary>
/// The parking places of the loaded tiles (game/js/parkedcars.js): those of the real data, and kerb places along slow
/// streets where the data knows nothing. The same street always gives the same places. Immutable, so it can be built
/// off the game thread.
/// </summary>
public sealed class ParkingBays
{
    private const double Cell = 64, Gap = 6.4, EndClear = 7, Kerb = 3.4, OtherRoad = 2.8, Fill = 0.3, MaxSpeed = 14.5;
    // kerb places give way to real ones this near, and to a parking ban; a real place in the road moves this far at most
    private const double NearPaid = 25, NearOther = 16, BanReach = 6, RoadClear = 2.4, MaxShift = 1.2, RoadSeen = 14;
    // a place counts as built-up with this many buildings in the cells around it; faster roads outside get no kerb cars
    private const int Urban = 12;
    private const double VillageSpeed = 9;
    private readonly Dictionary<(int, int), List<Bay>> _cells = [];

    public static readonly ParkingBays Empty = new();

    private ParkingBays() { }

    public int Count { get; private set; }

    /// <param name="profile">The neighbourhood profile of <see cref="TrafficLooks.Profiles"/> at a spot.</param>
    public ParkingBays(NavGraph graph, IReadOnlyList<TileContent>? tiles = null, Func<double, double, int>? profile = null, ParkingMap? data = null)
    {
        var built = new Dictionary<(int, int), int>();
        foreach (var tile in tiles ?? [])
            foreach (var ring in tile.Buildings)
            {
                if (ring.Length == 0) continue;
                var at = (Index(ring[0].X), Index(ring[0].Y));
                built[at] = built.GetValueOrDefault(at) + 1;
            }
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
                    var urban = tiles is null || IsUrban(x, y);
                    if (data is not null && (!urban && speed > VillageSpeed || data.Banned(x, y, BanReach) || data.Near(x, y, NearOther) is not null
                        || data.ZoneNear(x, y, NearPaid) is not null)) continue;
                    var variant = TrafficLooks.Variant((int)((hash >> 16) & 0x7fffffff), profile?.Invoke(x, y) ?? 0, 12);
                    var roll = (int)((hash >> 10) % 100);
                    var look = TrafficLooks.Of(roll < 14, variant, parked: true);
                    var model = roll switch
                    {
                        >= 16 and < 18 => "brommer",
                        18 => "klassieker",
                        _ => look.Model,
                    };
                    var bay = new Bay((long)(hash & long.MaxValue) | 1, x, y, Math.Atan2(dy, dx) + (side > 0 ? 0 : Math.PI), model, look.Paint, urban ? BayClass.Home : BayClass.Village);
                    Keep(bay);
                }
        }

        if (data is not null && tiles is not null) Real();

        void Real()
        {
            var found = new List<ParkingMap.Bay>();
            foreach (var tile in tiles)
            {
                double x0 = WorldIndex.OriginX + tile.Tile.I * WorldIndex.TileM, y0 = WorldIndex.OriginY + tile.Tile.J * WorldIndex.TileM;
                data.In(x0, y0, x0 + WorldIndex.TileM, y0 + WorldIndex.TileM, found);
            }
            foreach (var place in found)
            {
                var (x, y) = (place.X, place.Y);
                var driveway = place.Group == BayGroup.Driveway;
                if (!driveway && !OffRoad(ref x, ref y)) continue;
                var urban = place.Source == 0 || IsUrban(x, y);
                var kind = ClassOf(place, data, urban);
                long key = (1L << 62) | (uint)place.Id;
                double heading = place.Angle;
                if (Nearest(x, y) is var (qx, qy, tx, ty))
                {
                    double wanted;
                    if (place.Shape == 0)
                    {
                        // with the traffic: the bay lies to the right of the direction of travel
                        var way = (x - qx) * -ty + (y - qy) * tx > 0 ? 1 : -1;
                        wanted = Math.Atan2(ty * way, tx * way);
                    }
                    else wanted = Math.Atan2(y - qy, x - qx);
                    if (ParkingOccupancy.Roll(key, 3, 2) > ParkingOccupancy.NoseIn(kind, place.Shape == 0)) wanted += Math.PI;
                    if (Math.Cos(wanted - heading) < 0) heading += Math.PI;
                }
                else if (ParkingOccupancy.Roll(key, 3, 1) >= 0.5) heading += Math.PI;
                var alone = true;
                foreach (var other in found)
                {
                    // the list is by tile and cell, so a neighbour is close by in it; a full search costs too much
                    if (other.Id == place.Id || Math.Abs(other.Id - place.Id) > 4) continue;
                    double ox = other.X - place.X, oy = other.Y - place.Y, reach = place.Width + 2.2;
                    if (ox * ox + oy * oy < reach * reach) alone = false;
                }
                Keep(new Bay(key, x, y, heading, "", 0, kind, place.Length, place.Width, profile?.Invoke(x, y) ?? 0, alone));
            }
        }

        bool IsUrban(double x, double y)
        {
            var n = 0;
            for (var i = -1; i <= 1; i++)
                for (var j = -1; j <= 1; j++) n += built.GetValueOrDefault((Index(x) + i, Index(y) + j));
            return n >= Urban;
        }

        // the nearest street within reach: the closest point and the direction of the road there
        (double X, double Y, double Tx, double Ty)? Nearest(double x, double y)
        {
            (double, double, double, double)? best = null;
            var distance = RoadSeen * RoadSeen;
            for (var i = Index(x - RoadSeen); i <= Index(x + RoadSeen); i++)
                for (var j = Index(y - RoadSeen); j <= Index(y + RoadSeen); j++)
                {
                    if (!segments.TryGetValue((i, j), out var near)) continue;
                    foreach (var s in near)
                    {
                        var (a, b, _, bridge) = streets[s];
                        double ex = b.X - a.X, ey = b.Y - a.Y, l2 = ex * ex + ey * ey;
                        if (bridge || l2 <= 0) continue;
                        var t = Math.Clamp(((x - a.X) * ex + (y - a.Y) * ey) / l2, 0, 1);
                        double qx = a.X + ex * t, qy = a.Y + ey * t, d = (x - qx) * (x - qx) + (y - qy) * (y - qy);
                        if (d >= distance) continue;
                        distance = d;
                        var l = Math.Sqrt(l2);
                        best = (qx, qy, ex / l, ey / l);
                    }
                }
            return best;
        }

        // the strip of the municipality lies within the width of the road here: move to the verge, or give the place up
        bool OffRoad(ref double x, ref double y)
        {
            if (Nearest(x, y) is not var (qx, qy, _, _)) return true;
            var d = Math.Sqrt((x - qx) * (x - qx) + (y - qy) * (y - qy));
            if (d >= RoadClear) return true;
            if (d < RoadClear - MaxShift || d < 1e-6) return false;
            (x, y) = (qx + (x - qx) / d * RoadClear, qy + (y - qy) / d * RoadClear);
            return true;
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

    private static BayClass ClassOf(ParkingMap.Bay place, ParkingMap data, bool urban) => place.Group switch
    {
        BayGroup.Disabled => BayClass.Disabled,
        BayGroup.Loading => BayClass.Loading,
        BayGroup.Taxi => BayClass.Taxi,
        BayGroup.Charging => BayClass.Charger,
        BayGroup.Shared => BayClass.SharedCar,
        BayGroup.Kiss => BayClass.Kiss,
        BayGroup.Driveway => BayClass.Driveway,
        _ when place.Zone is { } zone => zone.Class,
        _ when place.Source > 0 && data.LotAt(place.X, place.Y) is { } lot =>
            lot.ParkRide ? BayClass.ParkAndRide : lot.Type is 2 or 3 or 5 or 7 ? BayClass.Garage
            : lot.Private || lot.Access is 4 or 5 ? BayClass.Office : lot.Access == 2 ? BayClass.Shop : urban ? BayClass.CarPark : BayClass.Village,
        _ => urban ? BayClass.Home : BayClass.Village,
    };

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

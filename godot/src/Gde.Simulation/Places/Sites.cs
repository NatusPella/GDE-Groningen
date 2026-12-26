using Gde.Core;

namespace Gde.Places;

/// <summary>Everything that stands somewhere in the province. The names match the kinds in points.json.</summary>
public enum SiteKind : byte
{
    Shop, Storefront, Eatery, Garage, Fuel, Hospital, GpPost, Doctors, Pharmacy, Ambulance, Police, Fire, BusStation, Taxi,
    Parking, StreetParking, ParkingGarage, CarWash, BoatRental, BikeRental, Marina, Harbour, Lock, LockGate, Bridge, Weir,
    Slipway, Dike, Breakwater, Pier, Groyne, Lighthouse, DiveSpot, Platform, Chimney, Mast, Monument, Park, FootballPitch,
    Padel, Golf, Landmark, Safehouse, Parcel, Yard,
}

/// <summary>A set of site kinds, to search for one or more at once.</summary>
public readonly record struct SiteSet(ulong Bits)
{
    public static readonly SiteSet All = new(ulong.MaxValue);
    public static SiteSet Of(SiteKind kind) => new(1UL << (int)kind);
    public static SiteSet Of(params ReadOnlySpan<SiteKind> kinds)
    {
        ulong bits = 0;
        foreach (var kind in kinds) bits |= 1UL << (int)kind;
        return new SiteSet(bits);
    }

    public bool Has(SiteKind kind) => (Bits & 1UL << (int)kind) != 0;
}

/// <summary>
/// One place. Sub is the refinement of the kind: the economy's shop id for a Shop, the sort of eatery or storefront,
/// the sort of bridge or landmark, or the id of a safehouse, parcel or yard. Angle, length and width are zero for a point.
/// </summary>
public sealed record Site(SiteKind Kind, string Sub, TextKey? Name, double X, double Y, double Angle = 0, double Length = 0, double Width = 0);

/// <summary>A fixed grid over the sites; searching it does not allocate.</summary>
public sealed class SiteIndex
{
    private const double Cell = 500;
    private readonly Site[] _sites;
    private readonly Dictionary<long, int[]> _cells;
    private readonly int _minX = int.MaxValue, _minY = int.MaxValue, _maxX = int.MinValue, _maxY = int.MinValue;

    public SiteIndex(IReadOnlyList<Site> sites)
    {
        _sites = [.. sites];
        var cells = new Dictionary<long, List<int>>();
        for (var i = 0; i < _sites.Length; i++)
        {
            var (cx, cy) = (CellOf(_sites[i].X), CellOf(_sites[i].Y));
            (_minX, _minY, _maxX, _maxY) = (Math.Min(_minX, cx), Math.Min(_minY, cy), Math.Max(_maxX, cx), Math.Max(_maxY, cy));
            if (!cells.TryGetValue(Key(cx, cy), out var list)) cells[Key(cx, cy)] = list = [];
            list.Add(i);
        }
        _cells = cells.ToDictionary(c => c.Key, c => c.Value.ToArray());
    }

    public int Count => _sites.Length;
    public Site this[int index] => _sites[index];

    private static int CellOf(double v) => (int)Math.Floor(v / Cell);
    private static long Key(int x, int y) => (long)x << 32 | (uint)y;

    /// <summary>The sites in a box, as indices. Returns how many were written; the rest is left out.</summary>
    public int Query(double x0, double y0, double x1, double y1, SiteSet set, Span<int> into) => Query(x0, y0, x1, y1, set, -1, into);

    /// <summary>As above; with a tier of zero or more only the sites whose marker starts at exactly that zoom level.</summary>
    internal int Query(double x0, double y0, double x1, double y1, SiteSet set, int tier, Span<int> into)
    {
        var count = 0;
        if (_sites.Length == 0) return 0;
        var (fromX, toX) = (Math.Max(CellOf(x0), _minX), Math.Min(CellOf(x1), _maxX));
        var (fromY, toY) = (Math.Max(CellOf(y0), _minY), Math.Min(CellOf(y1), _maxY));
        for (var cx = fromX; cx <= toX; cx++)
        for (var cy = fromY; cy <= toY; cy++)
        {
            if (!_cells.TryGetValue(Key(cx, cy), out var cell)) continue;
            foreach (var i in cell)
            {
                var s = _sites[i];
                if (!set.Has(s.Kind) || s.X < x0 || s.X > x1 || s.Y < y0 || s.Y > y1) continue;
                if (tier >= 0 && Markers.MinTier(s) != tier) continue;
                if (count == into.Length) return count;
                into[count++] = i;
            }
        }
        return count;
    }

    /// <summary>The nearest site of the set within reach, or -1.</summary>
    public int Nearest(SiteSet set, double x, double y, double reach = double.PositiveInfinity)
    {
        var best = -1;
        if (_sites.Length == 0) return best;
        var bestSquared = reach * reach;
        var (cx, cy) = (CellOf(x), CellOf(y));
        var rings = Math.Max(Math.Max(cx - _minX, _maxX - cx), Math.Max(cy - _minY, _maxY - cy));
        if (double.IsFinite(reach)) rings = Math.Min(rings, (int)(reach / Cell) + 1);
        for (var r = 0; r <= rings; r++)
        {
            // nothing in ring r is closer than r - 1 cells
            if (best >= 0 && (r - 1) * Cell * ((r - 1) * Cell) > bestSquared) break;
            for (var i = -r; i <= r; i++)
            {
                var step = Math.Abs(i) == r || r == 0 ? 1 : 2 * r;
                for (var j = -r; j <= r; j += step)
                {
                    if (!_cells.TryGetValue(Key(cx + i, cy + j), out var cell)) continue;
                    foreach (var k in cell)
                    {
                        var s = _sites[k];
                        if (!set.Has(s.Kind)) continue;
                        var d = (s.X - x) * (s.X - x) + (s.Y - y) * (s.Y - y);
                        if (d <= bestSquared) (best, bestSquared) = (k, d);
                    }
                }
            }
        }
        return best;
    }
}

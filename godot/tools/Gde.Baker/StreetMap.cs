using Gde.World;
using Fd = Gde.WorldBuilder.FdLibm;
using Jm = Gde.Baker.JsMath;

namespace Gde.Baker;

/// <summary>A road as the street rules ask it (the fields of a tile road the JavaScript game read).</summary>
internal sealed class StreetRoad
{
    public required Point[] Points { get; init; }
    public string Cat { get; init; } = "";
    public string Type { get; init; } = "";
    public double Width { get; init; }
    public bool Bridge { get; init; }
    public bool Tunnel { get; init; }
    public bool Movable { get; init; }
    /// <summary>A bus lane or a busway.</summary>
    public bool Bus { get; init; }
    /// <summary>The height profile; null when the road has none.</summary>
    public double[]? Z { get; init; }
    private (double MinX, double MinY, double MaxX, double MaxY)? _box;
    public (double MinX, double MinY, double MaxX, double MaxY) Box => _box ??= StreetQueries.BoxOf(Points);
}

/// <summary>A water or building outline; <see cref="Kind"/> is the kind of water, <see cref="Courts"/> the open courts of a building.</summary>
internal sealed class StreetShape
{
    public required Point[] Points { get; init; }
    public string Kind { get; init; } = "";
    public Point[][]? Courts { get; init; }
    private (double MinX, double MinY, double MaxX, double MaxY)? _box;
    public (double MinX, double MinY, double MaxX, double MaxY) Box => _box ??= StreetQueries.BoxOf(Points);
}

/// <summary>The map questions of the street rules. An answer may hold more than what was asked, and its order counts.</summary>
internal interface IStreetMap
{
    IReadOnlyList<StreetRoad> RoadsNear(double x, double y, double r);
    IReadOnlyList<StreetShape> WaterNear(double x, double y, double r);
    IReadOnlyList<StreetShape> BuildingsNear(double x, double y, double r);
    IReadOnlyList<Point> TreesNear(double x, double y, double r);
    /// <summary>On or beside a road above or under the street (elevation.js).</summary>
    bool OffStreetLevel(double x, double y);
    /// <summary>The horeca places of the map's meta.</summary>
    IReadOnlyList<Point> Horeca { get; }
    IReadOnlyList<(string Name, double X, double Y)> Neighbourhoods { get; }
}

/// <summary>The questions the game's modules put together from the map's answers (pedgeom.js, util.js, mapdata.js).</summary>
internal static class StreetQueries
{
    public static (double, double, double, double) BoxOf(Point[] points)
    {
        double x0 = double.PositiveInfinity, y0 = double.PositiveInfinity, x1 = double.NegativeInfinity, y1 = double.NegativeInfinity;
        foreach (var p in points)
        {
            if (p.X < x0) x0 = p.X;
            if (p.X > x1) x1 = p.X;
            if (p.Y < y0) y0 = p.Y;
            if (p.Y > y1) y1 = p.Y;
        }
        return (x0, y0, x1, y1);
    }

    /// <summary>util.js closestPointOnSegment: squared distance.</summary>
    public static double Dist2(double x, double y, Point a, Point b) => DetailMap.SegmentDistance2(x, y, a, b);

    public static bool InsideBuilding(this IStreetMap map, double x, double y)
    {
        foreach (var b in map.BuildingsNear(x, y, 1))
        {
            var (x0, y0, x1, y1) = b.Box;
            if (x < x0 || x > x1 || y < y0 || y > y1) continue;
            if (b.Courts is { } courts && courts.Any(c => DetailMap.Inside(x, y, c))) continue;
            if (DetailMap.Inside(x, y, b.Points)) return true;
        }
        return false;
    }

    public static bool OnBridge(this IStreetMap map, double x, double y)
    {
        foreach (var road in map.RoadsNear(x, y, 8))
        {
            if (!road.Bridge) continue;
            var reach = road.Width / 2 + 1.5;
            var p = road.Points;
            for (var i = 0; i < p.Length - 1; i++)
                if (Dist2(x, y, p[i], p[i + 1]) <= reach * reach) return true;
        }
        return false;
    }

    public static bool InWater(this IStreetMap map, double x, double y)
    {
        foreach (var w in map.WaterNear(x, y, 0.5))
        {
            var (x0, y0, x1, y1) = w.Box;
            if (x < x0 || x > x1 || y < y0 || y > y1) continue;
            if (DetailMap.Inside(x, y, w.Points)) return !map.OnBridge(x, y);
        }
        return false;
    }

    public static bool OnRoad(this IStreetMap map, double x, double y, double margin, params string[] cats)
    {
        foreach (var r in map.RoadsNear(x, y, 2 + margin))
        {
            if (Array.IndexOf(cats, r.Cat) < 0) continue;
            var half = (r.Width != 0 ? r.Width : 5) / 2 + margin;
            var (x0, y0, x1, y1) = r.Box;
            if (x < x0 - half || x > x1 + half || y < y0 - half || y > y1 + half) continue;
            var p = r.Points;
            for (var i = 0; i < p.Length - 1; i++)
                if (Dist2(x, y, p[i], p[i + 1]) < half * half) return true;
        }
        return false;
    }

    /// <summary>elevation.js surfaceHalfWidth.</summary>
    public static double SurfaceHalfWidth(StreetRoad r) => r.Width / 2 + (r.Cat is "major" or "normal" or "minor" ? 1.8 : 0.3);

    /// <summary>mapdata.js onCarriageway: within margin of a car carriageway, ring roads with their verge.</summary>
    public static bool OnCarriageway(this IStreetMap map, double x, double y, double margin)
    {
        foreach (var r in map.RoadsNear(x, y, 14))
        {
            if (r.Cat is not ("major" or "normal" or "minor" or "service")) continue;
            // derive.js isRingRoad
            var ring = r.Type is "motorway" or "motorway_link" or "trunk" or "trunk_link" || (r.Z is not null && r.Cat == "major");
            var half = (ring ? SurfaceHalfWidth(r) : r.Width / 2) + margin;
            if (half <= 0) continue;
            var (x0, y0, x1, y1) = r.Box;
            if (x < x0 - half || x > x1 + half || y < y0 - half || y > y1 + half) continue;
            var p = r.Points;
            for (var i = 0; i < p.Length - 1; i++)
                if (Dist2(x, y, p[i], p[i + 1]) < half * half) return true;
        }
        return false;
    }

    /// <summary>The direction of the nearest segment of the nearest car road within 120 m (cityprops.js nearestRoadAngle).</summary>
    public static double NearestRoadAngle(this IStreetMap map, double x, double y)
    {
        const double search = 120;
        var r = 30.0;
        StreetRoad? best = null;
        var nearest = double.PositiveInfinity;
        double angle = 0;
        while (best is null && r <= search)
        {
            foreach (var road in map.RoadsNear(x, y, r))
            {
                if (road.Cat is "foot" or "cycle") continue;
                var p = road.Points;
                for (var i = 0; i < p.Length - 1; i++)
                {
                    var d = Dist2(x, y, p[i], p[i + 1]);
                    if (d < nearest) { nearest = d; best = road; }
                }
            }
            r *= 2;
        }
        if (best is null) return 0;
        nearest = double.PositiveInfinity;
        for (var i = 0; i < best.Points.Length - 1; i++)
        {
            Point a = best.Points[i], b = best.Points[i + 1];
            var d = Dist2(x, y, a, b);
            if (d < nearest) (nearest, angle) = (d, Fd.Atan2(b.Y - a.Y, b.X - a.X));
        }
        return angle;
    }
}

using System.IO.Compression;
using System.Text.Json;
using Gde.World;

namespace Gde.Baker;

/// <summary>
/// The parking lots (parkinglots.js): the bays laid out in rows on the real outline, each one only where a car's corners
/// stand clear of buildings, water and through roads; outside the city the asphalt of the lot too.
/// </summary>
internal sealed partial class DetailParts
{
    private const double BayWidth = 2.5, BayDepth = 5.0, Aisle = 6.0, ParallelLength = 6.0, CarLength = 4.4, CarWidth = 1.8;
    private const int MaxBays = 300;

    private readonly record struct Bay(double X, double Y, double Angle, double Length, double Width);
    private sealed record Lot(Facility Place, double MinX, double MinY, double MaxX, double MaxY);

    private static List<Lot> Lots(Facilities facilities)
    {
        var lots = new List<Lot>();
        foreach (var kind in (string[])["parking", "streetpark", "garagepark"])
            foreach (var f in facilities.Of(kind))
            {
                // a garage mapped without an outline has no surface and is not painted
                if (f.Outline is not { } outline) continue;
                lots.Add(new Lot(f, outline.Min(p => p.X), outline.Min(p => p.Y), outline.Max(p => p.X), outline.Max(p => p.Y)));
            }
        return lots;
    }

    private static bool Blocked(DetailMap map, double x, double y)
    {
        if (map.OnBuilding(x, y, 0.5) || map.InWater(x, y)) return true;
        foreach (var r in map.RoadsNear(x, y, 8))
        {
            if (r.Kind is "foot" or "cycle" || r.Type == "service" || r.Z is not null) continue;
            var half = (r.Width != 0 ? r.Width : 6) / 2;
            for (var i = 0; i + 1 < r.Points.Length; i++)
                if (DetailMap.SegmentDistance2(x, y, r.Points[i], r.Points[i + 1]) < half * half) return true;
        }
        return false;
    }

    private static bool BoxFree(DetailMap map, Point[]? outline, double x, double y, double angle, double length, double width)
    {
        double c = Math.Cos(angle), s = Math.Sin(angle);
        foreach (var (lx, ly) in (ReadOnlySpan<(double, double)>)[(length / 2, width / 2), (length / 2, -width / 2), (-length / 2, width / 2), (-length / 2, -width / 2), (0, 0)])
        {
            double px = x + lx * c - ly * s, py = y + lx * s + ly * c;
            if (outline is not null && !DetailMap.Inside(px, py, outline)) return false;
            if (Blocked(map, px, py)) return false;
        }
        return true;
    }

    private static List<Bay> LotBays(DetailMap map, Facility f)
    {
        var bays = new List<Bay>();
        var outline = f.Outline!;
        if (outline.Length < 4)
        {
            if (f.Kind == "garagepark") EntranceBays(map, f, bays);
            return bays;
        }
        // the direction of the outline's longest edge
        double best = 0, angle = 0;
        for (var i = 0; i + 1 < outline.Length; i++)
        {
            double dx = outline[i + 1].X - outline[i].X, dy = outline[i + 1].Y - outline[i].Y, length = JsMath.Hypot(dx, dy);
            if (length > best) { best = length; angle = Math.Atan2(dy, dx); }
        }
        double ux = Math.Cos(angle), uy = Math.Sin(angle);
        double u0 = double.PositiveInfinity, u1 = double.NegativeInfinity, v0 = double.PositiveInfinity, v1 = double.NegativeInfinity;
        foreach (var p in outline)
        {
            double u = p.X * ux + p.Y * uy, v = -p.X * uy + p.Y * ux;
            u0 = Math.Min(u0, u);
            u1 = Math.Max(u1, u);
            v0 = Math.Min(v0, v);
            v1 = Math.Max(v1, v);
        }
        (double X, double Y) At(double u, double v) => (u * ux - v * uy, u * uy + v * ux);
        var depth = v1 - v0;
        if (depth < 4.5)
        {
            // a strip along the street: parallel bays
            var v = (v0 + v1) / 2;
            for (var u = u0 + ParallelLength / 2; u <= u1 - ParallelLength / 2 && bays.Count < MaxBays; u += ParallelLength)
            {
                var (x, y) = At(u, v);
                if (BoxFree(map, outline, x, y, angle, ParallelLength - 0.6, Math.Min(2.3, depth))) bays.Add(new Bay(x, y, angle, ParallelLength, 2.3));
            }
            return bays;
        }
        // rows of perpendicular bays, back to back, an aisle between each pair
        var rows = new List<(double V, int Face)>();
        for (var v = v0 + 0.3; v + BayDepth <= v1 - 0.3 + 1e-6;)
        {
            rows.Add((v + BayDepth / 2, 1));
            v += BayDepth;
            if (v + BayDepth <= v1 - 0.3)
            {
                rows.Add((v + BayDepth / 2, -1));
                v += BayDepth;
            }
            v += Aisle;
        }
        foreach (var (v, face) in rows)
        {
            var turned = angle + Math.PI / 2 * (face > 0 ? 1 : -1);
            for (var u = u0 + BayWidth / 2 + 0.3; u <= u1 - BayWidth / 2 - 0.3 && bays.Count < MaxBays; u += BayWidth)
            {
                var (x, y) = At(u, v);
                if (BoxFree(map, outline, x, y, turned, BayDepth - 0.4, BayWidth - 0.3)) bays.Add(new Bay(x, y, turned, BayDepth, BayWidth));
            }
        }
        return bays;
    }

    // a garage mapped as a point: parallel bays beside the nearest street, on free ground
    private static void EntranceBays(DetailMap map, Facility f, List<Bay> bays)
    {
        var angle = 0.0;
        var road = map.NearestDrivable(f.X, f.Y, 40);
        if (road is not null && road.Points.Length > 1)
        {
            var nearest = double.PositiveInfinity;
            for (var i = 0; i + 1 < road.Points.Length; i++)
            {
                var d = DetailMap.SegmentDistance2(f.X, f.Y, road.Points[i], road.Points[i + 1]);
                if (d < nearest)
                {
                    nearest = d;
                    angle = Math.Atan2(road.Points[i + 1].Y - road.Points[i].Y, road.Points[i + 1].X - road.Points[i].X);
                }
            }
        }
        double ux = Math.Cos(angle), uy = Math.Sin(angle);
        const double step = ParallelLength;
        foreach (var (du, dv) in (ReadOnlySpan<(double, double)>)[(0, 0), (step, 0), (-step, 0), (0, 2.8), (step, 2.8), (-step, 2.8), (0, -2.8), (step, -2.8), (-step, -2.8)])
        {
            if (bays.Count >= 4) break;
            double x = f.X + du * ux - dv * uy, y = f.Y + du * uy + dv * ux;
            if (BoxFree(map, null, x, y, angle, CarLength, CarWidth)) bays.Add(new Bay(x, y, angle, ParallelLength, 2.3));
        }
    }

    private Dictionary<(int, int), List<Bay>> _realBays = [];
    // the marked places of the municipality and OpenStreetMap, painted where they lie in the street
    private readonly Dictionary<(int, int), List<Bay>> _markedBays = [];

    // the places of the real data (game/data/parkeren_*.json.gz), where the game parks its cars
    private void RealBays(string game)
    {
        foreach (var name in (ReadOnlySpan<string>)["groningen", "osm", "bgt"])
        {
            var file = DataSrc.Shared(game, "data", $"parkeren_{name}.json.gz");
            if (!File.Exists(file)) continue;
            using var stream = new GZipStream(File.OpenRead(file), CompressionMode.Decompress);
            using var document = JsonDocument.Parse(stream);
            foreach (var cell in document.RootElement.GetProperty("cellen").EnumerateObject())
            {
                var comma = cell.Name.IndexOf(',');
                var key = (int.Parse(cell.Name[..comma]), int.Parse(cell.Name[(comma + 1)..]));
                if (!_realBays.TryGetValue(key, out var list)) _realBays[key] = list = [];
                var v = cell.Value.EnumerateArray().Select(n => n.GetInt32()).ToArray();
                for (var i = 0; i + 4 < v.Length; i += 5)
                {
                    var along = ((v[i + 3] >> 4) & 3) == 0;
                    var bay = new Bay(key.Item1 * 256 + v[i] / 10.0, key.Item2 * 256 + v[i + 1] / 10.0, v[i + 2] * Math.PI / 180,
                        along ? 6 : 5, along ? 2 : 2.5);
                    list.Add(bay);
                    // bit 6: marked on the street; group 10 is a drive; the BGT knows areas, not lines
                    if (name == "bgt" || (v[i + 3] & 64) == 0 || (v[i + 3] & 15) == 10) continue;
                    if (!_markedBays.TryGetValue(key, out var marked)) _markedBays[key] = marked = [];
                    marked.Add(bay);
                }
            }
        }
    }

    private List<Bay> RealBaysIn(Lot lot)
    {
        var found = new List<Bay>();
        for (var i = (int)Math.Floor(lot.MinX / 256); i <= (int)Math.Floor(lot.MaxX / 256); i++)
            for (var j = (int)Math.Floor(lot.MinY / 256); j <= (int)Math.Floor(lot.MaxY / 256); j++)
                if (_realBays.TryGetValue((i, j), out var list))
                    found.AddRange(list.Where(b => DetailMap.Inside(b.X, b.Y, lot.Place.Outline!)));
        return found;
    }

    private void Parking(DetailMap map, Lot lot)
    {
        var bays = RealBaysIn(lot);
        // a car park the data knows nothing of gets rows laid out on its outline
        if (bays.Count < 2) bays = LotBays(map, lot.Place);
        if (bays.Count < 2) return;
        Count("lots");
        Counts["bays"] = Counts.GetValueOrDefault("bays") + bays.Count;
        var outline = lot.Place.Outline!;
        var n = outline.Length;
        double mx = outline.Aggregate(0.0, (a, p) => a + p.X) / n, my = outline.Aggregate(0.0, (a, p) => a + p.Y) / n;
        if (map.EdgeDistance(mx, my) > 0)
        {
            var closed = outline[0] == outline[n - 1];
            var ring = outline.Take(closed ? n - 1 : n).Select(p => (p.X, p.Y)).ToList();
            var indices = Earcut.Triangulate(ring);
            for (var i = 0; i + 2 < indices.Count; i += 3)
            {
                var (a, b, c) = (ring[indices[i]], ring[indices[i + 1]], ring[indices[i + 2]]);
                if (!((b.Y - a.Y) * (c.X - a.X) - (b.X - a.X) * (c.Y - a.Y) > 0)) (b, c) = (c, b);
                Triangle(Near, Following, new(a.X, 0.04, a.Y), new(b.X, 0.04, b.Y), new(c.X, 0.04, c.Y), FromHex(0x4a4c4f));
            }
        }
        bays.RemoveAll(bay => Gde.World.HomeFootprint.InPlinth(bay.X, bay.Y));
        foreach (var bay in bays) Lines(bay);
    }

    private void Lines(Bay bay)
    {
        double c = Math.Cos(bay.Angle), s = Math.Sin(bay.Angle), hx = c * bay.Length / 2, hy = s * bay.Length / 2, wx = -s * 0.06, wy = c * 0.06;
        foreach (var side in (ReadOnlySpan<int>)[-1, 1])
        {
            double x = bay.X - s * side * (bay.Width / 2), y = bay.Y + c * side * (bay.Width / 2);
            Quad(Small, Following, new(x - hx - wx, 0.07, y - hy - wy), new(x - hx + wx, 0.07, y - hy + wy),
                new(x + hx + wx, 0.07, y + hy + wy), new(x + hx - wx, 0.07, y + hy - wy), FromHex(0xe8e6de));
        }
    }

    // the pavement of a bay in the street, else its lines lie on the grass of the verge
    private void Slab(Bay bay)
    {
        double c = Math.Cos(bay.Angle), s = Math.Sin(bay.Angle), hx = c * (bay.Length / 2 + 0.06), hy = s * (bay.Length / 2 + 0.06);
        double wx = -s * (bay.Width / 2 + 0.08), wy = c * (bay.Width / 2 + 0.08);
        Quad(Near, Following, new(bay.X - hx - wx, 0.05, bay.Y - hy - wy), new(bay.X - hx + wx, 0.05, bay.Y - hy + wy),
            new(bay.X + hx + wx, 0.05, bay.Y + hy + wy), new(bay.X + hx - wx, 0.05, bay.Y + hy - wy), FromHex(0x5b5450));
    }

    // the bays along the streets of a block, outside the car parks; moved out of the carriageway as the game moves its cars
    private void StreetBays(DetailMap map, List<Lot> lots, Func<double, double, bool> inside, double cx, double cy, double half)
    {
        var parks = lots.Where(l => l.MaxX >= cx - half && l.MinX <= cx + half && l.MaxY >= cy - half && l.MinY <= cy + half).ToList();
        for (var i = (int)Math.Floor((cx - half) / 256); i <= (int)Math.Floor((cx + half) / 256); i++)
            for (var j = (int)Math.Floor((cy - half) / 256); j <= (int)Math.Floor((cy + half) / 256); j++)
            {
                if (!_markedBays.TryGetValue((i, j), out var list)) continue;
                foreach (var place in list)
                {
                    if (!inside(place.X, place.Y)
                        || parks.Any(l => place.X >= l.MinX && place.X <= l.MaxX && place.Y >= l.MinY && place.Y <= l.MaxY && DetailMap.Inside(place.X, place.Y, l.Place.Outline!))
                        || Verge(map, place) is not { } bay) continue;
                    Count("streetbays");
                    Slab(bay);
                    Lines(bay);
                }
            }
    }

    private static Bay? Verge(DetailMap map, Bay bay)
    {
        var (nearest, qx, qy) = (double.PositiveInfinity, 0.0, 0.0);
        foreach (var r in map.RoadsNear(bay.X, bay.Y, 10))
        {
            if (r.Kind is "foot" or "cycle" || r.Z is not null) continue;
            for (var i = 0; i + 1 < r.Points.Length; i++)
            {
                double ex = r.Points[i + 1].X - r.Points[i].X, ey = r.Points[i + 1].Y - r.Points[i].Y, l2 = ex * ex + ey * ey;
                var t = l2 > 0 ? Math.Clamp(((bay.X - r.Points[i].X) * ex + (bay.Y - r.Points[i].Y) * ey) / l2, 0, 1) : 0;
                double x = r.Points[i].X + ex * t, y = r.Points[i].Y + ey * t, d = JsMath.Hypot(bay.X - x, bay.Y - y);
                if (d < nearest) (nearest, qx, qy) = (d, x, y);
            }
        }
        // as ParkingBays: clear of the middle by 2.4 m, moved at most 1.2 m
        if (nearest >= 2.4) return bay;
        if (nearest < 1.2 || nearest < 1e-6) return null;
        return bay with { X = qx + (bay.X - qx) / nearest * 2.4, Y = qy + (bay.Y - qy) / nearest * 2.4 };
    }
}

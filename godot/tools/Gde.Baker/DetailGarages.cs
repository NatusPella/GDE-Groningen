using Gde.World;

namespace Gde.Baker;

/// <summary>
/// The garages and fuel stations (garages.js): at every real one a free bay right behind the pavement of a street, with an open
/// shed and its name over the door.
/// </summary>
internal sealed partial class DetailParts
{
    private const double ShedWidth = 5.2, ShedDepth = 10.5, ShedHeight = 4.2;

    private sealed record Garage(Facility Place, bool Pump);

    // the forecourts made up for stations without a canopy (ForecourtPlan.cs): no shed on them
    private IReadOnlyList<ForecourtSite> _forecourtSites = [];
    // and none across a way in
    private IReadOnlyList<Driveway> _forecourtDrives = [];

    private static List<Garage> Garages(Facilities facilities)
    {
        var result = new List<Garage>();
        foreach (var (kind, pump) in (ReadOnlySpan<(string, bool)>)[("fuel", true), ("car_repair", false), ("car", false), ("tyres", false)])
        {
            result.AddRange(facilities.Of(kind).Where(f => f.City).Select(f => new Garage(f, pump)));
            // out in the country only round town (facilities.js DOOR_BOX)
            result.AddRange(facilities.Of(kind).Where(f => !f.City && f.X > -12208 && f.X < 12758 && f.Y > -13520 && f.Y < 10810).Select(f => new Garage(f, pump)));
        }
        return result;
    }

    private static bool Solid(DetailMap map, double x, double y) => map.OnBuilding(x, y, 1) || map.InWater(x, y);

    private static bool OnOtherRoad(DetailMap map, double x, double y, DetailMap.Shape own)
    {
        foreach (var r in map.RoadsNear(x, y, 8))
        {
            if (ReferenceEquals(r, own) || r.Kind == "foot") continue;
            var half = (r.Width != 0 ? r.Width : 5) / 2 + (r.Kind == "cycle" ? 0.3 : 0.6);
            for (var i = 0; i + 1 < r.Points.Length; i++)
                if (DetailMap.SegmentDistance2(x, y, r.Points[i], r.Points[i + 1]) < half * half) return true;
        }
        return false;
    }

    private (double X, double Y, double Angle)? GarageSite(DetailMap map, Facility place, bool pump)
    {
        (double X, double Y, double Angle)? best = null;
        var bestScore = 0.0;
        foreach (var road in map.RoadsNear(place.X, place.Y, 70))
        {
            if (road.Kind is not ("normal" or "minor" or "major") || road.Raised || road.Z is not null || road.BusOnly || road.Type == "track") continue;
            var p = road.Points;
            var half = (road.Width != 0 ? road.Width : 6) / 2 + (road.Kind == "minor" ? 0.6 : 2.0);
            for (var i = 0; i + 1 < p.Length; i++)
            {
                Point a = p[i], b = p[i + 1];
                var length = JsMath.Hypot(b.X - a.X, b.Y - a.Y);
                if (length < ShedWidth + 2) continue;
                double tx = (b.X - a.X) / length, ty = (b.Y - a.Y) / length;
                for (var t = ShedWidth / 2 + 1; t < length - ShedWidth / 2 - 1; t += 3)
                {
                    double rx = a.X + tx * t, ry = a.Y + ty * t, score = JsMath.Hypot(rx - place.X, ry - place.Y);
                    if (score > 70 || (best is not null && score >= bestScore)) continue;
                    foreach (var side in (ReadOnlySpan<int>)[1, -1])
                    {
                        double nx = -ty * side, ny = tx * side;
                        double cx = rx + nx * (half + ShedDepth / 2), cy = ry + ny * (half + ShedDepth / 2);
                        // the forecourt, where the station's outline is mapped, wins
                        var own = score - (place.Outline is { } poly && DetailMap.Inside(cx, cy, poly) ? 40 : 0);
                        if (best is not null && own >= bestScore) continue;
                        // the shop of a fuel station stands beside its forecourt, not under the canopy
                        if (pump && JsMath.Hypot(cx - place.X, cy - place.Y) < 17) continue;
                        if (_forecourtSites.Any(f => JsMath.Hypot(cx - f.X, cy - f.Y) < f.PavedRadius + ShedDepth / 2)) continue;
                        if (_forecourtDrives.Any(d => Math.Sqrt(DetailMap.SegmentDistance2(cx, cy, new(d.X0, d.Y0), new(d.X1, d.Y1))) < d.Half + ShedDepth / 2)) continue;
                        var free = true;
                        for (var u = -0.5; u <= 0.5 && free; u += 0.25)
                            for (var v = -0.5; v <= 0.5 && free; v += 0.25)
                            {
                                double x = cx + nx * u * (ShedDepth + 0.6) + tx * v * (ShedWidth + 0.8), y = cy + ny * u * (ShedDepth + 0.6) + ty * v * (ShedWidth + 0.8);
                                if (Solid(map, x, y) || OnOtherRoad(map, x, y, road)) free = false;
                            }
                        if (!free) continue;
                        best = (cx, cy, Math.Atan2(-ny, -nx));
                        bestScore = own;
                    }
                }
            }
        }
        return best;
    }

    private void Shed(DetailMap map, Garage garage)
    {
        if (GarageSite(map, garage.Place, garage.Pump) is not { } spot) return;
        const int brick = 0x924639, white = 0xeae6dc, roof = 0x333e43, floor = 0x717271, trim = 0xc58c13, lamp = 0xfef2d3;
        var wall = garage.Pump ? white : brick;
        _anchor = (spot.X, spot.Y);
        var group = Matrix.Place(spot.X, 0, spot.Y, -spot.Angle);
        var unit = Box(1, 1, 1);
        void Block(int colour, double x, double y, double z, double sx, double sy, double sz) =>
            Capture(unit, group * Matrix.Place(x, y, z, 0, sx, sy, sz), FromHex(colour), Near);
        const double hw = ShedWidth / 2, hd = ShedDepth / 2;
        // the door stands open: the car drives in
        Block(floor, 0, 0.02, 0, ShedDepth, 0.04, ShedWidth);
        foreach (var s in (ReadOnlySpan<int>)[1, -1]) Block(wall, 0, ShedHeight / 2, s * hw, ShedDepth, ShedHeight, 0.3);
        Block(wall, -hd, ShedHeight / 2, 0, 0.3, ShedHeight, ShedWidth + 0.3);
        Block(roof, -0.2, ShedHeight + 0.12, 0, ShedDepth + 0.6, 0.24, ShedWidth + 0.8);
        Block(wall, hd, ShedHeight - 0.25, 0, 0.3, 0.5, ShedWidth + 0.3);
        Block(trim, hd + 0.16, ShedHeight - 0.52, 0, 0.04, 0.06, ShedWidth + 0.3);
        // tool wall and a lamp inside
        Block(trim, -hd + 0.2, 1.6, 0, 0.06, 1.2, ShedWidth * 0.6);
        Block(lamp, 0, ShedHeight - 0.05, 0, 1.6, 0.04, 0.2);
        _anchor = null;
        double nx = Math.Cos(spot.Angle), ny = Math.Sin(spot.Angle), half = ShedDepth / 2 + 0.2;
        Sign(spot.X + nx * half, spot.Y + ny * half, 3.9, nx, ny, 0.42, 4.6, 0xf2e6b0, garage.Pump ? "TANKEN" : "WERKPLAATS");
        Count("garageSheds");
    }
}

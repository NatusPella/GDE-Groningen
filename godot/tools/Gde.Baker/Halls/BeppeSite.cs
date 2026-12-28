using System.IO.Compression;
using System.Text.Json;
using Gde.Baker.Interiors;
using Gde.World;

namespace Gde.Baker.Halls;

/// <summary>A spot of Beppe's place with the angle it faces in map coordinates.</summary>
internal readonly record struct Spot(double X, double Y, double A);

internal sealed record Site(Spot Bench, Spot Sign, Spot House, Spot GardenBench);

/// <summary>
/// Where Beppe's house stands (game/js/beppe_garden.js computeSite, beppe_rules.js chooseTributeSite): where the road to
/// Kollum crosses the border of the province, on a dry and free verge of the Groningen side.
/// </summary>
internal static class BeppeSite
{
    private sealed record Border(double X, double Y, double Ux, double Uy, double Hw);

    public static Site Find(string world)
    {
        using var index = JsonDocument.Parse(File.ReadAllBytes(Path.Combine(world, "index.json")));
        var global = index.RootElement.GetProperty("global");
        var regions = new Regions(global);
        var border = Crossing(Path.Combine(world, global.GetProperty("roadsFile").GetString()!), regions)
            ?? throw new InvalidOperationException("no road crosses into Friesland: Beppe's house has no place");
        var ground = new Ground(world, border.X, border.Y);
        return Choose(border, ground, regions) ?? throw new InvalidOperationException("no place beside the road for Beppe's house");
    }

    // the biggest road of the whole net that crosses the north western border
    private static Border? Crossing(string roadsFile, Regions regions)
    {
        using var stream = new GZipStream(File.OpenRead(roadsFile), CompressionMode.Decompress);
        using var net = JsonDocument.Parse(stream);
        static int Rank(int kind) => kind is >= 3 and <= 6 ? kind - 3 : 4;
        (double Gx, double Gy, double Fx, double Fy, int Rank, double W)? best = null;
        foreach (var e in net.RootElement.GetProperty("roads").EnumerateArray())
        {
            var values = e.EnumerateArray().Select(v => v.GetDouble()).ToArray();
            var rank = Rank((int)values[0]);
            var w = values[1] / 10;
            if (w == 0) w = 5;
            double x = 0, y = 0, ax = 0, ay = 0;
            for (var i = 3; i < values.Length; i += 2)
            {
                x += values[i];
                y += values[i + 1];
                double bx = x / 10, by = y / 10;
                if (i > 3 && !(ax > -15000 || bx > -15000 || ay > -1000 || by > -1000))
                {
                    string ra = regions.At(ax, ay), rb = regions.At(bx, by);
                    (double X, double Y)? g = ra == "groningen" ? (ax, ay) : rb == "groningen" ? (bx, by) : null;
                    (double X, double Y)? f = ra == "friesland" ? (ax, ay) : rb == "friesland" ? (bx, by) : null;
                    if (g is { } gp && f is { } fp
                        && (best is not { } b || rank < b.Rank || rank == b.Rank && (w > b.W || w == b.W && gp.X < b.Gx)))
                        best = (gp.X, gp.Y, fp.X, fp.Y, rank, w);
                }
                (ax, ay) = (bx, by);
            }
        }
        if (best is not { } found) return null;
        double dx = found.Fx - found.Gx, dy = found.Fy - found.Gy, l = Js.Hypot(dx, dy);
        if (l == 0) l = 1;
        return new((found.Gx + found.Fx) / 2, (found.Gy + found.Fy) / 2, dx / l, dy / l, Math.Max(3, found.W / 2));
    }

    // beppe_rules.js
    private const double BenchIn = 24, BenchSide = 5.2, SignIn = 18, SignSide = 6.2, HouseOut = -40, HouseSide = 15, GardenBenchIn = 5.6, GardenBenchSide = 5.2;
    private static readonly int[] Shifts = [0, 24, -24, 48, -48, 72, -72, 96, -96, 120, -120];
    private static readonly double[] Spreads = [1, 1.3, 1.6, 2.0];

    private static (Site Site, bool Wet) Layout(Border border, Ground ground, int side, double shift, double houseShift, double spread)
    {
        var l = Js.Hypot(border.Ux, border.Uy);
        double ox = border.Ux / l, oy = border.Uy / l, nx = -oy, ny = ox;
        double benchSide = Math.Max(BenchSide, border.Hw + 2.0), signSide = Math.Max(SignSide, border.Hw + 1.2), houseSide = Math.Max(HouseSide, border.Hw + 14);
        (double X, double Y) At(double along0, double along, double lat, int s) =>
            (border.X + ox * (along0 + along) + nx * lat * spread * s, border.Y + oy * (along0 + along) + ny * lat * spread * s);
        double Front(int s) => Fdlibm.Atan2(-ny * s, -nx * s);
        (double X, double Y) GardenBench(int s)
        {
            var h = At(houseShift, HouseOut, houseSide, s);
            var a = Front(s);
            double c = Fdlibm.Cos(a), sn = Fdlibm.Sin(a);
            return (h.X + GardenBenchIn * c - GardenBenchSide * sn, h.Y + GardenBenchIn * sn + GardenBenchSide * c);
        }
        bool Dry(int s) => new[] { At(shift, -BenchIn, benchSide, s), At(shift, -SignIn, signSide, s), At(houseShift, HouseOut, houseSide, s), GardenBench(s) }
            .All(p => !ground.Water(p.X, p.Y));
        var used = side != 0 ? side : Dry(1) ? 1 : Dry(-1) ? -1 : 1;
        double facing = Fdlibm.Atan2(oy, ox), front = Front(used);
        var bench = At(shift, -BenchIn, benchSide, used);
        var sign = At(shift, -SignIn, signSide, used);
        var house = At(houseShift, HouseOut, houseSide, used);
        var garden = GardenBench(used);
        return (new(new(bench.X, bench.Y, facing), new(sign.X, sign.Y, facing), new(house.X, house.Y, front), new(garden.X, garden.Y, front)), !Dry(used));
    }

    // the smallest move along the road first; a spot on the road is never taken
    private static Site? Choose(Border border, Ground ground, Regions regions)
    {
        var pairs = Shifts.SelectMany(house => Shifts.Select(shift => (Shift: shift, House: house)))
            .OrderBy(p => Math.Abs(p.Shift) + Math.Abs(p.House)).ToList();
        Site? fallback = null, fallbackWet = null;
        foreach (var pair in pairs)
            foreach (var spread in Spreads)
                foreach (var side in (int[])[0, 1, -1])
                {
                    var (site, wet) = Layout(border, ground, side, pair.Shift, pair.House, spread);
                    Spot[] spots = [site.Bench, site.Sign, site.House, site.GardenBench];
                    if (spots.Any(p => ground.Road(p.X, p.Y))) continue;
                    if (wet) fallbackWet ??= site;
                    else fallback ??= site;
                    // the drawn garden reaches some 12 m from the house towards the road and 8 m to the sides
                    double c = Fdlibm.Cos(site.House.A), s = Fdlibm.Sin(site.House.A);
                    var clear = new (double X, double Z)[] { (11.4, -8.2), (11.4, 8.2), (10.2, 6.4), (9.4, -2.6), (8.3, 0), (6.2, 3.0) }.All(q =>
                    {
                        double x = site.House.X + q.X * c - q.Z * s, y = site.House.Y + q.X * s + q.Z * c;
                        return !ground.Water(x, y) && !ground.Road(x, y);
                    });
                    if (!clear) continue;
                    if (!spots.All(p => ground.Free(p.X, p.Y))) continue;
                    if (!spots.All(p => regions.At(p.X, p.Y) == "groningen")) continue;
                    return site;
                }
        return fallback ?? fallbackWet;
    }
}

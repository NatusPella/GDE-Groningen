using System.Text.Json;
using Gde.World;

namespace Gde.Baker;

/// <summary>
/// The padel sites (padel.js placeSite) and the disc golf course (discgolf.js). The court and the course are in models/; where
/// a court fits, and which guard trees of the course stand, is decided on the map.
/// </summary>
internal sealed partial class DetailParts
{
    private sealed record PadelDef(double X, double Y, List<(double X, double Y, double Turn)> Courts);

    // echteplekken.js padelDefs after the sites of the map's own meta
    private static List<PadelDef> PadelDefs(DetailMap map, string game)
    {
        var sites = new List<PadelDef>();
        foreach (var s in map.Places("padel"))
            sites.Add(new PadelDef((double)s["x"]!, (double)s["y"]!, s.GetValueOrDefault("courts") is JsonElement { ValueKind: JsonValueKind.Array } c
                ? c.EnumerateArray().Select(q => (Number(q, "x"), Number(q, "y"), Number(q, "rot"))).ToList() : []));
        using var places = Json(DataSrc.Shared(game, "echteplekken.json"));
        var rows = places.RootElement.GetProperty("padel").EnumerateArray()
            .Select(p => (X: Number(p, "x"), Y: Number(p, "y"), Court: p.GetProperty("soort").GetString() == "baan",
                Turn: p.TryGetProperty("rot", out var r) ? r.GetDouble() : 0))
            .OrderBy(p => p.X).ThenBy(p => p.Y).ToList();
        var real = new List<PadelDef>();
        foreach (var b in rows.Where(p => p.Court))
        {
            var site = real.FirstOrDefault(q => JsMath.Hypot(q.X - b.X, q.Y - b.Y) < 90);
            if (site is null) real.Add(site = new PadelDef(b.X, b.Y, []));
            site.Courts.Add((b.X, b.Y, b.Turn));
        }
        foreach (var p in rows.Where(p => !p.Court))
            if (!real.Any(q => JsMath.Hypot(q.X - p.X, q.Y - p.Y) < 150 || q.Courts.Any(k => JsMath.Hypot(k.X - p.X, k.Y - p.Y) < 150)))
                real.Add(new PadelDef(p.X, p.Y, []));
        foreach (var d in real)
            if (!sites.Any(s => JsMath.Hypot(s.X - d.X, s.Y - d.Y) < 250)) sites.Add(d);
        return sites;
    }

    private readonly record struct Court(double X, double Y, double Turn)
    {
        public (double X, double Y) At(double u, double v)
        {
            double c = Math.Cos(Turn), s = Math.Sin(Turn);
            return (X + -s * u + c * v, Y + c * u + s * v);
        }
    }

    // a 12 x 22 m rectangle (court and margin) free of buildings, water and roads
    private static bool Fits(DetailMap map, Court f)
    {
        for (var u = -6.2; u <= 6.21; u += 2.07)
            for (var v = -11.2; v <= 11.21; v += 2.24)
            {
                var (x, y) = f.At(u, v);
                if (InFootprint(map, x, y, 1) || map.InWater(x, y)) return false;
                if (map.RoadsNear(x, y, 12).Any(road => NearLine(road, x, y, (road.Width != 0 ? road.Width : 5) / 2 + 0.6))) return false;
            }
        for (var u = -6; u <= 6; u++)
            for (var v = -11; v <= 11; v++)
            {
                var (x, y) = f.At(u, v);
                if (InFootprint(map, x, y, 1)) return false;
            }
        return true;
    }

    private static bool NearLine(DetailMap.Shape road, double x, double y, double reach)
    {
        for (var i = 0; i + 1 < road.Points.Length; i++)
            if (Math.Sqrt(DetailMap.SegmentDistance2(x, y, road.Points[i], road.Points[i + 1])) < reach) return true;
        return false;
    }

    private static bool HasDoor(DetailMap map, Court f)
    {
        foreach (var side in (ReadOnlySpan<int>)[1, -1])
        {
            var (x, y) = f.At(side * (5 + 1.1), -1.1);
            if (!InFootprint(map, x, y, 1) && !map.InWater(x, y) && CanWalkOut(map, x, y, 45)) return true;
        }
        return false;
    }

    // mapdata.js canWalkOut: a flood over a metre grid that has to get <reach> away
    private static bool CanWalkOut(DetailMap map, double x, double y, double reach)
    {
        const double cell = 1, clearance = 0.35;
        var n = (int)Math.Ceiling(2 * (reach + 2) / cell) + 1;
        var centre = n / 2;
        var seen = new bool[n * n];
        var stack = new Stack<int>();
        stack.Push(centre * n + centre);
        seen[centre * n + centre] = true;
        Span<(int, int)> next = stackalloc (int, int)[4];
        while (stack.Count > 0)
        {
            var k = stack.Pop();
            int i = k % n, j = (k - i) / n;
            if (JsMath.Hypot((i - centre) * cell, (j - centre) * cell) >= reach) return true;
            next[0] = (i + 1, j);
            next[1] = (i - 1, j);
            next[2] = (i, j + 1);
            next[3] = (i, j - 1);
            foreach (var (a, b) in next)
            {
                if (a < 0 || b < 0 || a >= n || b >= n || seen[b * n + a]) continue;
                seen[b * n + a] = true;
                double px = x + (a - centre) * cell, py = y + (b - centre) * cell;
                if (!map.InWater(px, py) && !map.BuildingShapesNear(px, py, clearance + 0.5).Any(s => DetailMap.Inside(px, py, s.Points))) stack.Push(b * n + a);
            }
        }
        return false;
    }

    private static Court? SearchCourt(DetailMap map, double x, double y, double turn0)
    {
        double[] turns = [turn0, turn0 + Math.PI / 2, 0.35, -0.8];
        for (var r = 0; r <= 160; r += 8)
        {
            var n = r != 0 ? (int)Math.Max(8, JsMath.Round(r / 5.0)) : 1;
            for (var k = 0; k < n; k++)
            {
                var a = (double)k / n * Math.PI * 2 + r * 0.013;
                double cx = x + Math.Cos(a) * r, cy = y + Math.Sin(a) * r;
                if (InFootprint(map, cx, cy, 1) || map.InWater(cx, cy)) continue;
                foreach (var turn in turns)
                {
                    var f = new Court(cx, cy, turn);
                    if (Fits(map, f) && HasDoor(map, f)) return f;
                }
            }
        }
        return null;
    }

    private void Padel(DetailMap map, PadelDef def)
    {
        var courts = new List<(Court Court, bool Door)>();
        foreach (var (x, y, turn) in def.Courts)
        {
            if (courts.Count >= 4) break;
            if (courts.Any(q => JsMath.Hypot(q.Court.X - x, q.Court.Y - y) < 11)) continue;
            var f = new Court(x, y, turn);
            if (Fits(map, f)) courts.Add((f, HasDoor(map, f)));
        }
        if (!courts.Any(c => c.Door) && SearchCourt(map, def.X, def.Y, def.Courts.Count > 0 ? def.Courts[0].Turn : 0) is { } found)
            courts.Insert(0, (found, true));
        if (!courts.Any(c => c.Door)) return;
        var piece = Pieces("padel")[0];
        foreach (var (court, _) in courts) Put(piece, court.X, court.Y, Math.PI / 2 - court.Turn);
        Count("padelSites");
    }

    private void DiscGolf(DetailMap map, Func<double, double, bool> inside)
    {
        var pieces = Pieces("discgolf");
        var holes = pieces[0];
        // the course lies in one block: that of its first guard tree
        if (pieces.Count < 2 || !inside(pieces[1].Number(1), pieces[1].Number(2))) return;
        Put(holes);
        foreach (var tree in pieces.Skip(1))
        {
            double x = tree.Number(1), y = tree.Number(2);
            if (!map.InWater(x, y) && !InFootprint(map, x, y, 1)) Put(tree);
        }
    }
}

using Gde.World;

namespace Gde.Baker;

/// <summary>
/// The things that stand at one place of the map: the roof of the shopping mall Paddepoel with its lamps and tubs
/// (paddepoel3d.js), the farm yards (boerderijwereld.js), the weigh bridge of the beet hall (bietenhal.js) and the carbide
/// field (carbidset.js). The shapes are in models/, the choice of the spots is made here.
/// </summary>
internal sealed partial class DetailParts
{
    private void Paddepoel(DetailMap map, Func<double, double, bool> inside)
    {
        if (!inside(-1386.55, -1153.97)) return;
        foreach (var piece in Pieces("paddepoel"))
        {
            if (piece.Name[0] != "base")
            {
                var (x, y) = (piece.Number(1), piece.Number(2));
                var room = piece.Name[0] switch { "column" => 0.6, "lamp" => 0.5, "tub" => 0.8, _ => 1.0 };
                if (InFootprint(map, x, y, 2) || !ClearOfRoads(map, x, y, room)) continue;
            }
            Put(piece);
        }
    }

    private static bool ClearOfRoads(DetailMap map, double x, double y, double r)
    {
        foreach (var road in map.RoadsNear(x, y, 12))
        {
            var reach = (road.Kind is "foot" or "cycle" ? 1.2 : (road.Width != 0 ? road.Width : 5) / 2) + r;
            for (var i = 0; i + 1 < road.Points.Length; i++)
                if (DetailMap.SegmentDistance2(x, y, road.Points[i], road.Points[i + 1]) < reach * reach) return false;
        }
        return true;
    }

    private void FarmYards(DetailMap map, Func<double, double, bool> inside)
    {
        foreach (var yard in Pieces("farmyards"))
        {
            var (x, y) = (yard.Number(1), yard.Number(2));
            if (!inside(x, y)) continue;
            var spot = YardSpot(map, x, y);
            Put(yard, spot.X, spot.Y);
            Count("farmYards");
        }
    }

    // boerderijwereld.js vindErfPlek: no building and no water in the neighbourhood
    private static (double X, double Y) YardSpot(DetailMap map, double x, double y)
    {
        foreach (var r in (ReadOnlySpan<int>)[0, 45, 90, 140])
            for (var k = 0; k < (r != 0 ? 8 : 1); k++)
            {
                var a = k / 8.0 * Math.PI * 2;
                double px = x + Math.Cos(a) * r, py = y + Math.Sin(a) * r;
                if (!map.InWater(px, py) && map.BuildingShapesNear(px, py, 28).Count == 0) return (px, py);
            }
        return (x, y);
    }

    // bietenhal.js weegPlan: the weigh bridge left of the tractor's way, the trailer right of it, at the first free turn
    private void BeetHall(DetailMap map, Func<double, double, bool> inside)
    {
        var pieces = Pieces("beethall");
        bool Free(Piece p)
        {
            double x = p.Number(2), y = p.Number(3);
            foreach (var (dx, dy) in (ReadOnlySpan<(double, double)>)[(0, 0), (4, 0), (-4, 0), (0, 4), (0, -4)])
                if (map.InWater(x + dx, y + dy) || InFootprint(map, x + dx, y + dy, 3)) return false;
            return true;
        }
        // the heap lies between the first places of the two
        var first = pieces.Where(p => p.Name[1] == "0").ToArray();
        if (!inside(first.Average(p => p.Number(2)), first.Average(p => p.Number(3)))) return;
        var bridge = pieces.FirstOrDefault(p => p.Name[0] == "weegbrug" && Free(p));
        var trailer = pieces.FirstOrDefault(p => p.Name[0] == "oplegger" && Free(p));
        if (bridge is null && trailer is null) return;
        if (bridge is not null) Put(bridge);
        if (trailer is not null) Put(trailer);
        Count("beetHall");
        if (bridge is null) return;
        const double a = Math.PI / 2;
        double cos = Math.Cos(a), sin = Math.Sin(a);
        double px = bridge.Number(2) + cos * 2.2 - sin * 2.2, py = bridge.Number(3) + sin * 2.2 + cos * 2.2;
        foreach (var side in (ReadOnlySpan<int>)[1, -1])
            Sign(px - sin * 0.02 * side, py + cos * 0.02 * side, 2.38, -sin * side, cos * side, 0.3, 1.8, 0x2f6a3a, "WEEGBRUG");
    }

    // carbidset.js buildCarbidSet: a piece that does not fit on dry ground outside the buildings stays away
    private void Carbid(DetailMap map, Func<double, double, bool> inside)
    {
        var pieces = Pieces("carbid");
        var field = pieces[0];
        double x = field.Number(1), y = field.Number(2), turn = field.Number(3);
        if (!inside(x, y)) return;
        double c = Math.Cos(turn), s = Math.Sin(turn);
        bool Free(double u, double v, double r)
        {
            double px = x + c * u - s * v, py = y + s * u + c * v;
            return !map.InWater(px, py) && !InFootprint(map, px, py, r + 1);
        }
        foreach (var piece in pieces)
        {
            if (piece.Name[0] == "house")
            {
                // the farmhouse (49 by 25 m) only with its whole footprint free; it faces the field turned half round
                const double u = 10, v = 37, phi = Math.PI;
                double cos = Math.Cos(phi), sin = Math.Sin(phi);
                var free = true;
                foreach (var a in (ReadOnlySpan<double>)[-22, -10, 0, 10, 22])
                    foreach (var b in (ReadOnlySpan<double>)[-10, 0, 10])
                        free &= Free(u + cos * a - sin * b, v + sin * a + cos * b, 2);
                if (!free) continue;
                Count("carbidFarmhouse");
            }
            else if (piece.Name[0] != "base" && !Free(piece.Number(0), piece.Number(1), piece.Number(2))) continue;
            Put(piece);
        }
        Count("carbidYard");
    }
}

using Gde.World;
using Fd = Gde.WorldBuilder.FdLibm;
using Jm = Gde.Baker.JsMath;

namespace Gde.Baker;

// streetclutter.js generateClutter and bridgerails.js: the clutter that belongs to the streets
internal sealed partial class StreetClutter
{
    private bool Solid(double x, double y) => _map.InsideBuilding(x, y) || _map.InWater(x, y);

    // Residential and service streets may be overlapped a little: their edges are where the bikes are parked.
    private bool RoadClear(double x, double y, double rad)
    {
        foreach (var r in _map.RoadsNear(x, y, rad + 2))
        {
            double? margin = r.Cat == "major" || (r.Cat == "normal" && r.Type != "residential") ? rad
                : r.Cat == "cycle" ? rad - 0.3 : r.Cat is "normal" or "minor" ? rad - 0.7 : null;
            if (margin is not { } m) continue;
            var half = (r.Width != 0 ? r.Width : 5) / 2 + m;
            if (half <= 0) continue;
            var p = r.Points;
            for (var i = 0; i < p.Length - 1; i++)
                if (StreetQueries.Dist2(x, y, p[i], p[i + 1]) < half * half) return false;
        }
        return true;
    }

    private bool SpotOk(double x, double y, double r)
    {
        if (Solid(x, y)) return false;
        foreach (var (dx, dy) in new[] { (r, 0.0), (-r, 0.0), (0.0, r), (0.0, -r) })
            if (Solid(x + dx, y + dy)) return false;
        if (!RoadClear(x, y, r)) return false;
        foreach (var t in _map.TreesNear(x, y, r + 1))
            if (Jm.Hypot(t.X - x, t.Y - y) < r + 0.6) return false;
        return true;
    }

    private double FindWall(double x, double y, double nx, double ny, double from, double to)
    {
        var prev = from;
        for (var d = from; d <= to; d += 0.35)
        {
            if (_map.InsideBuilding(x + nx * d, y + ny * d))
            {
                if (d == from) return -1;
                double lo = prev, hi = d;
                for (var k = 0; k < 4; k++)
                {
                    var m = (lo + hi) / 2;
                    if (_map.InsideBuilding(x + nx * m, y + ny * m)) hi = m;
                    else lo = m;
                }
                return lo;
            }
            prev = d;
        }
        return -1;
    }

    private static bool HasSidewalk(StreetRoad r) => r.Cat is "major" or "normal";
    private static double WidthOr(StreetRoad r, double otherwise) => r.Width != 0 ? r.Width : otherwise;
    private static double EdgeOff(StreetRoad r) => WidthOr(r, 5) / 2 + (HasSidewalk(r) ? 0.15 : 0);
    private static bool IsPedestrian(StreetRoad r) => r.Cat == "foot" && r.Type is "pedestrian" or "living_street";
    private static bool IsResidential(StreetRoad r) =>
        (r.Cat == "normal" && r.Type == "residential") || (r.Cat == "minor" && r.Type != "track" && r.Type != "service");

    // Bikes against a facade: perpendicular (front wheel to the wall) when there is room, otherwise leaning along it.
    private bool FacadeBikes(double x, double y, double nx, double ny, double segA, double wallD, int n)
    {
        double tx = Fd.Cos(segA), ty = Fd.Sin(segA), wx = x + nx * wallD, wy = y + ny * wallD;
        var perp = wallD - _roadHalf > 1.7 && _rng.Next() < 0.7;
        double spacing = perp ? 0.52 : 1.15, depth = perp ? 0.95 : 0.42;
        double cx = wx - nx * depth, cy = wy - ny * depth, half = n * spacing / 2;
        if (!Clear(cx, cy, half + 0.3)) return false;
        var placed = 0;
        for (var i = 0; i < n; i++)
        {
            var s = -half + spacing * (i + 0.5);
            var stagger = !perp && i % 2 != 0 ? 0.2 : 0;
            double bx = cx + tx * s - nx * stagger, by = cy + ty * s - ny * stagger;
            var (ox, oy) = perp ? (bx - nx * 0.85, by - ny * 0.85) : (bx - nx * 0.3, by - ny * 0.3);
            if (!SpotOk(bx, by, 0.2) || !SpotOk(ox, oy, 0.15)) continue;
            var roll = _rng.Next();
            if (roll < 0.06) FallenBike(bx - nx * 0.4, by - ny * 0.4, segA + _rng.Range(-0.4, 0.4));
            else if (perp)
            {
                var a = Fd.Atan2(ny, nx) + (roll < 0.25 ? Math.PI : 0) + _rng.Range(-0.18, 0.18);
                Bike(bx, by, a, _rng.Range(-0.1, 0.1));
            }
            else
            {
                var a = segA + (_rng.Next() < 0.5 ? 0 : Math.PI) + _rng.Range(-0.06, 0.06);
                Bike(bx, by, a, LeanTilt(a, nx, ny, 0.22 + _rng.Range(0, 0.06)));
            }
            placed++;
        }
        if (placed != 0) Take(cx, cy, half + 0.2);
        return placed > 0;
    }

    private void FacadeObject(StreetRoad r, double x, double y, double segA, double maxGap, Action<double, double, double> fn)
    {
        var side = _rng.Next() < 0.5 ? 1 : -1;
        double nx = -Fd.Sin(segA) * side, ny = Fd.Cos(segA) * side;
        var wallD = FindWall(x, y, nx, ny, Math.Max(0.5, WidthOr(r, 5) / 2 - 1), EdgeOff(r) + maxGap);
        if (wallD < 0) return;
        _roadHalf = WidthOr(r, 5) / 2;
        fn(nx, ny, wallD);
    }

    private bool Row(Func<Look> look, double cx, double cy, double tx, double ty, int n, double spacing, double angle, double r)
    {
        var half = (n - 1) * spacing / 2;
        var points = new (double X, double Y)[n];
        for (var i = 0; i < n; i++)
        {
            double x = cx + tx * (-half + i * spacing), y = cy + ty * (-half + i * spacing);
            if (!SpotOk(x, y, r) || !Clear(x, y, r)) return false;
            points[i] = (x, y);
        }
        foreach (var (x, y) in points)
        {
            Take(x, y, r);
            Put(look(), x, y, angle);
        }
        return true;
    }

    private void Clutter()
    {
        bool inner = _centre < 500, mid = _centre < 1100, far = _centre > 1800;
        if (_roads.Count == 0) return;
        Railings(inner, mid);
        FacadeClutter(inner, mid, far);
        if (mid) FallenBikes(inner);
        if (mid) Racks(inner);
        if (!inner || _rng.Next() < 0.3) Kliko(mid);
        if (!far || _rng.Next() < 0.3) WasteColumns(inner);
        if (mid) MouthBollards(inner);
        if (mid) PlanterRows(inner);
        OneOffs(inner, mid, far);
        BusSigns();
        SmallLitter(inner, mid, far);
        Doors();
    }

    private void FacadeClutter(bool inner, bool mid, bool far)
    {
        var chance = inner ? 0.6 : mid ? 0.32 : far ? 0.06 : 0.14;
        Samples(r => r.Cat != "cycle" && r.Cat != "major" && !r.Bridge && (r.Cat != "foot" || IsPedestrian(r)), 9, (r, x, y, segA) =>
        {
            if (_rng.Next() > chance) return;
            FacadeObject(r, x, y, segA, 5, (nx, ny, wallD) =>
            {
                if (inner && _rng.Next() < 0.08)
                {
                    double bx = x + nx * (wallD - 0.5), by = y + ny * (wallD - 0.5);
                    if (!SpotOk(bx, by, 0.35) || !Clear(bx, by, 0.9)) return;
                    Take(bx, by, 0.9);
                    var look = _rng.Pick(Scooters);
                    Put(look, bx, by, Fd.Atan2(ny, nx) + Math.PI / 2 + _rng.Range(-0.2, 0.2), tilt: 0.12);
                    return;
                }
                var n = 2 + _rng.Index(inner ? 7 : 4);
                FacadeBikes(x, y, nx, ny, segA, wallD, n);
            });
        });
    }

    private void FallenBikes(bool inner) => Samples(r => HasSidewalk(r) || IsPedestrian(r), 40, (r, x, y, segA) =>
    {
        if (_rng.Next() > (inner ? 0.25 : 0.1)) return;
        var side = _rng.Next() < 0.5 ? 1 : -1;
        var off = HasSidewalk(r) ? WidthOr(r, 6) / 2 + 1.2 : WidthOr(r, 4) * 0.35;
        double bx = x - Fd.Sin(segA) * side * off, by = y + Fd.Cos(segA) * side * off;
        if (!SpotOk(bx, by, 0.4) || !Clear(bx, by, 0.9)) return;
        Take(bx, by, 0.9);
        FallenBike(bx, by, segA + _rng.Range(-0.8, 0.8));
    });

    // bike hoops in pedestrian streets, full of bikes; at most two racks per street in a cell
    private void Racks(bool inner)
    {
        var racks = new Dictionary<StreetRoad, int>(ReferenceEqualityComparer.Instance);
        Samples(IsPedestrian, 22, (r, x, y, segA) =>
        {
            if (_rng.Next() > (inner ? 0.4 : 0.25)) return;
            var have = racks.GetValueOrDefault(r);
            if (have >= 2) return;
            racks[r] = have + 1;
            var side = _rng.Next() < 0.5 ? 1 : -1;
            double nx = -Fd.Sin(segA) * side, ny = Fd.Cos(segA) * side;
            var off = Math.Max(1.2, WidthOr(r, 4) * 0.38);
            double cx = x + nx * off, cy = y + ny * off, tx = Fd.Cos(segA), ty = Fd.Sin(segA);
            var n = 3 + _rng.Index(4);
            var a = Fd.Atan2(ny, nx);
            // #1329: keep off the pavement of a street beside it
            for (var i = 0; i < n; i++)
            {
                var s = -(n - 1) * 0.5 + i;
                double bx = cx + tx * s, by = cy + ty * s;
                if (_map.OnRoad(bx + nx * 0.85, by + ny * 0.85, 2.0, "major", "normal", "minor")
                    || _map.OnRoad(bx + nx * -0.85, by + ny * -0.85, 2.0, "major", "normal", "minor")) return;
            }
            if (!Row(() => new("BikeHoop"), cx, cy, tx, ty, n, 1.0, a, 0.45)) return;
            for (var i = 0; i < n; i++)
            {
                var s = -(n - 1) * 0.5 + i;
                foreach (var zs in (double[])[-0.28, 0.28])
                {
                    if (_rng.Next() < 0.22) continue;
                    double bx = cx + tx * (s + zs), by = cy + ty * (s + zs);
                    Bike(bx, by, a + (_rng.Next() < 0.5 ? 0 : Math.PI) + _rng.Range(-0.1, 0.1));
                }
            }
            if (_rng.Next() < 0.5)
            {
                double px = cx + tx * ((n + 1) * 0.5), py = cy + ty * ((n + 1) * 0.5);
                if (SpotOk(px, py, 0.15) && Clear(px, py, 0.2))
                {
                    Take(px, py, 0.2);
                    Put(new("ParkingSign"), px, py, Fd.Atan2(-ty, -tx));
                }
            }
        });
    }

    private void Kliko(bool mid) => Samples(r => IsResidential(r) && !r.Bridge, 13, (r, x, y, segA) =>
    {
        if (_rng.Next() > (mid ? 0.28 : 0.4)) return;
        FacadeObject(r, x, y, segA, 6, (nx, ny, wallD) =>
        {
            var kerb = _rng.Next() < 0.3;
            var d = kerb ? EdgeOff(r) + 0.5 : wallD - 0.45;
            if (kerb && d > wallD - 0.5) return;
            double cx = x + nx * d, cy = y + ny * d;
            var n = 1 + _rng.Index(3);
            var angle = Fd.Atan2(-ny, -nx) + _rng.Range(-0.15, 0.15);
            Row(() => _rng.Pick(Klikos), cx, cy, Fd.Cos(segA), Fd.Sin(segA), n, 0.72, angle, 0.38);
        });
    });

    private void WasteColumns(bool inner)
    {
        var sites = inner ? 2 : 1;
        Samples(r => (HasSidewalk(r) || IsResidential(r) || IsPedestrian(r)) && !r.Bridge, 30, (r, x, y, segA) =>
        {
            if (sites <= 0 || _rng.Next() > 0.3) return;
            var side = _rng.Next() < 0.5 ? 1 : -1;
            double nx = -Fd.Sin(segA) * side, ny = Fd.Cos(segA) * side;
            var off = HasSidewalk(r) ? WidthOr(r, 6) / 2 + 1.0 : WidthOr(r, 4) / 2 + 1.0;
            double cx = x + nx * off, cy = y + ny * off;
            var n = 2 + _rng.Index(3);
            var first = _rng.Index(4);
            var k = 0;
            if (!Row(() => Containers[(first + k++) % 4], cx, cy, Fd.Cos(segA), Fd.Sin(segA), n, 1.6, Fd.Atan2(-ny, -nx), 0.8)) return;
            sites--;
            double tx = Fd.Cos(segA), ty = Fd.Sin(segA), end = n * 1.6 / 2 + 0.4;
            foreach (var sign in (int[])[1, -1])
            {
                if (_rng.Next() > 0.6) continue;
                double bx = cx + tx * end * sign, by = cy + ty * end * sign;
                if (Solid(bx, by) || !Clear(bx, by, 0.35)) continue;
                Take(bx, by, 0.35);
                var look = _rng.Next() < 0.6 ? new Look("BinBag") : _rng.Pick(Cans);
                Litter(look, bx, by, _rng.Next() * 6.28, 0.15);
                if (_rng.Next() < 0.5)
                {
                    var butts = _rng.Pick(Butts);
                    Litter(butts, bx + nx * 0.4, by + ny * 0.4, _rng.Next() * 6.28, 0.15);
                }
            }
        });
    }

    // posts across the mouth of a pedestrian street, off the asphalt of the road it leaves (#463)
    private void MouthBollards(bool inner)
    {
        foreach (var r in _roads)
        {
            if (!IsPedestrian(r) || r.Points.Length < 2) continue;
            var p = r.Points;
            foreach (var (a, b) in new[] { (p[0], p[1]), (p[^1], p[^2]) })
            {
                if (!InCell(a.X, a.Y)) continue;
                var len = Jm.Hypot(b.X - a.X, b.Y - a.Y);
                if (len < 5) continue;
                double tx = (b.X - a.X) / len, ty = (b.Y - a.Y) / len;
                if (!_map.OnRoad(a.X, a.Y, 3, "major", "normal", "minor")) continue;
                var n = (int)Math.Max(2, Math.Min(6, Jm.Round(WidthOr(r, 4) / 1.4)));
                var half = (n - 1) * 1.4 / 2;
                bool FreeRow(double at)
                {
                    for (var i = 0; i < n; i++)
                    {
                        var s = -half + i * 1.4;
                        double x = a.X + tx * at - ty * s, y = a.Y + ty * at + tx * s;
                        if (_map.OnRoad(x, y, 0.15, "major", "normal", "minor") || Solid(x, y)) return false;
                    }
                    return true;
                }
                var d = 2.5;
                while (d < 9 && !FreeRow(d)) d += 0.5;
                if (d >= 9) continue;
                Row(() => Bollards[inner ? 0 : 1], a.X + tx * d, a.Y + ty * d, -ty, tx, n, 1.4, Fd.Atan2(ty, tx), 0.12);
            }
        }
    }

    private void PlanterRows(bool inner) => Samples(IsPedestrian, 17, (r, x, y, segA) =>
    {
        if (_rng.Next() > (inner ? 0.35 : 0.2)) return;
        var side = _rng.Next() < 0.5 ? 1 : -1;
        double nx = -Fd.Sin(segA) * side, ny = Fd.Cos(segA) * side;
        var off = Math.Max(1.0, WidthOr(r, 4) * 0.3);
        double bx = x + nx * off, by = y + ny * off;
        var tree = _rng.Next() < 0.35;
        var rad = tree ? 0.7 : 1.0;
        if (!SpotOk(bx, by, rad) || !Clear(bx, by, rad + 0.2)) return;
        Take(bx, by, rad + 0.2);
        if (tree) Put(new("PlanterTree"), bx, by, segA);
        else Put(_rng.Pick(Planters), bx, by, segA + Math.PI / 2, segA);
    });

    private (double X, double Y, double SegA, double Nx, double Ny)? Spot(Func<StreetRoad, bool> filter, Func<StreetRoad, double> offset, double r, int tries = 12)
    {
        var candidates = _roads.Where(filter).ToList();
        for (var k = 0; k < tries && candidates.Count > 0; k++)
        {
            var road = _rng.Pick(candidates);
            var i = (int)Math.Floor(_rng.Next() * (road.Points.Length - 1));
            if (i < 0 || i + 1 >= road.Points.Length) continue;
            Point a = road.Points[i], b = road.Points[i + 1];
            var t = _rng.Next();
            double x = a.X + (b.X - a.X) * t, y = a.Y + (b.Y - a.Y) * t;
            if (!InCell(x, y)) continue;
            var segA = Fd.Atan2(b.Y - a.Y, b.X - a.X);
            var side = _rng.Next() < 0.5 ? 1 : -1;
            double nx = -Fd.Sin(segA) * side, ny = Fd.Cos(segA) * side, off = offset(road), px = x + nx * off, py = y + ny * off;
            if (!SpotOk(px, py, r) || !Clear(px, py, r)) continue;
            Take(px, py, r);
            return (px, py, segA, nx, ny);
        }
        return null;
    }

    private void OneOffs(bool inner, bool mid, bool far)
    {
        if (mid && _rng.Next() < (inner ? 0.6 : 0.35))
        {
            if (Spot(r => HasSidewalk(r) || IsPedestrian(r), r => HasSidewalk(r) ? WidthOr(r, 6) / 2 + 1.1 : WidthOr(r, 4) * 0.35, 0.75) is { } s)
                Put(new("AdColumn"), s.X, s.Y, _rng.Next() * Math.PI * 2);
        }
        if (_rng.Next() < (far ? 0.12 : 0.3))
        {
            if (Spot(r => HasSidewalk(r) && !r.Bridge, r => WidthOr(r, 6) / 2 + 1.0, 1.75, 16) is { } s)
            {
                var ends = new[] { -1.8, 1.8 }.Select(d => (X: s.X + Fd.Cos(s.SegA) * d, Y: s.Y + Fd.Sin(s.SegA) * d));
                if (ends.All(e => !Solid(e.X, e.Y) && !_map.OnRoad(e.X, e.Y, 0.4, "major", "normal")))
                    Put(new("Shelter"), s.X, s.Y, Fd.Atan2(-s.Ny, -s.Nx), s.SegA);
            }
        }
        for (var k = 0; k < (inner ? 2 : 1); k++)
        {
            if (_rng.Next() > 0.55) continue;
            Samples(r => r.Cat != "cycle" && r.Cat != "foot" && !r.Bridge, 60, (r, x, y, segA) =>
                FacadeObject(r, x, y, segA, 5, (nx, ny, wallD) =>
                {
                    double bx = x + nx * (wallD - 0.25), by = y + ny * (wallD - 0.25);
                    if (!SpotOk(bx, by, 0.3) || !Clear(bx, by, 0.6)) return;
                    Take(bx, by, 0.6);
                    Put(_rng.Pick(ElecBoxes), bx, by, Fd.Atan2(-ny, -nx), segA);
                }));
        }
        _rng.Next(); // the road signs that stood here; the draw keeps the rest of the tile in place
        if (mid && !inner && _rng.Next() < 0.45)
        {
            foreach (var r in _roads)
            {
                if (!IsResidential(r) || r.Bridge || r.Points.Length < 2) continue;
                Point a = r.Points[0], b = r.Points[1];
                if (!InCell(a.X, a.Y)) continue;
                var len = Jm.Hypot(b.X - a.X, b.Y - a.Y);
                if (len < 8) continue;
                double tx = (b.X - a.X) / len, ty = (b.Y - a.Y) / len, off = WidthOr(r, 5) / 2 + 0.5;
                double x = a.X + tx * 4 + ty * off, y = a.Y + ty * 4 - tx * off;
                if (!SpotOk(x, y, 0.2) || !Clear(x, y, 0.3)) continue;
                Take(x, y, 0.3);
                Put(new("FietsstraatSign"), x, y, Fd.Atan2(-ty, -tx));
                break;
            }
        }
        if (inner && _rng.Next() < 0.15)
        {
            if (Spot(IsPedestrian, r => WidthOr(r, 5) * 0.3, 1.7) is { } s)
                Put(new("Kiosk"), s.X, s.Y, Fd.Atan2(-s.Ny, -s.Nx), s.SegA);
        }
    }

    private void BusSigns()
    {
        foreach (var r in _roads)
        {
            if (!r.Bus || r.Points.Length < 2 || r.Bridge) continue;
            Point a = r.Points[0], b = r.Points[1];
            if (!InCell(a.X, a.Y)) continue;
            var len = Jm.Hypot(b.X - a.X, b.Y - a.Y);
            if (len < 6) continue;
            double tx = (b.X - a.X) / len, ty = (b.Y - a.Y) / len, off = WidthOr(r, 6) / 2 + 0.8;
            double x = a.X + tx * 3 - ty * off, y = a.Y + ty * 3 + tx * off;
            if (Solid(x, y) || !Clear(x, y, 0.25)) continue;
            Take(x, y, 0.25);
            Put(new("BusSign"), x, y, Fd.Atan2(-ty, -tx));
        }
    }

    // fag ends, cans, cups, flyers, odd bike parts and stickers
    private void SmallLitter(bool inner, bool mid, bool far)
    {
        var chance = inner ? 1 : mid ? 0.6 : far ? 0.15 : 0.3;
        Samples(r => HasSidewalk(r) || IsPedestrian(r) || IsResidential(r), 7, (r, x, y, segA) =>
        {
            if (_rng.Next() > chance * 0.55) return;
            var side = _rng.Next() < 0.5 ? 1 : -1;
            double nx = -Fd.Sin(segA) * side, ny = Fd.Cos(segA) * side;
            var pedestrian = IsPedestrian(r);
            var gutter = !pedestrian && _rng.Next() < 0.45;
            var off = pedestrian ? _rng.Range(0.3, WidthOr(r, 4) * 0.45) : gutter ? WidthOr(r, 6) / 2 - 0.25 : EdgeOff(r) + _rng.Range(0.4, 1.6);
            var lx = x + nx * off + Fd.Cos(segA) * _rng.Range(-2, 2);
            var ly = y + ny * off + Fd.Sin(segA) * _rng.Range(-2, 2);
            if (Solid(lx, ly)) return;
            var roll = _rng.Next();
            var a = _rng.Next() * Math.PI * 2;
            var up = HasSidewalk(r) && !gutter ? 0.15 : 0;
            var flat = gutter ? 0 : up;
            if (roll < 0.42) Litter(_rng.Pick(Butts), lx, ly, a, flat);
            else if (roll < 0.62) Litter(_rng.Pick(Cans), lx, ly, a, flat);
            else if (roll < 0.74) Litter(new("Cup"), lx, ly, a, flat);
            else if (roll < 0.9) Litter(_rng.Pick(Flyers), lx, ly, a, gutter ? 0.001 : up + 0.001);
            else if (roll < 0.95 && !gutter) Litter(_rng.Pick(Wheels), lx, ly, a, up);
            else if (!gutter) Litter(new("Saddle"), lx, ly, a, up);
        });
        Samples(r => HasSidewalk(r) || IsPedestrian(r), 11, (r, x, y, segA) =>
        {
            if (_rng.Next() > chance * 0.45) return;
            FacadeObject(r, x, y, segA, 5, (nx, ny, wallD) =>
            {
                var n = 1 + _rng.Index(4);
                for (var k = 0; k < n; k++)
                {
                    var t = _rng.Range(-0.8, 0.8);
                    double sx = x + nx * (wallD - 0.01) + Fd.Cos(segA) * t, sy = y + ny * (wallD - 0.01) + Fd.Sin(segA) * t;
                    var look = _rng.Pick(Stickers);
                    Litter(look, sx, sy, Fd.Atan2(-ny, -nx), _rng.Range(0.9, 1.8) + (HasSidewalk(r) ? 0.15 : 0));
                }
            });
        });
    }

    // sandwich boards and scooters at horeca doors
    private void Doors()
    {
        foreach (var h in _map.Horeca.Where(h => InCell(h.X, h.Y)).Take(5))
        {
            var done = false;
            foreach (var rr in (double[])[1.2, 2, 2.8])
            {
                if (done) break;
                for (var k = 0; k < 12 && !done; k++)
                {
                    var a = k / 12.0 * Math.PI * 2 + _rng.Next() * 0.3;
                    double x = h.X + Fd.Cos(a) * rr, y = h.Y + Fd.Sin(a) * rr;
                    if (!SpotOk(x, y, 0.35) || !Clear(x, y, 0.5)) continue;
                    Take(x, y, 0.5);
                    if (_rng.Next() < 0.7) Put(_rng.Pick(Stoepborden), x, y, a + Math.PI / 2);
                    double sx = x + Fd.Cos(a + Math.PI / 2) * 1.6, sy = y + Fd.Sin(a + Math.PI / 2) * 1.6;
                    if (_rng.Next() < 0.4 && SpotOk(sx, sy, 0.4) && Clear(sx, sy, 0.8))
                    {
                        Take(sx, sy, 0.8);
                        var look = _rng.Pick(Scooters);
                        Put(look, sx, sy, a + Math.PI / 2 + _rng.Range(-0.3, 0.3), tilt: 0.12);
                    }
                    done = true;
                }
            }
        }
    }

    // ---------------------------------------------------------------- bridgerails.js

    // another way meets the bridge here: the railing is left open
    private bool RailingOpening(StreetRoad r, double x, double y, double tx, double ty)
    {
        const double pad = 0.4, crossMin = 0.26;
        foreach (var o in _map.RoadsNear(x, y, 9))
        {
            if (ReferenceEquals(o, r)) continue;
            var narrow = WidthOr(o, 3) / 2 + pad;
            var wide = o.Bridge || o.Tunnel || (o.Z is { } z && z.Any(v => Math.Abs(v) > 0.3)) ? narrow : StreetQueries.SurfaceHalfWidth(o) + pad;
            var p = o.Points;
            for (var i = 0; i < p.Length - 1; i++)
            {
                var d2 = StreetQueries.Dist2(x, y, p[i], p[i + 1]);
                if (d2 < narrow * narrow) return true;
                if (wide > narrow && d2 < wide * wide)
                {
                    double ex = p[i + 1].X - p[i].X, ey = p[i + 1].Y - p[i].Y, el = Jm.Hypot(ex, ey);
                    if (el == 0) el = 1;
                    if (Math.Abs((ex * ty - ey * tx) / el) >= crossMin) return true;
                }
            }
        }
        return false;
    }

    // Bridges: railings with bikes locked to them.
    private void Railings(bool inner, bool mid)
    {
        foreach (var r in _roads)
        {
            // a movable span carries its own railings
            if (!r.Bridge || r.Z is not null || r.Points.Length < 2 || r.Movable) continue;
            var bikesOk = HasSidewalk(r) || r.Cat is "foot" or "cycle";
            foreach (var (x, y, segA, tx, ty, side) in RailingSections(r))
            {
                if (!InCell(x, y)) continue;
                Put(new("Railing"), x, y, segA);
                if (!bikesOk || _rng.Next() > (inner ? 0.55 : mid ? 0.3 : 0.1)) continue;
                double nx = -ty * side, ny = tx * side;
                var count = 1 + _rng.Index(3);
                for (var j = 0; j < count; j++)
                {
                    var s = -0.7 + j * 0.7 + _rng.Range(-0.1, 0.1);
                    double bx = x + tx * s - nx * 0.4, by = y + ty * s - ny * 0.4;
                    var ba = segA + (_rng.Next() < 0.5 ? 0 : Math.PI) + _rng.Range(-0.05, 0.05);
                    Bike(bx, by, ba, LeanTilt(ba, nx, ny, 0.2 + _rng.Range(0, 0.07)));
                }
            }
        }
    }

    private IEnumerable<(double X, double Y, double A, double Tx, double Ty, int Side)> RailingSections(StreetRoad r)
    {
        var off = r.Cat is "major" or "normal" ? WidthOr(r, 6) / 2 + 1.7 : WidthOr(r, 3) / 2 + 0.08;
        var p = r.Points;
        for (var i = 0; i < p.Length - 1; i++)
        {
            Point a = p[i], b = p[i + 1];
            var len = Jm.Hypot(b.X - a.X, b.Y - a.Y);
            if (len < 2) continue;
            var angle = Fd.Atan2(b.Y - a.Y, b.X - a.X);
            double tx = (b.X - a.X) / len, ty = (b.Y - a.Y) / len;
            var n = (int)Math.Floor(len / 2);
            var t0 = (len - n * 2) / 2;
            foreach (var side in (int[])[1, -1])
            {
                double nx = -ty * side, ny = tx * side;
                for (var k = 0; k < n; k++)
                {
                    var t = t0 + 1 + k * 2;
                    double x = a.X + tx * t + nx * off, y = a.Y + ty * t + ny * off;
                    if (_map.InsideBuilding(x, y)) continue;
                    if (RailingOpening(r, x, y, tx, ty) || RailingOpening(r, x - tx, y - ty, tx, ty) || RailingOpening(r, x + tx, y + ty, tx, ty)) continue;
                    if (_map.OnCarriageway(x, y, -0.4) || _map.OffStreetLevel(x, y)) continue;
                    yield return (x, y, angle, tx, ty, side);
                }
            }
        }
    }
}

using Gde.World;

namespace Gde.Baker;

/// <summary>
/// The atmosphere layer of the city (ambienceplan.js, ambience3d.js, ambiencemodels.js): light strings in the narrow streets and
/// over the terraces, the statue, bike parking and masts at the station, old ships with their bollards, the blue footbridge and
/// the bandstand. Neon boards, lit towers, pigeons and the tour boat are not geometry of the world. Seeded by the place, so
/// every player sees the same.
/// </summary>
internal sealed partial class DetailParts
{
    private sealed record Zone(string Id, double X, double Y, double R);
    private sealed record Span(List<(double X, double Up, double Y)> Line, List<(double X, double Up, double Y, int K)> Bulbs);
    private sealed record Quay(double X, double Y, double Nx, double Ny, double Tx, double Ty);
    private sealed record Ship(double X, double Y, double Turn, double Length, double Width, int Type, int Hull, int Sail, double Mast);

    private static readonly Zone[] Zones =
    [
        new("binnenstad", 190, 120, 480), new("station", -45, 930, 300), new("museum", 83, 790, 260),
        new("noorderhaven", -575, 10, 300), new("plantsoen", 121, -725, 280),
    ];

    private static readonly string[] FestoonStreets =
    [
        "Poelestraat", "Peperstraat", "Kleine Peperstraat", "Vismarkt", "Oosterstraat", "Herestraat", "Folkingestraat", "Haddingestraat",
        "Pelsterstraat", "Muurstraat", "Jacobijnerstraat", "Butjesstraat", "Stoeldraaierstraat", "Grote Kromme Elleboog", "Kleine Kromme Elleboog",
    ];

    private static readonly int[] BulbColours = [0xffe2a8, 0xffd27a, 0xffe2a8, 0xffc4a0, 0xfff0d0],
        ShipColours = [0x23443a, 0x1f2a3a, 0x7a2f26, 0x2f5a73, 0x34332f, 0xe6e1d6, 0x6b4a2a], SailColours = [0x5c4a3a, 0x3d3a34, 0x7a2f26];

    private const int StoneColour = 0x9b968a, ShipWood = 0x8a6a45, Rigging = 0x25231f, BridgeBlue = 0x2c58b8;
    private const double BridgeWidth = 2.9, BridgeDeck = 0.04, PoleHeight = 13, DayBulb = 0.38;

    // ---------------------------------------------------------------- seeds and questions

    // FNV-1a over the characters
    private static uint Seed(string name)
    {
        var h = 2166136261u;
        foreach (var c in name) h = unchecked((h ^ c) * 16777619u);
        return h;
    }

    private static string Whole(double v) => ((long)JsMath.Round(v)).ToString(System.Globalization.CultureInfo.InvariantCulture);
    private static string Text(double v) => v.ToString(System.Globalization.CultureInfo.InvariantCulture);

    private static bool OnAsphalt(DetailMap map, double x, double y)
    {
        foreach (var r in map.RoadsNear(x, y, 2))
        {
            if (r.Kind is not ("major" or "normal" or "minor")) continue;
            var half = (r.Width != 0 ? r.Width : 5) / 2;
            for (var i = 0; i + 1 < r.Points.Length; i++)
                if (DetailMap.SegmentDistance2(x, y, r.Points[i], r.Points[i + 1]) < half * half) return true;
        }
        return false;
    }

    // ambienceplan.js vrij: not in a building, in the water or on a carriageway, nor at four points round it
    private static bool Vacant(DetailMap map, double x, double y, double r)
    {
        if (map.InWater(x, y) || map.OnBuilding(x, y) || OnAsphalt(map, x, y)) return false;
        foreach (var (dx, dy) in new[] { (r, 0.0), (-r, 0.0), (0.0, r), (0.0, -r) })
            if (map.OnBuilding(x + dx, y + dy) || map.InWater(x + dx, y + dy)) return false;
        return true;
    }

    private static double Height(DetailMap map, double x, double y)
    {
        foreach (var b in map.BuildingShapesNear(x, y, 1))
            if (x >= b.MinX && x <= b.MaxX && y >= b.MinY && y <= b.MaxY && DetailMap.Inside(x, y, b.Points))
                return b.Height > 0 ? b.Height : 9;
        return 9;
    }

    // ---------------------------------------------------------------- light strings

    private static Span Hung((double X, double Up, double Y) a, (double X, double Up, double Y) b, double sag, int n, double step)
    {
        var line = new List<(double X, double Up, double Y)>();
        for (var i = 0; i <= n; i++)
        {
            var t = (double)i / n;
            line.Add((a.X + (b.X - a.X) * t, a.Up + (b.Up - a.Up) * t - sag * 4 * t * (1 - t), a.Y + (b.Y - a.Y) * t));
        }
        var bulbs = new List<(double, double, double, int)>();
        double rest = step * 0.5;
        var k = 0;
        for (var i = 1; i < line.Count; i++)
        {
            var (p, q) = (line[i - 1], line[i]);
            double dx = q.X - p.X, du = q.Up - p.Up, dy = q.Y - p.Y, length = Math.Sqrt(dx * dx + du * du + dy * dy), s = rest;
            while (s <= length)
            {
                var t = s / length;
                bulbs.Add((p.X + dx * t, p.Up + du * t, p.Y + dy * t, k++ % 5));
                s += step;
            }
            rest = s - length;
        }
        return new(line, bulbs);
    }

    private static double? WallAhead(DetailMap map, double x, double y, double nx, double ny, double reach)
    {
        for (var d = 0.6; d <= reach; d += 0.5)
            if (map.OnBuilding(x + nx * d, y + ny * d)) return d < 1.4 ? null : d - 0.25;
        return null;
    }

    private static List<Span> Festoons(DetailMap map, Zone zone)
    {
        const double every = 11, narrowest = 3.5, widest = 15, low = 4.6, high = 6.1, lowest = 3.9, sag = 0.55, apart = 8;
        const int perStreet = 5, most = 40;
        var spans = new List<Span>();
        var seen = new List<(double X, double Y)>();
        foreach (var name in FestoonStreets)
        {
            var strung = 0;
            foreach (var road in map.RoadsInOrder(zone.X, zone.Y, zone.R).Where(r => r.Name == name && r.Points.Length >= 2))
            {
                var along = every * 0.5;
                for (var i = 1; i < road.Points.Length && strung < perStreet; i++)
                {
                    var (a, b) = (road.Points[i - 1], road.Points[i]);
                    var length = JsMath.Hypot(b.X - a.X, b.Y - a.Y);
                    if (length < 0.5) continue;
                    double tx = (b.X - a.X) / length, ty = (b.Y - a.Y) / length, nx = -ty, ny = tx;
                    while (along <= length && strung < perStreet && spans.Count < most)
                    {
                        double px = a.X + tx * along, py = a.Y + ty * along;
                        along += every;
                        if (WallAhead(map, px, py, nx, ny, widest * 0.62) is not { } left || WallAhead(map, px, py, -nx, -ny, widest * 0.62) is not { } right) continue;
                        var wide = left + right;
                        if (wide < narrowest || wide > widest) continue;
                        if (seen.Any(g => JsMath.Hypot(g.X - px, g.Y - py) < apart)) continue;
                        var rnd = Random(Seed($"festoen|{name}|{Whole(px)}|{Whole(py)}"));
                        var top = Math.Min(Height(map, px + nx * (left + 0.4), py + ny * (left + 0.4)),
                            Height(map, px - nx * (right + 0.4), py - ny * (right + 0.4))) * 0.85;
                        var up = Math.Max(lowest, Math.Min(top, low + rnd() * (high - low)));
                        var from = (px + nx * left, up, py + ny * left);
                        var to = (px - nx * right, up + (rnd() - 0.5) * 0.5, py - ny * right);
                        spans.Add(Hung(from, to, sag * (0.7 + rnd() * 0.6), 8, 1.3));
                        seen.Add((px, py));
                        strung++;
                    }
                    along -= length;
                }
            }
        }
        return spans;
    }

    private static List<Span> Terraces(DetailMap map, List<Business> businesses, Zone zone)
    {
        const double reach = 520, height = 2.85;
        const int most = 18;
        var spans = new List<Span>();
        foreach (var z in businesses.Where(z => z.Kind is 0 or 1 && z.InBuilding && JsMath.Hypot(z.X - zone.X, z.Y - zone.Y) <= reach)
            .OrderBy(z => Seed($"terras|{Text(z.X)}|{Text(z.Y)}")))
        {
            if (spans.Count >= most) break;
            double nx = Math.Cos(z.A), ny = Math.Sin(z.A), tx = -ny, ty = nx, half = Math.Min(3.4, Math.Max(1.6, z.W * 0.42));
            var rnd = Random(Seed($"terras|{Text(z.X)}|{Text(z.Y)}"));
            var up = height + rnd() * 0.25;
            var ends = new[] { -1, 1 }.Select(s => (X: z.X + tx * half * s + nx * 0.18, Y: z.Y + ty * half * s + ny * 0.18)).ToArray();
            // both ends hang on the facade: wall just behind, air in front
            if (!ends.All(e => map.OnBuilding(e.X - nx * 0.5, e.Y - ny * 0.5) && !map.OnBuilding(e.X + nx * 0.3, e.Y + ny * 0.3))) continue;
            spans.Add(Hung((ends[0].X, up, ends[0].Y), (ends[1].X, up, ends[1].Y), 0.28, 6, 0.75));
        }
        return spans;
    }

    // OctahedronGeometry of radius 0.075, corner by corner
    private static readonly Shape Bulb = Octahedron(0.075);

    private static Shape Octahedron(double radius)
    {
        ReadOnlySpan<double> v = [1, 0, 0, -1, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 1, 0, 0, -1];
        ReadOnlySpan<int> faces = [0, 2, 4, 0, 4, 3, 0, 3, 5, 0, 5, 2, 1, 2, 5, 1, 5, 3, 1, 3, 4, 1, 4, 2];
        var positions = new List<float>();
        for (var i = 0; i < faces.Length; i += 3)
            foreach (var corner in (int[])[faces[i + 1], faces[i + 2], faces[i]])
                for (var k = 0; k < 3; k++) positions.Add((float)(v[3 * corner + k] * radius));
        return new([.. positions], [.. Enumerable.Range(0, faces.Length)]);
    }

    private void Strings(List<Span> spans)
    {
        const double thick = 0.018;
        var cord = FromHex(WorldColour(0x1b1814));
        foreach (var span in spans)
            for (var i = 1; i < span.Line.Count; i++)
            {
                var (p, q) = (span.Line[i - 1], span.Line[i]);
                void Face(double ax, double au, double ay, double bx, double bu, double by, double cx, double cu, double cy) =>
                    Triangle(Small, OnGround, new((float)ax, (float)au, (float)ay), new((float)bx, (float)bu, (float)by),
                        new((float)cx, (float)cu, (float)cy), cord);
                Face(p.X, p.Up + thick, p.Y, q.X, q.Up + thick, q.Y, q.X, q.Up - thick, q.Y);
                Face(p.X, p.Up + thick, p.Y, q.X, q.Up - thick, q.Y, p.X, p.Up - thick, p.Y);
                double dx = q.X - p.X, dy = q.Y - p.Y, l = JsMath.Hypot(dx, dy);
                if (l == 0) l = 1;
                double nx = -dy / l * thick, ny = dx / l * thick;
                Face(p.X + nx, p.Up, p.Y + ny, q.X + nx, q.Up, q.Y + ny, q.X - nx, q.Up, q.Y - ny);
                Face(p.X + nx, p.Up, p.Y + ny, q.X - nx, q.Up, q.Y - ny, p.X - nx, p.Up, p.Y - ny);
            }
        // the bulbs by day: their material is dimmed
        var colours = BulbColours.Select(c => Packed(ToLinear(c >> 16) * DayBulb, ToLinear((c >> 8) & 255) * DayBulb, ToLinear(c & 255) * DayBulb)).ToArray();
        foreach (var b in spans.SelectMany(s => s.Bulbs))
            Capture(Bulb, Matrix.Place((float)b.X, (float)(b.Up - 0.07), (float)b.Y), colours[b.K], Small);
    }

    // ---------------------------------------------------------------- the station square

    // a spiral of candidates round a point, the nearest first
    private static IEnumerable<(double X, double Y)> Round(double x, double y, int reach, double step, string seed)
    {
        // the radius adds up, as in the game: its text is part of the seed
        for (var r = 0.0; r <= reach; r += step)
        {
            var n = r == 0 ? 1 : (int)Math.Max(6, JsMath.Round(2 * Math.PI * r / step));
            var f = Seed(seed + Text(r)) % 628 / 100.0;
            for (var k = 0; k < n; k++)
            {
                var a = f + (double)k / n * Math.PI * 2;
                yield return (x + Math.Cos(a) * r, y + Math.Sin(a) * r);
            }
        }
    }

    private void StationSquare(DetailMap map)
    {
        const double rowWide = 6.2, rowDeep = 3.4, bikeStep = 0.7;
        var statue = Round(-45, 905, 70, 4, "beeld").Where(p => Vacant(map, p.X, p.Y, 3.4)).Select(p => ((double X, double Y)?)p).FirstOrDefault();
        var atmosphere = Pieces("atmosphere");
        Piece Named(string name) => atmosphere.First(p => p.Name[0] == name);
        if (statue is { } s) Put(Named("statue"), s.X, s.Y, -Math.PI / 2);

        var lots = new List<(double X, double Y)>();
        foreach (var (x, y) in Round(-45, 925, 95, 2.6, "fietsen"))
        {
            if (lots.Count >= 20) break;
            if (statue is { } st && JsMath.Hypot(x - st.X, y - st.Y) < 7) continue;
            if (!new[] { (-1, -1), (1, -1), (1, 1), (-1, 1), (0, 0) }.All(c => Vacant(map, x + c.Item1 * rowWide / 2, y + c.Item2 * rowDeep / 2, 0.55))) continue;
            if (lots.Any(b => Math.Abs(b.X - x) < rowWide + 1.4 && Math.Abs(b.Y - y) < rowDeep + 2.0)) continue;
            lots.Add((x, y));
        }
        var bikes = 0;
        foreach (var lot in lots)
        {
            var rnd = Random(Seed($"fiets|{Whole(lot.X)}|{Whole(lot.Y)}"));
            foreach (var row in new[] { -rowDeep * 0.28, rowDeep * 0.28 })
                for (var u = -rowWide / 2 + 0.5; u <= rowWide / 2 - 0.4 && bikes < 252; u += bikeStep)
                {
                    if (rnd() < 0.12) continue;
                    double x = lot.X + u + (rnd() - 0.5) * 0.1, y = lot.Y + row + (rnd() - 0.5) * 0.14;
                    var turn = Math.PI / 2 + (rnd() - 0.5) * 0.35;
                    var lean = (rnd() - 0.5) * 0.28;
                    rnd(); // the colour: the game gives every bike its own
                    var m = Turned(x, 0, y, lean, -turn, 0);
                    using var w = Record(2);
                    w.Write((double)(float)m.E12);
                    w.Write((double)(float)m.E14);
                    w.Write(0f);
                    w.Write((float)Math.Atan2(-(float)m.E2, (float)m.E0));
                    w.Write((float)(1 + bikes % 8));
                    w.Write(OnGround);
                    w.Write("Bike");
                    bikes++;
                    Count("parkedBikes");
                }
        }

        var centre = statue ?? (-45, 905);
        var masts = new List<(double X, double Y)>();
        foreach (var (x, y) in Round(centre.X, centre.Y, 90, 6, "mast"))
        {
            if (masts.Count >= 6) break;
            if (JsMath.Hypot(x - centre.X, y - centre.Y) < 30 || !Vacant(map, x, y, 0.8)) continue;
            if (lots.Any(b => Math.Abs(b.X - x) < rowWide / 2 + 1 && Math.Abs(b.Y - y) < rowDeep / 2 + 1)) continue;
            if (masts.Any(u => JsMath.Hypot(u.X - x, u.Y - y) < 36)) continue;
            masts.Add((x, y));
        }
        for (var i = 0; i < masts.Count; i++) Put(Named("mast"), masts[i].X, masts[i].Y, i * 1.1);
    }

    // Matrix4.compose with a rotation of x, then y, then z (Euler order XYZ)
    private static Matrix Turned(double px, double py, double pz, double x, double y, double z, double sx = 1, double sy = 1, double sz = 1)
    {
        double c1 = Math.Cos(x / 2), c2 = Math.Cos(y / 2), c3 = Math.Cos(z / 2), s1 = Math.Sin(x / 2), s2 = Math.Sin(y / 2), s3 = Math.Sin(z / 2);
        return Matrix.Compose(px, py, pz, s1 * c2 * c3 + c1 * s2 * s3, c1 * s2 * c3 - s1 * c2 * s3, c1 * c2 * s3 + s1 * s2 * c3,
            c1 * c2 * c3 - s1 * s2 * s3, sx, sy, sz);
    }

    // ---------------------------------------------------------------- the ships of the Noorderhaven

    private static List<Quay> Quays(DetailMap map, Zone zone)
    {
        var points = new List<Quay>();
        foreach (var road in map.RoadsInOrder(zone.X, zone.Y, zone.R).Where(r => r.Name == "Noorderhaven" && r.Points.Length >= 2))
        {
            double along = 0;
            for (var i = 1; i < road.Points.Length; i++)
            {
                var (a, b) = (road.Points[i - 1], road.Points[i]);
                var length = JsMath.Hypot(b.X - a.X, b.Y - a.Y);
                if (length < 0.5) continue;
                double tx = (b.X - a.X) / length, ty = (b.Y - a.Y) / length;
                for (; along <= length; along += 2)
                {
                    double px = a.X + tx * along, py = a.Y + ty * along;
                    foreach (var side in new[] { -1, 1 })
                    {
                        double nx = -ty * side, ny = tx * side;
                        for (var d = 2.0; d <= 16; d += 0.5)
                        {
                            if (map.InWater(px + nx * d, py + ny * d))
                            {
                                if (map.InWater(px + nx * (d + 2), py + ny * (d + 2)))
                                    points.Add(new(px + nx * (d - 0.3), py + ny * (d - 0.3), nx, ny, tx * side, ty * side));
                                break;
                            }
                            if (map.OnBuilding(px + nx * d, py + ny * d)) break;
                        }
                    }
                }
                along -= length;
            }
        }
        return points;
    }

    private static bool Afloat(DetailMap map, double x, double y, double angle, double length, double width)
    {
        double c = Math.Cos(angle), s = Math.Sin(angle), l = length / 2, w = width / 2;
        return new[] { (0.0, 0.0), (l, 0), (-l, 0), (l, w), (l, -w), (-l, w), (-l, -w), (l + 0.6, 0), (-l - 0.6, 0) }
            .All(p => map.InWater(x + c * p.Item1 - s * p.Item2, y + s * p.Item1 + c * p.Item2));
    }

    private void Harbour(DetailMap map, Zone zone)
    {
        const double shortest = 9, longest = 16, bollardStep = 7, deck = -2.3 + 0.35;
        var quays = Quays(map, zone);
        var ships = new List<Ship>();
        var rnd = Random(Seed("schepen"));
        foreach (var k in quays)
        {
            if (ships.Count >= 9) break;
            double length = shortest + rnd() * (longest - shortest), width = 3.2 + rnd() * 1.2;
            var angle = Math.Atan2(k.Ty, k.Tx);
            double x = k.X + k.Nx * (width / 2 + 0.4), y = k.Y + k.Ny * (width / 2 + 0.4);
            if (!Afloat(map, x, y, angle, length, width)) continue;
            if (ships.Any(s => JsMath.Hypot(s.X - x, s.Y - y) < (s.Length + length) / 2 + 1.2)) continue;
            var type = (int)Math.Floor(rnd() * 3);
            var hull = ShipColours[(int)Math.Floor(rnd() * ShipColours.Length)];
            var sail = SailColours[(int)Math.Floor(rnd() * SailColours.Length)];
            ships.Add(new(x, y, angle, length, width, type, hull, sail, 0.8 + rnd() * 0.25));
        }
        foreach (var ship in ships) Vessel(ship, Turned(ship.X, deck, ship.Y, 0, -ship.Turn, 0));

        var bollard = Pieces("atmosphere").First(p => p.Name[0] == "bollard");
        Quay? last = null;
        foreach (var k in quays)
        {
            if (last is not null && JsMath.Hypot(last.X - k.X, last.Y - k.Y) < bollardStep) continue;
            double x = k.X - k.Nx * 0.5, y = k.Y - k.Ny * 0.5;
            if (map.OnBuilding(x, y) || OnAsphalt(map, x, y)) continue;
            Put(bollard, x, y, -Math.Atan2(k.Ny, k.Nx));
            last = k;
        }
    }

    // ambiencemodels.js schipGeometrie: a tjalk (0), botter (1) or clipper (2), bow to +x, the origin on the waterline
    private void Vessel(Ship ship, Matrix at)
    {
        var (type, hull, sail) = (ship.Type, ship.Hull, ship.Sail);
        double width = ship.Width, l = ship.Length / 2, w = width / 2;
        var model = new Builder(this, at, OnGround: false, TwoSided: true);
        double front = type == 1 ? 1.06 : 0.92;
        (double Up, double D, double W)[] rings = type == 2
            ? [(-0.9 * 0.7, l * 0.55, w * 0.35), (-0.2, l * 0.88, w * 0.85), (0.55, l, w * 0.98)]
            : [(-1.0, l * 0.62, w * 0.42), (-0.3, l * 0.94, w * 0.92), (0.6, l, w)];
        model.Add(Loft(rings, 10, Math.PI / 10, front), hull);
        model.Box(0, 0.62, 0, l * 1.86, 0.06, width * 0.96, ShipWood);
        model.Box(0, 0.72, w * 0.95, l * 1.8, 0.14, 0.06, Shade(hull, 0.8));
        model.Box(0, 0.72, -w * 0.95, l * 1.8, 0.14, 0.06, Shade(hull, 0.8));
        model.Box(-l * 0.55, 1.1, 0, l * 0.5, 0.9, width * 0.55, 0xe6e1d6);
        model.Box(-l * 0.55, 1.58, 0, l * 0.56, 0.1, width * 0.62, 0x5a4a38);
        foreach (var z in new[] { -1, 1 }) model.Box(-l * 0.55, 1.15, z * width * 0.28, l * 0.34, 0.3, 0.02, 0x23322c);
        double top = (type == 2 ? 8.2 : 7.0) * ship.Mast, mx = type == 1 ? l * 0.12 : l * 0.1;
        model.Tube((mx, 0.6, 0), (mx + (type == 1 ? -0.35 : 0), 0.6 + top, 0), 0.11, 0.07, 6, ShipWood);
        model.Tube((mx - 0.1, 1.9, 0), (mx - l * 0.8, 2.3, 0), 0.07, 0.05, 5, ShipWood);
        model.Add(Cylinder(0.2, 0.2, l * 0.7, 8), sail, Turned(mx - l * 0.42, 2.45, 0, 0, 0, Math.PI / 2));
        model.Tube((mx, 0.6 + top, 0), (l * 0.96, 1.0, 0), 0.014, 0.014, 3, Rigging);
        model.Tube((mx, 0.6 + top, 0), (-l * 0.92, 1.1, 0), 0.014, 0.014, 3, Rigging);
        foreach (var z in new[] { -1, 1 }) model.Tube((mx, 0.6 + top * 0.9, 0), (mx + 0.2, 0.65, z * w * 0.95), 0.012, 0.012, 3, Rigging);
        model.Tube((l * 0.94, 0.7, 0), (l * (type == 2 ? 1.5 : 1.2), 1.5, 0), 0.07, 0.05, 5, ShipWood);
        if (type == 2)
        {
            var second = -l * 0.5;
            model.Tube((second, 0.6, 0), (second, 5.2, 0), 0.08, 0.05, 5, ShipWood);
            model.Add(Cylinder(0.15, 0.15, l * 0.4, 8), sail, Turned(second - l * 0.2, 2.5, 0, 0, 0, Math.PI / 2));
            model.Tube((second, 5.2, 0), (mx, 0.6 + top, 0), 0.012, 0.012, 3, Rigging);
        }
        foreach (var z in new[] { -1, 1 }) model.Box(l * 0.1, 0.3, z * (w + 0.12), l * 0.3, 0.9, 0.06, Shade(hull, 1.2), z * 0.1);
        model.Box(-l * 0.97, 0.15, 0, 0.12, 1.5, 0.4, Shade(hull, 0.8));
        model.Tube((-l * 0.97, 0.9, 0), (-l * 0.78, 1.0, 0), 0.04, 0.04, 4, ShipWood);
        model.Add(Cylinder(0.1, 0.1, 0.22, 6), 0xd9b26a, Matrix.Place(mx, 3.0, 0.2));
        model.Box(l * 0.9, 0.55, w * 0.7, 0.3, 0.3, 0.1, 0x2b2f2a);
    }

    // ---------------------------------------------------------------- the blue footbridge and the bandstand

    private void Footbridge(DetailMap map, Zone zone)
    {
        DetailMap.Shape? bridge = null;
        double best = -1, x = 0, y = 0, turn = 0, length = 0;
        foreach (var r in map.RoadsInOrder(zone.X, zone.Y, zone.R))
        {
            if (!r.Raised || r.Points.Length < 2 || r.Kind is not ("foot" or "cycle") || (r.Width != 0 ? r.Width : 2) > 4.2) continue;
            var (a, b) = (r.Points[0], r.Points[^1]);
            var l = JsMath.Hypot(b.X - a.X, b.Y - a.Y);
            if (l < 12 || l > 80) continue;
            double mx = (a.X + b.X) / 2, my = (a.Y + b.Y) / 2;
            if (map.WaterDistance(mx, my, 0) != 0) continue;
            var score = l + (r.Name == "H.N. Werkmanbrug" ? 1000 : 0);
            if (score > best) (best, bridge, x, y, turn, length) = (score, r, mx, my, Math.Atan2(b.Y - a.Y, b.X - a.X), l);
        }
        if (bridge is null) return;
        // the pole stands on land beside one end: the first free corner
        double c = Math.Cos(turn), sn = Math.Sin(turn);
        var (end, side) = (1, 1);
        foreach (var (e, z) in new[] { (1, 1), (-1, -1), (1, -1), (-1, 1) })
        {
            double lx = e * (length / 2 + 1.2), lz = z * (BridgeWidth / 2 + 1.0);
            if (!Vacant(map, x + c * lx - sn * lz, y + sn * lx + c * lz, 0.7)) continue;
            (end, side) = (e, z);
            break;
        }
        var model = new Builder(this, Turned(x, 0, y, 0, -turn, 0), OnGround: true, TwoSided: false);
        model.Box(0, BridgeDeck / 2 + 0.012, 0, length, BridgeDeck, BridgeWidth, BridgeBlue);
        foreach (var z in new[] { -1, 1 })
        {
            var rail = z * (BridgeWidth / 2 - 0.04);
            model.Box(0, 1.1, rail, length, 0.07, 0.07, Shade(BridgeBlue, 1.35));
            model.Box(0, 0.62, rail, length, 0.04, 0.04, Shade(BridgeBlue, 1.1));
            for (var u = -length / 2 + 0.4; u <= length / 2; u += 1.5) model.Box(u, 0.58, rail, 0.06, 1.1, 0.06, Shade(BridgeBlue, 0.9));
        }
        double px = end * (length / 2 + 1.2), pz = side * (BridgeWidth / 2 + 1.0);
        const int bands = 12;
        model.Add(Cylinder(0.5, 0.6, 0.5, 8), StoneColour, Matrix.Place(px, 0.25, pz));
        for (var i = 0; i < bands; i++)
            model.Add(Cylinder(0.22 - (i + 1) * 0.007, 0.22 - i * 0.007, PoleHeight / bands, 8), i % 2 != 0 ? 0xc3322b : 0xf1efe8,
                Matrix.Place(px, 0.5 + (i + 0.5) * (PoleHeight / bands), pz));
        model.Add(Cylinder(0, 0.16, 0.7, 8), 0xc3322b, Matrix.Place(px, 0.5 + PoleHeight + 0.35, pz));
        foreach (var u in new[] { 3, 6, 9.5, 13 }.Select(d => end * (length / 2 - d)))
            foreach (var z in new[] { -1, 1 })
                model.Tube((px, 0.5 + PoleHeight * 0.93, pz), (u, 1.1, z * (BridgeWidth / 2 - 0.04)), 0.016, 0.016, 3, 0xd8d4cc);
    }

    private void Bandstand(DetailMap map)
    {
        const double room = 6.2;
        (double X, double Y)? Find()
        {
            foreach (var (x, y) in Round(121, -725, 140, 5, "tent"))
            {
                if (!Vacant(map, x, y, room)) continue;
                // beside water by preference (the pond)
                for (var a = 0; a < 8; a++)
                    for (var d = 8; d <= 30; d += 4)
                        if (map.InWater(x + Math.Cos(a * Math.PI / 4) * d, y + Math.Sin(a * Math.PI / 4) * d)) return (x, y);
            }
            foreach (var (x, y) in Round(121, -725, 140, 5, "tent2"))
                if (Vacant(map, x, y, room)) return (x, y);
            return null;
        }
        if (Find() is { } at) Put(Pieces("atmosphere").First(p => p.Name[0] == "bandstand"), at.X, at.Y);
    }

    private void Atmosphere(DetailMap map, List<Business> businesses)
    {
        foreach (var zone in Zones)
        {
            map.Block((int)Math.Floor((zone.X - GridX0) / TileM) - 1, (int)Math.Floor((zone.Y - GridY0) / TileM) - 1, 3);
            switch (zone.Id)
            {
                case "binnenstad":
                    Strings(Festoons(map, zone));
                    Strings(Terraces(map, businesses, zone));
                    break;
                case "station": StationSquare(map); break;
                case "museum": Footbridge(map, zone); break;
                case "noorderhaven": Harbour(map, zone); break;
                default: Bandstand(map); break;
            }
            Count("zones");
        }
    }
}

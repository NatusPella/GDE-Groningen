using System.Text.Json;
using Gde.World;

namespace Gde.Baker;

/// <summary>A ticket machine: where it stands, the height of its floor and the way out it faces.</summary>
internal sealed record TicketSpot(double X, double Y, double Up, double Facing);

/// <summary>A signal post or a stop marker beside the track, with the colour of its lamp (0: a marker).</summary>
internal sealed record SignalSpot(double X, double Y, double Up, double Turn, int Lamp);

/// <summary>Where the ticket machines (stationtravel.js) and the signals (blokseinen.js, seinpalen3d.js) stand.</summary>
internal static partial class Stations
{
    private const double MachineOffset = PlatformOffset + 0.4, SignalOffset = 3.4, SignalEvery = 900, SignalStep = 10, SignalMargin = 30,
        SignalHalfWidth = 2.2, SignalReach = 320, RailClear = 6;
    private const int SignalPool = 20, Red = 0xff2a1a, Amber = 0xffb81a, Green = 0x2fd05a, Dark = 0x20252a;

    private readonly record struct Car(double X, double Y, double Angle, double Length);

    // the halts come to the point of their line nearest to the station
    private static void Align(List<Line> served, List<(string Name, double X, double Y)> halts)
    {
        foreach (var (name, x, y) in halts)
            foreach (var line in served)
            {
                var index = line.Stops.FindIndex(q => q.Name == name);
                if (index >= 0 && double.IsFinite(x)) line.Stops[index].S = Aligned(line, index, x, y);
            }
    }

    /// <summary>
    /// The machines at the stations: in the city on the first free spot in front of the station, at a country halt on the
    /// platform. <paramref name="entrance"/> gives that free spot from the station point and the point on the track.
    /// </summary>
    public static List<TicketSpot> Machines(DetailMap map, string jsWorld, Func<double, double, double, double, (double X, double Y)?> entrance)
    {
        var (lines, halts) = Routes(map, jsWorld);
        var served = lines.Where(l => l.Stops.Count >= 2).ToList();
        (Line Line, int Index)? First(string name)
        {
            foreach (var line in served)
                if (line.Stops.FindIndex(q => q.Name == name) is >= 0 and var i) return (line, i);
            return null;
        }
        var spots = new List<TicketSpot>();
        if (map.Stations.ValueKind == JsonValueKind.Array)
            foreach (var def in map.Stations.EnumerateArray())
            {
                if (First(def.GetProperty("name").GetString()!) is not { } stop) continue;
                var (x, y) = (def.GetProperty("x").GetDouble(), def.GetProperty("y").GetDouble());
                var (px, py) = At(stop.Line, stop.Line.Stops[stop.Index].S);
                if (entrance(x, y, px, py) is { } open) spots.Add(new(open.X, open.Y, 0, Math.Atan2(open.Y - py, open.X - px)));
            }
        foreach (var (name, x, y) in halts)
        {
            if (First(name) is not { } stop || !double.IsFinite(x)) continue;
            Align(served, [(name, x, y)]);
            var (px, py, _, _, nx, ny) = Plan(served, stop.Line, stop.Line.Stops[stop.Index].S, x, y);
            spots.Add(new(px + nx * MachineOffset, py + ny * MachineOffset, PlatformTop, Math.Atan2(ny, nx)));
        }
        return spots;
    }

    // the cars of a waiting train at one end of its line (railway.js makeTrain and placeCars)
    private static List<Car> Train(Line line, int index)
    {
        var end = index % 2 != 0 ? 0 : line.Stops.Count - 1;
        var (lengths, gap) = line.Train switch
        {
            "wink" => (new[] { 19.5, 5, 19.5 }, 0.35),
            "virm" => ([26.5, 26.5, 26.5, 26.5], 1.0),
            "goederen" => ([17, 14, 14, 14], 0.8),
            "stoom" => ([17.5, 4.6, 17.5], 0.4),
            _ => ([17.5, 4.6, 17.5], 0.35),
        };
        var run = (lengths.Sum() + (lengths.Length - 1) * gap) / 2;
        var cars = new List<Car>();
        foreach (var length in lengths)
        {
            var at = line.Stops[end].S + run - length / 2;
            run -= length + gap;
            var bogie = length * 0.36;
            var (a, b) = (At(line, at - bogie), At(line, at + bogie));
            cars.Add(new((a.X + b.X) / 2, (a.Y + b.Y) / 2, Math.Atan2(b.Y - a.Y, b.X - a.X), length));
        }
        return cars;
    }

    private sealed record Block(double From, double To, List<(double X, double Y)> Points);
    private sealed record Post(double X, double Y, double Turn, int Direction, int Index);

    private static List<Block> Blocks(Line line)
    {
        var bounds = new List<double> { 0 };
        bounds.AddRange(line.Stops.Where(q => double.IsFinite(q.S) && q.S > 0 && q.S < line.Length).Select(q => q.S));
        bounds.Add(line.Length);
        bounds.Sort();
        var all = new List<double> { bounds[0] };
        for (var i = 1; i < bounds.Count; i++)
        {
            double from = bounds[i - 1], to = bounds[i], d = to - from;
            var n = (int)Math.Floor(d / SignalEvery);
            for (var k = 1; k <= n; k++) all.Add(from + d * k / (n + 1));
            all.Add(to);
        }
        var blocks = new List<Block>();
        for (var i = 0; i + 1 < all.Count; i++)
        {
            double from = all[i], d = all[i + 1] - from;
            var n = (int)Math.Max(1, Math.Ceiling(d / SignalStep));
            blocks.Add(new(from, all[i + 1], Enumerable.Range(0, n + 1).Select(k => At(line, from + d * k / n)).ToList()));
        }
        return blocks;
    }

    // beside the track, on the right of the direction of travel
    private static Post Beside(Line line, double at, int direction, int index)
    {
        var (a, b) = (At(line, at - 2), At(line, at + 2));
        var turn = Math.Atan2(b.Y - a.Y, b.X - a.X);
        var (x, y) = At(line, at);
        return new(x + Math.Sin(turn) * direction * SignalOffset, y + -Math.Cos(turn) * direction * SignalOffset, turn, direction, index);
    }

    private static bool Occupied(List<(double X, double Y)> points, List<Car> cars) => cars.Any(car =>
    {
        double cos = Math.Cos(car.Angle), sin = Math.Sin(car.Angle);
        return points.Any(p => Math.Abs((p.X - car.X) * cos + (p.Y - car.Y) * sin) <= car.Length / 2 + SignalMargin
            && Math.Abs(-(p.X - car.X) * sin + (p.Y - car.Y) * cos) <= SignalHalfWidth);
    });

    // blokseinen.js seinKleur for a train just before the signal
    private static int Lamp(List<Block> blocks, List<Car> cars, Post post)
    {
        var block = blocks[post.Index];
        var signal = post.Direction > 0 ? block.From : block.To;
        var nose = signal - post.Direction;
        var next = -1;
        var least = double.PositiveInfinity;
        for (var i = 0; i < blocks.Count; i++)
        {
            var to = ((post.Direction > 0 ? blocks[i].From : blocks[i].To) - nose) * post.Direction;
            if (to >= 0 && to < least) (least, next) = (to, i);
        }
        if (next < 0) return Dark;
        if (Occupied(blocks[next].Points, cars)) return Red;
        var after = next + post.Direction;
        return after >= 0 && after < blocks.Count && Occupied(blocks[after].Points, cars) ? Amber : Green;
    }

    /// <summary>
    /// The posts and markers of every line: as the game shows them to someone who walks along the line (at most twenty of
    /// each, the posts of a line by distance), each place once.
    /// </summary>
    public static List<SignalSpot> Signals(DetailMap map, string jsWorld, Func<double, double, double> height)
    {
        var (lines, halts) = Routes(map, jsWorld);
        var served = lines.Select((l, i) => (Line: l, Index: i)).Where(q => q.Line.Stops.Count >= 2).ToList();
        var cars = served.SelectMany(q => Train(q.Line, q.Index)).ToList();
        Align(served.Select(q => q.Line).ToList(), halts);
        var plans = lines.Select(line =>
        {
            var blocks = Blocks(line);
            var posts = blocks.SelectMany((b, i) => new[] { Beside(line, b.From, 1, i), Beside(line, b.To, -1, i) }).ToList();
            var markers = line.Stops.Where(q => double.IsFinite(q.S))
                .SelectMany(q => new[] { Beside(line, q.S, 1, 0), Beside(line, q.S, -1, 0) }).ToList();
            return (Line: line, Blocks: blocks, Posts: posts, Markers: markers, Lamps: new Dictionary<Post, int>(ReferenceEqualityComparer.Instance));
        }).ToList();

        var spots = new List<SignalSpot>();
        var seen = new HashSet<(double, double)>();
        var posts = new (Post Post, int Lamp)?[SignalPool];
        var markers = new Post?[SignalPool];
        foreach (var route in lines)
            foreach (var point in route.Points)
            {
                double px = point[0], py = point[1];
                int np = 0, nm = 0;
                foreach (var plan in plans)
                {
                    if (np >= SignalPool && nm >= SignalPool) break;
                    if (!plan.Line.Points.Any(p => Math.Abs(p[0] - px) < SignalReach * 3 && Math.Abs(p[1] - py) < SignalReach * 3)) continue;
                    double Away(Post o) => JsMath.Hypot(o.X - px, o.Y - py);
                    foreach (var post in plan.Posts.Where(p => Away(p) <= SignalReach).OrderBy(Away).Take(SignalPool))
                    {
                        if (np >= SignalPool) break;
                        if (!plan.Lamps.TryGetValue(post, out var lamp)) plan.Lamps[post] = lamp = Lamp(plan.Blocks, cars, post);
                        posts[np++] = (post, lamp);
                    }
                    foreach (var marker in plan.Markers.Where(m => Away(m) <= SignalReach).Take(SignalPool))
                    {
                        if (nm >= SignalPool) break;
                        markers[nm++] = marker;
                    }
                }
                void Keep(Post post, int lamp)
                {
                    if (seen.Add((JsMath.Round(post.X), JsMath.Round(post.Y)))) spots.Add(new(post.X, post.Y, height(post.X, post.Y), -post.Turn, lamp));
                }
                for (var i = 0; i < np; i++) Keep(posts[i]!.Value.Post, posts[i]!.Value.Lamp);
                for (var i = 0; i < nm; i++) Keep(markers[i]!, 0);
            }
        return spots;
    }
}

internal sealed partial class DetailParts
{
    // the free spot in front of a station (stationtravel.js entranceSpot): out from the track, else in rings round the point
    private static (double X, double Y)? Entrance(DetailMap map, double x, double y, double px, double py)
    {
        map.Block((int)Math.Floor((x - GridX0) / TileM) - 1, (int)Math.Floor((y - GridY0) / TileM) - 1, 3);
        (double X, double Y)? Free(double qx, double qy)
        {
            var (sx, sy) = map.EscapeBuilding(qx, qy, 0.5);
            if (JsMath.Hypot(sx - qx, sy - qy) > 0.2 || map.InWater(sx, sy) || map.NearRail(sx, sy, 6)) return null;
            return CanWalkOut(map, sx, sy, 70) ? (sx, sy) : null;
        }
        double ux = x - px, uy = y - py, length = JsMath.Hypot(ux, uy);
        if (length > 2)
            for (var k = 0; k <= 60; k += 2)
                if (Free(x + ux / length * k, y + uy / length * k) is { } ahead) return ahead;
        for (var r = 4; r <= 70; r += 3)
            for (var i = 0; i < 16; i++)
            {
                var a = i / 16.0 * Math.PI * 2;
                if (Free(x + Math.Cos(a) * r, y + Math.Sin(a) * r) is { } around) return around;
            }
        return null;
    }

    // ticketmachines3d.js
    private void TicketMachines(List<TicketSpot> spots)
    {
        var boxes = new (double W, double H, double D, int Colour, double Up, double Front)[]
        {
            (0.7, 1.75, 0.45, 0x1d3f73, 0.875, 0), (0.62, 1.1, 0.02, 0xe8c93a, 0.95, 0.235), (0.4, 0.28, 0.02, 0x9fd4ff, 1.3, 0.25),
            (0.16, 0.06, 0.03, 0x222222, 0.82, 0.25), (0.74, 0.14, 0.5, 0x2d5fa8, 1.8, 0),
        };
        var at = spots.Select(s => Matrix.Place(s.X, s.Up, s.Y, -s.Facing + Math.PI / 2)).ToList();
        foreach (var b in boxes)
            foreach (var spot in at) Capture(Box(b.W, b.H, b.D), spot * Matrix.Place(0, b.Up, b.Front), FromHex(b.Colour), Small);
        foreach (var spot in at) Capture(Cylinder(0.6, 0.6, 0.04, 20), spot * Matrix.Place(0, 0.03, 0.75), FromHex(0x2d5fa8), Small);
        foreach (var _ in spots) Count("machineSpots");
    }

    // CircleGeometry
    private static Shape Disc(double radius, int segments)
    {
        var positions = new List<float> { 0, 0, 0 };
        var indices = new List<int>();
        for (var s = 0; s <= segments; s++)
        {
            var theta = (double)s / segments * (Math.PI * 2);
            positions.AddRange([(float)(radius * Math.Cos(theta)), (float)(radius * Math.Sin(theta)), 0]);
        }
        for (var i = 1; i <= segments; i++) indices.AddRange([i, i + 1, 0]);
        return new([.. positions], [.. indices]);
    }

    private void SignalPosts(List<SignalSpot> spots)
    {
        const int pole = 0x415059, board = 0xeae4d2, strip = 0xefb917;
        foreach (var s in spots)
        {
            var at = Matrix.Place(s.X, s.Up, s.Y, s.Turn);
            void Part(Shape shape, double x, double up, int colour, double turn = 0) =>
                Capture(shape, at * Matrix.Place(x, up, 0, turn), FromHex(colour), Small);
            if (s.Lamp != 0)
            {
                Part(Cylinder(0.08, 0.1, 4.2, 8), 0, 2.1, pole);
                Part(Box(0.3, 0.9, 0.5), 0, 4.4, pole);
                Part(Disc(0.16, 14), -0.16, 4.4, s.Lamp, -Math.PI / 2);
            }
            else
            {
                Part(Cylinder(0.06, 0.06, 1.6, 6), 0, 0.8, pole);
                Part(Box(0.05, 0.5, 0.8), 0, 1.7, board);
                Part(Box(0.06, 0.12, 0.8), 0, 1.95, strip);
            }
            Count("signalPosts");
        }
    }
}

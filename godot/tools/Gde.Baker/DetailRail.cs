using System.Text.Json;
using Gde.World;

namespace Gde.Baker;

/// <summary>A signal post or a stop marker beside the track, with the colour of its lamp (0: a marker).</summary>
internal sealed record SignalSpot(double X, double Y, double Up, double Turn, int Lamp);

/// <summary>Where the signals (blokseinen.js, seinpalen3d.js) stand.</summary>
internal static partial class Stations
{
    private const double SignalOffset = 3.4, SignalEvery = 900, SignalStep = 10, SignalMargin = 30,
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

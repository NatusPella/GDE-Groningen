using Gde.World;

namespace Gde.Traffic;

public enum SignalPostKind { Car, Bike, Pedestrian }

/// <summary>
/// One post with lights. <paramref name="Edge"/> is the approach whose colour it shows (-1 for a pedestrian post,
/// which follows <paramref name="Controller"/>). (Fx, Fy) is the direction its face looks.
/// </summary>
public readonly record struct SignalPost(SignalPostKind Kind, int Controller, int Edge, double X, double Y, double Fx, double Fy, bool Real);

/// <summary>The stop line of an approach: its middle and the direction the traffic drives.</summary>
public readonly record struct StopLine(double X, double Y, double Ux, double Uy, bool Bike);

/// <summary>
/// Where the lights and stop lines of every controller stand. One post per direction of traffic, right of the stop
/// line (on the spot a street picture saw it, where there is one; over a main road it carries an arm), and the
/// pedestrian lights of the crossings. A car post carries the pedestrian lamp too, so no second post stands beside
/// it, and lights looking different ways from within <see cref="OnePole"/> share a pole.
/// </summary>
public static class SignalPlacement
{
    public const double LaneMiddle = 1.6;
    /// <summary>Posts closer than this are one pole.</summary>
    public const double OnePole = 1.5;
    // how far from the ruled spot a pictured light may stand and still be the one of this approach: along the road and across
    private const double SnapAlong = 25, SnapAcross = 18;
    private const double PedestrianReach = 35, MinimumOffCentre = 2.2;
    private const double SameRoadAlong = 20, SameRoadAcross = 16, SameCarLight = 7, SameWalkLight = 6, OnCarPost = 3.5;

    /// <param name="paved">Is there a driving lane here? No post stands in one.</param>
    public static (List<SignalPost> Posts, List<StopLine> Lines) Plan(TrafficNetwork network, IReadOnlyList<PicturedThing> pictured,
        Func<double, double, bool>? paved = null)
    {
        var posts = new List<SignalPost>();
        var lines = new List<StopLine>();
        var signals = network.Signals;
        var cars = Grid(pictured, "verkeerslicht");
        var walkers = Grid(pictured, "voetgangerslicht");
        var used = new HashSet<int>();
        for (var c = 0; c < signals.Controllers.Count; c++)
        {
            var approaches = new List<(int Edge, double X, double Y, double Ux, double Uy, bool Car)>();
            foreach (var e in signals.Approaches(c))
            {
                var car = network.CarEdge[e];
                var edge = network.Edge(e);
                var (from, to) = (network.Node(edge.From), network.Node(edge.To));
                double dx = to.X - from.X, dy = to.Y - from.Y, length = Math.Max(1e-6, Math.Sqrt(dx * dx + dy * dy));
                (dx, dy) = (dx / length, dy / length);
                double back = network.StopDistance(e), x = to.X - dx * back, y = to.Y - dy * back;
                if (approaches.Exists(a => a.Car == car && Square(a.X - x, a.Y - y) < 9 && a.Ux * dx + a.Uy * dy > 0.8)) continue;
                approaches.Add((e, x, y, dx, dy, car));
            }
            foreach (var a in approaches)
            {
                var (rx, ry) = (-a.Uy, a.Ux);
                var middle = a.Car ? LaneMiddle : 0.8;
                lines.Add(new(a.X + rx * middle, a.Y + ry * middle, a.Ux, a.Uy, !a.Car));
            }
            // the lanes of one road that arrive together share a post, on their right
            var rightFirst = approaches.OrderByDescending(a => a.X * -a.Uy + a.Y * a.Ux).ToList();
            var groups = new List<List<(int Edge, double X, double Y, double Ux, double Uy, bool Car)>>();
            foreach (var a in rightFirst)
            {
                var group = groups.Find(g => g[0].Car == a.Car && g[0].Ux * a.Ux + g[0].Uy * a.Uy > 0.8
                    && Math.Abs((a.X - g[0].X) * g[0].Ux + (a.Y - g[0].Y) * g[0].Uy) < SameRoadAlong
                    && Math.Abs((a.X - g[0].X) * -g[0].Uy + (a.Y - g[0].Y) * g[0].Ux) < SameRoadAcross);
                if (group is null) groups.Add([a]);
                else group.Add(a);
            }
            foreach (var group in groups)
            {
                var a = group[0];
                var edge = group.Find(g => signals.HasLeftArrow(g.Edge)) is { Car: true } left ? left.Edge : a.Edge;
                var (rx, ry) = (-a.Uy, a.Ux);
                var offset = !a.Car ? 2.0 : network.Rank[a.Edge] >= 3 ? 4.8 : 4.0;
                double px = a.X + rx * offset, py = a.Y + ry * offset;
                var real = -1;
                if (a.Car)
                {
                    var best = double.MaxValue;
                    foreach (var i in Near(cars, px, py))
                    {
                        var t = pictured[i];
                        var d = Square(t.X - px, t.Y - py);
                        // not in the lane, and looking at this traffic
                        if (d >= best || used.Contains(i) || !Faces(t, a.Ux, a.Uy, 0.5)) continue;
                        double across = (t.X - a.X) * rx + (t.Y - a.Y) * ry, along = (t.X - a.X) * a.Ux + (t.Y - a.Y) * a.Uy;
                        if (across < MinimumOffCentre || across > SnapAcross || Math.Abs(along) > SnapAlong) continue;
                        (best, real) = (d, i);
                    }
                    if (real >= 0) (px, py, _) = (pictured[real].X, pictured[real].Y, used.Add(real));
                }
                var post = new SignalPost(a.Car ? SignalPostKind.Car : SignalPostKind.Bike, c, edge, px, py, -a.Ux, -a.Uy, real >= 0);
                Add(posts, paved is null ? post : OffRoad(post, paved));
            }
        }
        // the pedestrian lights last, so that they join the car posts of every junction
        for (var c = 0; c < signals.Controllers.Count; c++)
        {
            var at = signals.Controllers[c];
            foreach (var i in Near(walkers, at.X, at.Y))
            {
                var t = pictured[i];
                if (used.Contains(i) || Square(t.X - at.X, t.Y - at.Y) > PedestrianReach * PedestrianReach) continue;
                used.Add(i);
                var (fx, fy) = t.Face;
                if (t.Heading is null) (fx, fy) = Unit(at.X - t.X, at.Y - t.Y);
                var post = new SignalPost(SignalPostKind.Pedestrian, c, -1, t.X, t.Y, fx, fy, true);
                Add(posts, paved is null ? post : OffRoad(post, paved));
            }
        }
        return (posts, lines);
    }

    // drops a light that is there already, and puts one looking another way from close by on the same pole
    private static void Add(List<SignalPost> posts, SignalPost post)
    {
        foreach (var p in posts)
        {
            var apart = Square(p.X - post.X, p.Y - post.Y);
            var same = p.Fx * post.Fx + p.Fy * post.Fy;
            var there = post.Kind switch
            {
                SignalPostKind.Car => p.Kind == SignalPostKind.Car && same > 0.7 && apart < SameCarLight * SameCarLight,
                SignalPostKind.Bike => p.Kind == SignalPostKind.Bike && same > 0.7 && apart < SameCarLight * SameCarLight,
                _ => p.Kind == SignalPostKind.Pedestrian && same > 0.5 && apart < SameWalkLight * SameWalkLight
                    || p.Kind == SignalPostKind.Car && apart < OnCarPost * OnCarPost,
            };
            if (there) return;
        }
        foreach (var p in posts)
            if (Square(p.X - post.X, p.Y - post.Y) < OnePole * OnePole)
            {
                posts.Add(post with { X = p.X, Y = p.Y });
                return;
            }
        posts.Add(post);
    }

    private const double Clear = 10;

    /// <summary>
    /// A post never stands in a driving lane (street pictures place a light only to some metres): the nearest free
    /// spot on the right of its traffic, else the nearest at all. It stays where it is when all around is paved.
    /// </summary>
    public static SignalPost OffRoad(SignalPost post, Func<double, double, bool> paved)
    {
        if (!paved(post.X, post.Y)) return post;
        // the traffic that looks at the face drives along (-Fx, -Fy); its right is (Fy, -Fx)
        foreach (var least in (ReadOnlySpan<double>)[-0.01, -1.01])
            for (var d = 0.5; d <= Clear; d += 0.5)
            {
                (double X, double Y)? best = null;
                var cost = double.MaxValue;
                for (var turn = 0; turn < 16; turn++)
                {
                    var (sin, cos) = Math.SinCos(turn * Math.PI / 8);
                    // turn 0 is straight to the right; along the road costs more
                    double ux = post.Fy * cos + post.Fx * sin, uy = -post.Fx * cos + post.Fy * sin;
                    double x = post.X + ux * d, y = post.Y + uy * d, c = 1 - cos + 0.5 * Math.Abs(sin);
                    if (cos > least && c < cost && !paved(x, y)) (best, cost) = ((x + ux * 0.3, y + uy * 0.3), c);
                }
                if (best is { } spot) return post with { X = spot.X, Y = spot.Y };
            }
        return post;
    }

    private const double Cell = 32;

    private static (Dictionary<(int, int), List<int>> Cells, bool _) Grid(IReadOnlyList<PicturedThing> things, string kind)
    {
        var cells = new Dictionary<(int, int), List<int>>();
        for (var i = 0; i < things.Count; i++)
        {
            if (things[i].Kind != kind) continue;
            var key = ((int)Math.Floor(things[i].X / Cell), (int)Math.Floor(things[i].Y / Cell));
            (cells.TryGetValue(key, out var list) ? list : cells[key] = []).Add(i);
        }
        return (cells, true);
    }

    private static IEnumerable<int> Near((Dictionary<(int, int), List<int>> Cells, bool _) grid, double x, double y)
    {
        int i = (int)Math.Floor(x / Cell), j = (int)Math.Floor(y / Cell);
        for (var a = i - 1; a <= i + 1; a++)
        for (var b = j - 1; b <= j + 1; b++)
            if (grid.Cells.TryGetValue((a, b), out var list))
                foreach (var k in list) yield return k;
    }

    // the face of the thing looks against the traffic (or nothing is known about its face)
    private static bool Faces(PicturedThing t, double ux, double uy, double least)
    {
        if (t.Heading is null) return true;
        var (fx, fy) = t.Face;
        return -(fx * ux + fy * uy) >= least;
    }

    private static double Square(double x, double y) => x * x + y * y;

    private static (double, double) Unit(double x, double y)
    {
        var length = Math.Max(1e-6, Math.Sqrt(x * x + y * y));
        return (x / length, y / length);
    }
}

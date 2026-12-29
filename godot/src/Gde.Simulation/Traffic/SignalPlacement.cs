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
/// Where the lights and stop lines of every controller stand: on the real spot where street pictures saw a light
/// (the city), otherwise right of the stop line. Real lights beside the same approach (on the left, on an island)
/// repeat it.
/// </summary>
public static class SignalPlacement
{
    public const double LaneMiddle = 1.6;
    private const double Snap = 9, SameAs = 3, Beside = 24, PedestrianReach = 35, MinimumOffCentre = 2.2;

    public static (List<SignalPost> Posts, List<StopLine> Lines) Plan(TrafficNetwork network, IReadOnlyList<PicturedThing> pictured)
    {
        var posts = new List<SignalPost>();
        var lines = new List<StopLine>();
        var signals = network.Signals;
        var cars = Grid(pictured, "verkeerslicht");
        var walkers = Grid(pictured, "voetgangerslicht");
        var used = new HashSet<int>();
        // one post of a kind for one direction on one spot
        void Once(SignalPost post)
        {
            if (!posts.Exists(p => p.Kind == post.Kind && p.Controller == post.Controller && p.Fx * post.Fx + p.Fy * post.Fy > 0.7
                && Square(p.X - post.X, p.Y - post.Y) < 1.5 * 1.5)) posts.Add(post);
        }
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
                var offset = !a.Car ? 2.0 : network.Rank[a.Edge] >= 3 ? 4.8 : 4.0;
                double px = a.X + rx * offset, py = a.Y + ry * offset;
                var real = -1;
                if (a.Car)
                {
                    var best = Snap * Snap;
                    foreach (var i in Near(cars, px, py))
                    {
                        var t = pictured[i];
                        var d = Square(t.X - px, t.Y - py);
                        // not in the lane, and looking at this traffic
                        if (d >= best || used.Contains(i) || !Faces(t, a.Ux, a.Uy, 0.5)) continue;
                        if ((t.X - a.X) * rx + (t.Y - a.Y) * ry < MinimumOffCentre) continue;
                        (best, real) = (d, i);
                    }
                    if (real >= 0) (px, py, _) = (pictured[real].X, pictured[real].Y, used.Add(real));
                }
                Once(new(a.Car ? SignalPostKind.Car : SignalPostKind.Bike, c, a.Edge, px, py, -a.Ux, -a.Uy, real >= 0));
            }
            // the other lights pictured at this junction repeat the approach they look at
            foreach (var a in approaches)
            {
                if (!a.Car) continue;
                foreach (var i in Near(cars, a.X, a.Y))
                {
                    var t = pictured[i];
                    if (used.Contains(i) || t.Heading is null || !Faces(t, a.Ux, a.Uy, 0.7) || Square(t.X - a.X, t.Y - a.Y) > Beside * Beside) continue;
                    var across = (t.X - a.X) * -a.Uy + (t.Y - a.Y) * a.Ux;
                    if (Math.Abs(across) > 14 || posts.Exists(p => p.Controller == c && Square(p.X - t.X, p.Y - t.Y) < SameAs * SameAs)) continue;
                    used.Add(i);
                    var (fx, fy) = t.Face;
                    posts.Add(new(SignalPostKind.Car, c, a.Edge, t.X, t.Y, fx, fy, true));
                }
            }
            var at = signals.Controllers[c];
            foreach (var i in Near(walkers, at.X, at.Y))
            {
                var t = pictured[i];
                if (used.Contains(i) || Square(t.X - at.X, t.Y - at.Y) > PedestrianReach * PedestrianReach) continue;
                if (posts.Exists(p => p.Kind == SignalPostKind.Pedestrian && Square(p.X - t.X, p.Y - t.Y) < SameAs * SameAs)) continue;
                used.Add(i);
                var (fx, fy) = t.Face;
                if (t.Heading is null) (fx, fy) = Unit(at.X - t.X, at.Y - t.Y);
                posts.Add(new(SignalPostKind.Pedestrian, c, -1, t.X, t.Y, fx, fy, true));
            }
        }
        return (posts, lines);
    }

    private const double Clear = 10;

    /// <summary>
    /// A post never stands in a driving lane (street pictures place a light only to some metres): the nearest free
    /// spot, preferably beside its traffic on the right. It stays where it is when all around is paved.
    /// </summary>
    public static SignalPost OffRoad(SignalPost post, Func<double, double, bool> paved)
    {
        if (!paved(post.X, post.Y)) return post;
        // the traffic that looks at the face drives along (-Fx, -Fy); its right is (Fy, -Fx)
        for (var d = 0.5; d <= Clear; d += 0.5)
        {
            (double X, double Y)? best = null;
            var cost = double.MaxValue;
            for (var turn = 0; turn < 16; turn++)
            {
                var (sin, cos) = Math.SinCos(turn * Math.PI / 8);
                // turn 0 is straight to the right; along the road and to the left cost more
                double ux = post.Fy * cos + post.Fx * sin, uy = -post.Fx * cos + post.Fy * sin;
                double x = post.X + ux * d, y = post.Y + uy * d, c = 1 - cos + 0.5 * Math.Abs(sin);
                if (c < cost && !paved(x, y)) (best, cost) = ((x + ux * 0.3, y + uy * 0.3), c);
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

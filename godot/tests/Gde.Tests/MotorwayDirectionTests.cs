using Gde.Police;
using Gde.World;

namespace Gde.Tests;

/// <summary>One way roads stay one way: in the police router, and on every motorway of the built world.</summary>
public static class MotorwayDirectionTests
{
    [Test]
    public static void PoliceAndEmergencyCarsDoNotDriveAgainstAOneWayRoad()
    {
        // a one way street from A to B and the long way back over C
        var graph = new NavGraph();
        NavNode a = new(0, 0), b = new(100, 0), c = new(50, 80);
        void Road(NavNode from, NavNode to, bool oneWay)
        {
            var length = Math.Sqrt((to.X - from.X) * (to.X - from.X) + (to.Y - from.Y) * (to.Y - from.Y));
            graph.AddEdge(from, to, length, 14, Access.Car | Access.Foot);
            graph.AddEdge(to, from, length, 14, Access.Car | Access.Foot, oneWay);
        }
        Road(a, b, true);
        Road(b, c, false);
        Road(c, a, false);
        var router = new RoadRouter(graph);
        var route = new int[8];
        Check.Equal(3, router.Route(graph.FindNode(100, 0), graph.FindNode(0, 0), Access.Car, route), "a car goes round");
        Check.Equal(2, router.Route(graph.FindNode(100, 0), graph.FindNode(0, 0), Access.Foot, route), "on foot straight back");
    }

    private sealed record Segment(double Ax, double Ay, double Bx, double By, bool OneWay, bool Link, string Tile)
    {
        public double Mx => (Ax + Bx) / 2;
        public double My => (Ay + By) / 2;
        public double Length => Math.Max(1e-6, Math.Sqrt((Bx - Ax) * (Bx - Ax) + (By - Ay) * (By - Ay)));
        public double Dx => (Bx - Ax) / Length;
        public double Dy => (By - Ay) / Length;
    }

    /// <summary>
    /// The whole map: no motorway segment that traffic may drive both ways, none that runs against the carriageway it
    /// continues, and the other carriageway always on the left (we drive on the right; y runs south).
    /// </summary>
    [Test]
    public static void NoMotorwaySegmentHasOpposingTraffic()
    {
        var segments = new List<Segment>();
        var seen = new HashSet<(long, long, long, long)>();
        foreach (var tile in WorldIndex.Open(Check.World()).Tiles.Values.OrderBy(t => t.Key, StringComparer.Ordinal))
        {
            var blob = new byte[tile.Length];
            using (var f = File.OpenRead(tile.File))
            {
                f.Position = tile.Offset;
                f.ReadExactly(blob);
            }
            var tables = Gdt.ReadTile(blob, out _, Gdt.Section(Gdt.Roads) | Gdt.Section(13));
            if (!tables.TryGetValue(Gdt.Roads, out var roads) || !tables.TryGetValue(13, out var nav)) continue;
            var types = new Dictionary<int, string>();
            for (var r = 0; r < roads.Rows; r++)
                if (roads.Text("type", r) is "motorway" or "motorway_link") types[(int)roads.Number("gid", r, -1)] = roads.Text("type", r);
            for (var r = 0; r < nav.Rows; r++)
            {
                if (!types.TryGetValue((int)nav.Number("g", r, -1), out var type)) continue;
                var p = nav.Points("p", r);
                var (a, b) = (p[0], p[^1]);
                if (seen.Add(((long)(a.X * 10), (long)(a.Y * 10), (long)(b.X * 10), (long)(b.Y * 10))))
                    segments.Add(new Segment(a.X, a.Y, b.X, b.Y, nav.Number("ow", r, 0) != 0, type == "motorway_link", tile.Key));
            }
        }
        if (segments.Count == 0) throw new Skip("no motorway in this world");

        static (long, long) Key(double x, double y) => ((long)Math.Round(x * 10), (long)Math.Round(y * 10));
        var wrong = new List<string>();
        void Fault(string what, Segment s) => wrong.Add($"{what} at {s.Mx:0},{s.My:0} (tile {s.Tile})");

        var there = segments.Select(s => (Key(s.Ax, s.Ay), Key(s.Bx, s.By))).ToHashSet();
        var leaving = segments.ToLookup(s => Key(s.Ax, s.Ay));
        var arriving = segments.ToLookup(s => Key(s.Bx, s.By));
        var cells = segments.Where(s => !s.Link).ToLookup(s => ((int)Math.Floor(s.Mx / 50), (int)Math.Floor(s.My / 50)));
        int paired = 0;
        foreach (var s in segments)
        {
            if (!s.OneWay) Fault("two way", s);
            else if (there.Contains((Key(s.Bx, s.By), Key(s.Ax, s.Ay)))) Fault("both directions", s);
            // turned round: a node where two segments meet head on (or back to back) and nothing goes on
            foreach (var (node, near, far) in new[] { (Key(s.Bx, s.By), arriving, leaving), (Key(s.Ax, s.Ay), leaving, arriving) })
                if (near[node].Count() == 2 && !far[node].Any() && near[node].First() is var o && near[node].Last() is var q
                    && o.Dx * q.Dx + o.Dy * q.Dy < -0.9 && o == s)
                    Fault("meets head on", s);
            if (s.Link) continue;
            bool left = false, right = false;
            int ci = (int)Math.Floor(s.Mx / 50), cj = (int)Math.Floor(s.My / 50);
            for (var i = ci - 1; i <= ci + 1; i++)
            for (var j = cj - 1; j <= cj + 1; j++)
                foreach (var o in cells[(i, j)])
                {
                    if (o.Dx * s.Dx + o.Dy * s.Dy > -0.95) continue;
                    var (dx, dy) = (o.Mx - s.Mx, o.My - s.My);
                    var side = s.Dx * dy - s.Dy * dx;
                    if (Math.Abs(dx * s.Dx + dy * s.Dy) > 30 || Math.Abs(side) is < 4 or > 35) continue;
                    if (side < 0) left = true;
                    else right = true;
                }
            if (left) paired++;
            else if (right) Fault("other carriageway on the right", s);
        }
        Console.WriteLine($"motorway segments {segments.Count}, with the other carriageway on the left {paired}, faults {wrong.Count}");
        foreach (var line in wrong.Take(20)) Console.WriteLine("  " + line);
        Check.Equal(0, wrong.Count, "motorway segments with opposing traffic:");
    }
}

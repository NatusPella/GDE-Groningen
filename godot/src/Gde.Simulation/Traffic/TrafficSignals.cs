namespace Gde.Traffic;

/// <summary>
/// Fixed-time signal controllers (game/js/trafficlights.js): every approach belongs to an axis of parallel or
/// opposite streams, each axis gets its own green with amber and all-red after it, then the Groningen bike
/// phase. An axis with traffic from both sides gives its left turners an arrow of their own on a main road, and
/// each direction its own green on a narrower one. The colour is a pure function of the game time, so it needs no state, saving or syncing.
/// </summary>
public sealed class TrafficSignals
{
    private const double ClusterRadius = 45, MainGreen = 7, CrossGreen = 5, BikeGreen = 5, Amber = 3, BikeAmber = 2,
        AllRed = 1.5, MaxCycle = 48, MinGreen = 3, SameDot = 0.8, OppositeDot = -0.55,
        LeftGreen = 4, SplitGreen = 4.5;
    /// <summary>A main road is wide enough for a turning lane (the game takes nine metres or more).</summary>
    private const int MainRank = 3;

    public sealed class Controller
    {
        public double X, Y, Cycle, Offset;
        internal readonly List<int> Approaches = [];
        internal double[] Start = [], Green = [];
        public int Axes { get; internal set; }
        public int Phases => Start.Length;
        internal double BikeStart;
    }

    private readonly List<Controller> _controllers = [];
    private readonly int[] _controller, _through, _left;
    private readonly TrafficNetwork _network;

    public IReadOnlyList<Controller> Controllers => _controllers;

    /// <summary>Controller of the stop line at the end of this edge, or -1.</summary>
    public int ControllerOf(int edge) => _controller[edge];

    public IReadOnlyList<int> Approaches(int controller) => _controllers[controller].Approaches;

    internal TrafficSignals(TrafficNetwork network)
    {
        _network = network;
        _controller = new int[network.EdgeCount];
        _through = new int[network.EdgeCount];
        _left = new int[network.EdgeCount];
        Array.Fill(_controller, -1);
        // in order of place, so that a rebuilt network groups the same stop lines and keeps the same phase
        var lines = Enumerable.Range(0, network.EdgeCount)
            .Where(e => network.Rule[e] == ArmRule.Signal && (network.CarEdge[e] || network.BikeEdge[e]))
            .OrderBy(e => network.Nodes[network.Edges[e].To].X).ThenBy(e => network.Nodes[network.Edges[e].To].Y)
            .ThenBy(e => network.Nodes[network.Edges[e].From].X).ThenBy(e => network.Nodes[network.Edges[e].From].Y);
        foreach (var e in lines)
        {
            var node = network.Nodes[network.Edges[e].To];
            var found = -1;
            for (var c = 0; c < _controllers.Count && found < 0; c++)
                if (Square(_controllers[c].X - node.X) + Square(_controllers[c].Y - node.Y) < ClusterRadius * ClusterRadius) found = c;
            if (found < 0)
            {
                found = _controllers.Count;
                _controllers.Add(new Controller { X = node.X, Y = node.Y });
            }
            _controller[e] = found;
            _controllers[found].Approaches.Add(e);
        }
        foreach (var c in _controllers) Plan(c);
    }

    private static double Square(double v) => v * v;

    private bool Compatible(int a, int b)
    {
        var dot = _network.DirX[a] * _network.DirX[b] + _network.DirY[a] * _network.DirY[b];
        return dot > SameDot || dot < OppositeDot;
    }

    private void Plan(Controller controller)
    {
        var axes = new List<List<int>>();
        foreach (var e in controller.Approaches.Where(e => _network.CarEdge[e]).OrderByDescending(e => _network.Rank[e]).ThenBy(e => e))
        {
            var axis = axes.FindIndex(a => a.TrueForAll(o => Compatible(e, o)));
            if (axis < 0)
            {
                axis = axes.Count;
                axes.Add([]);
            }
            axes[axis].Add(e);
        }
        foreach (var e in controller.Approaches)
            if (!_network.CarEdge[e]) _through[e] = _left[e] = -1; // only reachable by bike: the bike phase

        // one phase for an axis, or two when both directions come at each other
        var green = new List<double>();
        for (var i = 0; i < axes.Count; i++)
        {
            var reference = axes[i][0];
            var opposing = axes[i].FindAll(e => _network.DirX[e] * _network.DirX[reference] + _network.DirY[e] * _network.DirY[reference] <= 0);
            var main = axes[i].Exists(e => _network.Rank[e] >= MainRank);
            var first = green.Count;
            green.Add(i == 0 ? MainGreen : CrossGreen);
            if (opposing.Count == 0)
            {
                foreach (var e in axes[i]) _through[e] = _left[e] = first;
                continue;
            }
            if (main) green.Add(LeftGreen);
            else (green[first], _) = (SplitGreen, 0);
            if (!main) green.Add(SplitGreen);
            foreach (var e in axes[i])
                if (main) (_through[e], _left[e]) = (first, first + 1);
                else _through[e] = _left[e] = opposing.Contains(e) ? first + 1 : first;
        }

        var fixedTime = green.Count * (Amber + AllRed) + BikeAmber + AllRed;
        var room = MaxCycle - fixedTime - BikeGreen;
        var wanted = green.Sum();
        if (wanted > room)
            for (var i = 0; i < green.Count; i++) green[i] = Math.Max(MinGreen, Math.Round(green[i] * room / wanted * 2) / 2);
        controller.Axes = axes.Count;
        controller.Green = [.. green];
        controller.Start = new double[green.Count];
        double t = 0;
        for (var i = 0; i < green.Count; i++)
        {
            controller.Start[i] = t;
            t += green[i] + Amber + AllRed;
        }
        controller.BikeStart = t;
        controller.Cycle = t + BikeGreen + BikeAmber + AllRed;
        controller.Offset = PlaceHash(controller.X, controller.Y) * controller.Cycle;
    }

    private static double PlaceHash(double x, double y)
    {
        unchecked
        {
            var h = 2166136261u ^ (uint)(long)Math.Round(x * 2);
            h = h * 16777619 ^ (uint)(long)Math.Round(y * 2);
            h = (h ^ (h >> 15)) * 2246822507u;
            h = (h ^ (h >> 13)) * 3266489909u;
            return (h ^ (h >> 16)) / 4294967296.0;
        }
    }

    /// <summary>Colour at the end of a signal edge, for straight on and right or for turning left.
    /// Bikes also get green in the bike phase.</summary>
    public SignalColour Colour(int edge, double time, VehicleKind kind = VehicleKind.Car, bool left = false)
    {
        var index = _controller[edge];
        if (index < 0) return SignalColour.Green;
        var c = _controllers[index];
        var t = (time + c.Offset) % c.Cycle;
        var phase = left ? _left[edge] : _through[edge];
        if (kind == VehicleKind.Bike)
        {
            var bike = Phase(t - c.BikeStart, BikeGreen, BikeAmber);
            if (bike != SignalColour.Red || phase < 0) return bike;
        }
        if (phase < 0) return SignalColour.Red;
        return Phase(t - c.Start[phase], c.Green[phase], Amber);
    }

    /// <summary>Do the left turners of this approach have an arrow of their own?</summary>
    public bool HasLeftArrow(int edge) => _controller[edge] >= 0 && _left[edge] >= 0 && _left[edge] != _through[edge];

    /// <summary>The colour of the pedestrian lights of a controller: green in the phase in which no car moves.</summary>
    public SignalColour PedestrianColour(int controller, double time)
    {
        var c = _controllers[controller];
        var t = (time + c.Offset) % c.Cycle - c.BikeStart;
        return t >= 0 && t < BikeGreen ? SignalColour.Green : SignalColour.Red;
    }

    /// <summary>
    /// Whether a move from one spot to the next crosses a stop line while its light is red (offences.js). The
    /// heading must agree with the approach; a spot more than 5 m beside the lane does not count.
    /// </summary>
    public bool RanRed(double fromX, double fromY, double toX, double toY, double heading, double time, VehicleKind kind)
    {
        var (hx, hy) = (Math.Cos(heading), Math.Sin(heading));
        for (var c = 0; c < _controllers.Count; c++)
        {
            var controller = _controllers[c];
            if (Math.Abs(controller.X - toX) > 2 * ClusterRadius || Math.Abs(controller.Y - toY) > 2 * ClusterRadius) continue;
            for (var i = 0; i < controller.Approaches.Count; i++)
            {
                var e = controller.Approaches[i];
                if (!_network.Drivable(e, kind)) continue;
                var (dx, dy) = (_network.DirX[e], _network.DirY[e]);
                if (hx * dx + hy * dy <= 0.7) continue;
                var end = _network.Nodes[_network.Edges[e].To];
                var stop = _network.StopDistance(e);
                var (lx, ly) = (end.X - dx * stop, end.Y - dy * stop);
                var before = (fromX - lx) * dx + (fromY - ly) * dy;
                var after = (toX - lx) * dx + (toY - ly) * dy;
                if (before >= 0 || after < 0 || Math.Abs(-(toX - lx) * dy + (toY - ly) * dx) > 5) continue;
                // a left turn on its arrow is not a red light
                if (Colour(e, time, kind) == SignalColour.Red && Colour(e, time, kind, true) == SignalColour.Red) return true;
            }
        }
        return false;
    }

    private const double ZebraBefore = 4, HalfRoad = 3.5;

    /// <summary>
    /// Whether somebody on foot has to wait before the step from one spot to a spot a little further: it goes onto an
    /// approach at its stop line, across its direction, while the cars there do not have red.
    /// </summary>
    public bool WalkerWaits(double x, double y, double toX, double toY, double time)
    {
        double wx = toX - x, wy = toY - y, step = Math.Sqrt(wx * wx + wy * wy);
        if (step < 1e-6) return false;
        for (var c = 0; c < _controllers.Count; c++)
        {
            var controller = _controllers[c];
            if (Math.Abs(controller.X - x) > ClusterRadius + 20 || Math.Abs(controller.Y - y) > ClusterRadius + 20) continue;
            var approaches = controller.Approaches;
            for (var i = 0; i < approaches.Count; i++)
            {
                var e = approaches[i];
                if (!_network.CarEdge[e]) continue;
                var (dx, dy) = (_network.DirX[e], _network.DirY[e]);
                if (Math.Abs(wx * dx + wy * dy) > 0.7 * step) continue; // walking along the road
                var end = _network.Nodes[_network.Edges[e].To];
                var stop = _network.StopDistance(e);
                if (OnZebra(x - end.X, y - end.Y, dx, dy, stop) || !OnZebra(toX - end.X, toY - end.Y, dx, dy, stop)) continue;
                if (Colour(e, time) != SignalColour.Red || Colour(e, time, VehicleKind.Car, true) != SignalColour.Red) return true;
            }
        }
        return false;
    }

    private static bool OnZebra(double x, double y, double dx, double dy, double stop)
    {
        var along = x * dx + y * dy;
        return along > -(stop + ZebraBefore) && along < -1 && Math.Abs(y * dx - x * dy) < HalfRoad;
    }

    private static SignalColour Phase(double t, double green, double amber) =>
        t < 0 ? SignalColour.Red : t < green ? SignalColour.Green : t < green + amber ? SignalColour.Yellow : SignalColour.Red;
}

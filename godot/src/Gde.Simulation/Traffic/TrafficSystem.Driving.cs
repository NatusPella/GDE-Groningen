using Gde.Core;

namespace Gde.Traffic;

public sealed partial class TrafficSystem
{
    private const double BikeLength = 1.8, CarAccel = 4, BikeAccel = 1.8, CarBrake = 8, BikeBrake = 4,
        CarComfort = 3.5, BikeComfort = 2, TimeGap = 0.9, MaxLookahead = 110, JunctionReach = 18, LateralSpeed = 2.5, SwingRate = 1.6;

    private struct Claim
    {
        public int Vehicle, Next, From;
        public double Eta, HeadingX, HeadingY;
        public byte Rank;
        public bool Left;
        public float Still;
    }

    // vehicles per edge and claims per junction node, rebuilt every tick
    private int[] _edgeHead = [], _edgeNext = [], _usedEdges = [];
    private int[] _claimHead = [], _usedNodes = [];
    private Claim[] _claims = [];
    private int[] _claimOf = [], _leaderOf = [];
    private int _usedEdgeCount, _usedNodeCount, _claimCount;

    private void InitDriving(int capacity)
    {
        // grown with room to spare: a new network comes with every move to other tiles
        Grow(ref _edgeHead, _network.EdgeCount);
        Grow(ref _claimHead, _network.Nodes.Length);
        Array.Fill(_edgeHead, -1);
        Array.Fill(_claimHead, -1);
        if (_edgeNext is { Length: > 0 }) return;
        _edgeNext = new int[capacity];
        _usedEdges = new int[capacity];
        _usedNodes = new int[capacity * 2];
        _claims = new Claim[capacity * 2];
        _claimOf = new int[capacity];
        _leaderOf = new int[capacity];
    }

    private static void Grow<T>(ref T[] array, int needed)
    {
        if (array is null || array.Length < needed) array = new T[needed + needed / 2];
    }

    private void Drive(SimContext context)
    {
        var time = context.Tick * context.Delta;
        var dt = context.Delta;

        for (var i = 0; i < _usedEdgeCount; i++) _edgeHead[_usedEdges[i]] = -1;
        for (var i = 0; i < _usedNodeCount; i++) _claimHead[_usedNodes[i]] = -1;
        _usedEdgeCount = _usedNodeCount = _claimCount = 0;
        for (var v = 0; v < _vehicles.Length; v++)
        {
            if (!_vehicles[v].Alive) continue;
            var e = _routes[v * RouteLength];
            if (_edgeHead[e] < 0) _usedEdges[_usedEdgeCount++] = e;
            _edgeNext[v] = _edgeHead[e];
            _edgeHead[e] = v;
        }

        // first what the road, the lights and the traffic ahead allow; who is free to go claims the junction
        for (var v = 0; v < _vehicles.Length; v++)
        {
            _claimOf[v] = -1;
            if (!_vehicles[v].Alive) continue;
            Plan(v, context, time);
        }
        // then right of way between the claims, and move
        for (var v = 0; v < _vehicles.Length; v++)
        {
            if (!_vehicles[v].Alive) continue;
            var target = Math.Min(_vehicles[v].Target, YieldLimit(v, dt));
            Move(v, target, context.Random, time, dt);
        }
    }

    private void Plan(int v, SimContext context, double time)
    {
        ref var me = ref _vehicles[v];
        var at = v * RouteLength;
        var car = me.Kind == VehicleKind.Car;
        var decel = car ? CarComfort : BikeComfort;
        double half = me.Front;
        var first = _network.Edges[_routes[at]];

        var scared = ShotCruise(me, time);
        var cruise = (car ? first.SpeedMps * me.Cruise : me.Cruise) * scared;
        var limit = cruise;
        var light = double.MaxValue;
        var follow = double.MaxValue;
        var leader = -1;
        var leaderGap = double.MaxValue;
        var (rail, railDepth) = (double.MaxValue, 0d); // the next level crossing ahead
        var lookahead = Math.Clamp(me.Speed * me.Speed / (2 * decel) + me.Speed * 1.5 + 30, 30, MaxLookahead);

        var start = -me.S; // distance from the vehicle to the start of the route edge
        var bend = Math.Max(Bend(me), 5);
        // the corners of the last few metres together: a bend in the road is many small ones
        Span<double> turnedAt = stackalloc double[Window];
        Span<double> turned = stackalloc double[Window];
        var corners = 0;
        // the ones already under or just behind the vehicle
        var node = -me.S;
        var onward = _routes[at];
        for (var k = 0; k < me.BehindCount && node > -2 * bend && corners < Window / 2; k++)
        {
            var into = _behind[v * Behind + k];
            (turnedAt[corners], turned[corners++]) = (node, Corner(into, onward));
            node -= _network.Edges[into].Length;
            onward = into;
        }
        for (var k = corners - 1; k >= 0; k--)
            if (turnedAt[k] > -bend) limit = Math.Min(limit, BendSpeed(turnedAt, turned, k, corners, -1, bend, cruise));
        for (var i = 0; i < me.RouteCount && start < lookahead; i++)
        {
            var e = _routes[at + i];
            var edge = _network.Edges[e];
            var end = start + edge.Length;

            // a slower road or a bend further on
            var ahead = Math.Max(0, start);
            if (i > 0)
            {
                var previous = _routes[at + i - 1];
                var allowed = car ? Math.Min(cruise, edge.SpeedMps * me.Cruise * scared) : cruise;
                var dot = _network.DirX[previous] * _network.DirX[e] + _network.DirY[previous] * _network.DirY[e];
                if (dot < 0.9)
                {
                    var angle = Math.Acos(Math.Clamp(dot, -1, 1));
                    var room = Math.Clamp(Math.Min(edge.Length, _network.Edges[previous].Length), 5, 12);
                    allowed = Math.Min(allowed, Math.Max(2.5, Math.Sqrt(3 * room / angle)));
                }
                limit = Math.Min(limit, Math.Sqrt(allowed * allowed + 2 * decel * ahead));
                // braked down before the curve starts
                if (corners < Window)
                {
                    (turnedAt[corners], turned[corners]) = (start, Corner(previous, e));
                    var corner = BendSpeed(turnedAt, turned, corners++, corners, 0, bend, cruise);
                    limit = Math.Min(limit, Math.Sqrt(corner * corner + 2 * decel * Math.Max(0, start - bend)));
                }
            }

            // traffic on this piece of my route
            for (var o = _edgeHead[e]; o >= 0; o = _edgeNext[o])
            {
                if (o == v) continue;
                ref var other = ref _vehicles[o];
                var distance = start + other.S;
                if (distance < 0 || (distance == 0 && other.Id > me.Id)) continue;
                if (other.Id == me.PassId && time < me.PassUntil) continue;
                if (other.Id == me.IgnoreId && time < me.IgnoreUntil) continue;
                var gap = distance - half - other.Rear;
                if (gap < leaderGap) { leaderGap = gap; leader = o; }
            }

            // a level crossing on this piece
            if (_railStops.TryGetValue(e, out var crossing) && start + crossing.S - half > -1)
            {
                var stop = start + crossing.S - half;
                if (rail == double.MaxValue) (rail, railDepth) = (stop, crossing.Depth);
                if (_crossings!.Closed(crossing.Crossing) && me.Speed * me.Speed / (2 * (car ? CarBrake : BikeBrake)) <= stop + 2)
                    light = Math.Min(light, Math.Sqrt(2 * decel * Math.Max(0, stop)));
            }

            // a stop line at the end of this piece
            var controller = _network.Signals.ControllerOf(e);
            if (controller >= 0 && !(controller == me.ClearedController && time < me.ClearedUntil))
            {
                var stop = end - _network.Stop[e] - half;
                var left = false;
                if (i + 1 < me.RouteCount)
                {
                    var next = _routes[at + i + 1];
                    // x east, y south: a negative cross product turns left
                    left = _network.DirX[e] * _network.DirY[next] - _network.DirY[e] * _network.DirX[next] < -0.5;
                }
                var colour = _network.Signals.Colour(e, time, me.Kind, left);
                var go = AlwaysGreen || colour == SignalColour.Green || stop < -1 ||
                         (colour == SignalColour.Yellow && me.Speed * me.Speed / (2 * decel * 1.75) > stop);
                if (!go) light = Math.Min(light, Math.Sqrt(2 * decel * Math.Max(0, stop)));
                else if (stop < 3) (me.ClearedController, me.ClearedUntil) = (controller, time + 12);
            }
            // the end of a route that cannot go on
            if (i == me.RouteCount - 1 && me.RouteCount < RouteLength)
                limit = Math.Min(limit, Math.Sqrt(2 * decel * Math.Max(0, end - half)));
            start = end;
        }

        // never stand on the rails: wait in front until there is room on the other side
        if (rail < double.MaxValue && leader >= 0 && _vehicles[leader].Speed < 1 && leaderGap > rail && leaderGap < rail + railDepth + 2 * half)
            light = Math.Min(light, Math.Sqrt(2 * decel * Math.Max(0, rail)));
        _leaderOf[v] = leader;
        var stopGap = car ? 1.8 : 0.8;
        if (leader >= 0)
        {
            var lead = _vehicles[leader].Speed;
            var smooth = lead + 0.5 * (leaderGap - stopGap - TimeGap * me.Speed);
            var safe = Math.Sqrt(Math.Max(0, 2 * decel * (leaderGap - stopGap))) + lead * 0.7;
            follow = Math.Max(0, Math.Min(smooth, safe));
            if (car) TryOvertake(v, leader, leaderGap, cruise, time);
        }

        var obstacle = PlayerAhead(v, context.Players, lookahead, time);
        if (obstacle < double.MaxValue) obstacle = Math.Sqrt(2 * decel * Math.Max(0, obstacle - half - 2.5));
        // somebody stays in the way: go round once the other side is free
        me.ObstacleWait = obstacle < 0.5 && me.Speed < 0.5 ? me.ObstacleWait + (float)context.Delta : 0;
        if (me.ObstacleWait > 4 + me.Id % 3 && OncomingClear(v, 35))
        {
            me.PassUntil = time + 5;
            me.PassId = 0;
            me.ObstacleWait = 0;
        }
        else if (me.ObstacleWait > 12 + me.Id % 5) TurnRound(v, context.Random);

        obstacle = Math.Min(obstacle, WalkerLimit(v, lookahead, decel, half));

        me.AtLight = light < 0.5 || (follow < 0.5 && leader >= 0 && _vehicles[leader].AtLight);
        me.Target = Math.Min(limit, Math.Min(light, Math.Min(follow, obstacle)));
        if (car && Signalling is { } signalling)
        {
            Locate(v, out var cx, out var cy, out var hx, out var hy);
            for (var p = 0; p < context.Players.Count; p++)
                if (signalling(context.Players[p].Id) is { } turning && Blinkers.LetsIn(turning, cx, cy, Math.Atan2(hy, hx), me.Speed))
                    me.GiveUntil = time + Blinkers.Seconds;
        }
        if (time < me.GiveUntil) me.Target *= Blinkers.Pace;
        if (scared == 0) me.Target = 0;
        if (time < me.PassUntil) me.Target = Math.Min(me.Target, car ? 6 : 3);
        if (leader >= 0) me.Target = Math.Min(me.Target, BoxLimit(v, leader, leaderGap, decel));

        me.Aside = 0;
        _time = time;
        if (car && time < me.SwerveUntil) me.Aside = (float)AsideBy;
        if (car && _sirenCount > 0) MakeWay(v);

        Claims(v, light > 0.5 && follow > 0.5);
    }

    private double Corner(int into, int onward) => Math.Atan2(
        _network.DirX[into] * _network.DirY[onward] - _network.DirY[into] * _network.DirX[onward],
        _network.DirX[into] * _network.DirX[onward] + _network.DirY[into] * _network.DirY[onward]);

    /// <summary>The speed for corner <paramref name="k"/> and those shortly before it on the road.</summary>
    private static double BendSpeed(ReadOnlySpan<double> at, ReadOnlySpan<double> turned, int k, int count, int step, double bend, double cruise)
    {
        double sum = 0;
        // behind the vehicle the list runs backwards, ahead of it forwards
        for (var j = k; j >= 0 && j < count; j += step < 0 ? 1 : -1)
        {
            if (at[k] - at[j] > bend) break;
            sum += turned[j];
        }
        var angle = Math.Abs(sum);
        return angle < 0.45 ? cruise : Math.Min(cruise, Math.Max(2.5, Math.Sqrt(3.3 * bend / angle)));
    }

    private double _time;
    private const int MaxSirens = 32;
    private const double YieldReach = 70, YieldStop = 10, AsideBy = 1.2, AsideSpeed = 3.5;
    private readonly BlueLight[] _sirens = new BlueLight[MaxSirens];
    private int _sirenCount;

    /// <summary>To the kerb for a siren from behind or ahead, and stand still when it is right behind (trafficyield.js).</summary>
    private void MakeWay(int v)
    {
        ref var me = ref _vehicles[v];
        Locate(v, out var x, out var y, out var fx, out var fy);
        for (var i = 0; i < _sirenCount; i++)
        {
            var e = _sirens[i];
            if (Math.Abs(e.Speed) < 1.5) continue;
            var (dx, dy) = (e.X - x, e.Y - y);
            if (dx * dx + dy * dy > YieldReach * YieldReach) continue;
            var forward = dx * fx + dy * fy;
            var side = Math.Abs(dy * fx - dx * fy);
            var same = Math.Cos(e.Heading) * fx + Math.Sin(e.Heading) * fy;
            var stop = false;
            if (forward < 0 && same > 0.5 && side < 8) stop = -forward <= YieldStop;
            else if (!(forward > 0 && same < -0.5 && side < 8 && forward < 35))
            {
                if (!(forward > 0 && forward < 25 && Math.Abs(same) > 0.87 && side < 22 && Math.Abs(e.Speed) > 3)) continue;
                stop = forward <= YieldStop;
            }
            me.Aside = (float)AsideBy;
            me.Target = Math.Min(me.Target, stop ? 0 : AsideSpeed);
            if (stop) return;
        }
    }

    /// <summary>Do not enter a junction whose exit is still full: wait before it so crossing traffic keeps moving.</summary>
    private double BoxLimit(int v, int leader, double gap, double decel)
    {
        if (_vehicles[leader].Speed > 1) return double.MaxValue;
        var junction = NextJunction(v, 14, out var distance, out _);
        double half = _vehicles[v].Front;
        var leaderAt = gap + half + _vehicles[leader].Rear;
        if (junction < 0 || leaderAt < distance || leaderAt - distance > half + _vehicles[v].Rear + 4) return double.MaxValue;
        var stop = distance - 4 - half;
        return stop < 1 ? double.MaxValue : Math.Sqrt(2 * decel * stop);
    }

    /// <summary>Route index of the edge that ends in the next junction node within reach, or -1.</summary>
    private int NextJunction(int v, double reach, out double distance, out int node)
    {
        ref var me = ref _vehicles[v];
        distance = -me.S;
        node = -1;
        for (var i = 0; i < me.RouteCount - 1; i++)
        {
            var edge = _network.Edges[_routes[v * RouteLength + i]];
            distance += edge.Length;
            if (distance > reach) return -1;
            if (distance <= 0.5 || !_network.Junction[edge.To]) continue;
            node = edge.To;
            return i;
        }
        return -1;
    }

    private void AddClaim(int node, Claim claim)
    {
        if (_claimHead[node] < 0) _usedNodes[_usedNodeCount++] = node;
        claim.Next = _claimHead[node];
        _claims[_claimCount] = claim;
        _claimHead[node] = _claimCount++;
    }

    private void Claims(int v, bool free)
    {
        ref var me = ref _vehicles[v];
        var e = _routes[v * RouteLength];
        // still on the junction just passed
        var passed = _network.Edges[e].From;
        if (me.Previous >= 0 && me.S < me.Rear + 3 && _network.Junction[passed])
            AddClaim(passed, new Claim
            {
                Vehicle = v, From = me.Previous, Eta = 0, Rank = 255,
                HeadingX = _network.DirX[me.Previous], HeadingY = _network.DirY[me.Previous],
            });

        if (!free) return;
        var i = NextJunction(v, JunctionReach, out var distance, out var node);
        if (i < 0) return;
        var into = _routes[v * RouteLength + i];
        var outOf = _routes[v * RouteLength + i + 1];
        var cross = _network.DirX[into] * _network.DirY[outOf] - _network.DirY[into] * _network.DirX[outOf];
        _claimOf[v] = _claimCount;
        AddClaim(node, new Claim
        {
            Vehicle = v, From = into, Eta = distance / Math.Max(me.Speed, 1.5),
            HeadingX = _network.DirX[into], HeadingY = _network.DirY[into],
            Rank = RankAt(into), Left = cross < -0.4, Still = me.YieldWait,
        });
    }

    private byte RankAt(int edge) => _network.Rule[edge] switch
    {
        ArmRule.Priority => 3,
        ArmRule.Right or ArmRule.Free or ArmRule.Signal => 2,
        ArmRule.Yield => 1,
        ArmRule.Exit => 0,
        _ => _network.Rank[edge],
    };

    /// <summary>Dutch right of way (game/js/vehicle/traffic.js junctionYieldLimit).</summary>
    private double YieldLimit(int v, double dt)
    {
        ref var me = ref _vehicles[v];
        var mine = _claimOf[v];
        if (mine < 0) return double.MaxValue;
        var claim = _claims[mine];
        var node = _network.Edges[claim.From].To;
        var yield = false;
        var othersWaiting = true;
        var minimum = me.Id;
        for (var c = _claimHead[node]; c >= 0; c = _claims[c].Next)
        {
            var other = _claims[c];
            if (other.Vehicle == v || other.From == claim.From) continue;
            var id = _vehicles[other.Vehicle].Id;
            bool must;
            if (other.Eta < 0.8 && other.Eta < claim.Eta) must = true;
            else if (other.Rank != claim.Rank) must = other.Rank > claim.Rank && other.Eta < 6;
            else
            {
                var cross = claim.HeadingX * other.HeadingY - claim.HeadingY * other.HeadingX;
                var dot = claim.HeadingX * other.HeadingX + claim.HeadingY * other.HeadingY;
                if (cross < -0.35) must = other.Eta < claim.Eta + 3; // from the right
                else if (cross > 0.35) must = other.Eta < claim.Eta - 2;
                else if (dot < -0.7 && claim.Left != other.Left) must = claim.Left && other.Eta < claim.Eta + 2.5;
                else must = other.Eta < claim.Eta - 0.25 || (Math.Abs(other.Eta - claim.Eta) <= 0.25 && id < me.Id);
            }
            if (!must) continue;
            yield = true;
            if (other.Still < 1.5) othersWaiting = false;
            minimum = Math.Min(minimum, id);
        }
        if (!yield || (me.YieldWait > 2.5 && othersWaiting && me.Id <= minimum) || me.YieldWait > 8 + me.Id % 5) return double.MaxValue;
        double half = me.Front;
        var distance = claim.Eta * Math.Max(me.Speed, 1.5);
        var stop = distance - Math.Clamp(_network.Stop[claim.From], 3, 10) - half;
        if (stop < -0.5) return double.MaxValue;
        var limit = Math.Sqrt(2 * (me.Kind == VehicleKind.Car ? CarComfort : BikeComfort) * Math.Max(0, stop));
        if (limit < 0.5) me.YieldWait += (float)dt;
        return limit;
    }

    private void TryOvertake(int v, int leader, double gap, double cruise, double time)
    {
        ref var me = ref _vehicles[v];
        ref var other = ref _vehicles[leader];
        if (time < me.PassUntil || other.Kind != VehicleKind.Bike || gap > 12 || other.Speed > cruise - 2 || other.AtLight) return;
        if (NextJunction(v, 30, out _, out _) >= 0 || !OncomingClear(v, 45)) return;
        me.PassId = other.Id;
        me.PassUntil = time + 6;
    }

    private bool OncomingClear(int v, double reach)
    {
        ref var me = ref _vehicles[v];
        var distance = -me.S;
        for (var i = 0; i < me.RouteCount && distance < reach; i++)
        {
            var e = _routes[v * RouteLength + i];
            var back = _network.Reverse[e];
            if (back >= 0)
                for (var o = _edgeHead[back]; o >= 0; o = _edgeNext[o])
                    if (_vehicles[o].Kind == VehicleKind.Car) return false;
            distance += _network.Edges[e].Length;
        }
        return true;
    }

    private const double HazardRoom = 5;

    /// <summary>The signalling vehicle of this player, or null.</summary>
    public Func<PlayerId, Blinking?>? Signalling { get; set; }

    /// <summary>Is this player sitting in a vehicle with its hazard lights on?</summary>
    public Func<PlayerId, bool>? HazardsOn { get; set; }

    /// <summary>Cars that stand in the lane without being traffic, such as a double parked van: waited for and passed.</summary>
    public IReadOnlyList<(double X, double Y)>? StandingCars { get; set; }

    /// <summary>Police cars that stand in the street, waited for like a double parked van.</summary>
    public IReadOnlyList<(double X, double Y)>? PoliceCars { get; set; }

    /// <summary>Distance along the route to the first connected player standing in the way.</summary>
    private double PlayerAhead(int v, IReadOnlyList<Player> players, double lookahead, double time)
    {
        ref var me = ref _vehicles[v];
        // whoever squeezes past somebody standing there still does not drive through the horses
        var passing = time < me.PassUntil && me.PassId == 0;
        Locate(v, out var x, out var y, out _, out _);
        var width = me.Kind == VehicleKind.Car ? 1.6 : 0.9;
        var best = double.MaxValue;
        var others = players.Count + _leftCount;
        var police = others + (StandingCars?.Count ?? 0);
        var still = police + (PoliceCars?.Count ?? 0);
        for (var p = passing ? still : 0; p < still + _horses.Count; p++)
        {
            if (p < players.Count && !players[p].Connected) continue;
            var (px, py) = p < players.Count ? (players[p].Position.X, players[p].Position.Y) : p < others ? _left[p - players.Count] : p < police ? StandingCars![p - others]
                : p < still ? PoliceCars![p - police] : _horses[p - still];
            var reach = lookahead + 5;
            if ((px - x) * (px - x) + (py - y) * (py - y) > reach * reach) continue;
            var start = -me.S;
            for (var i = 0; i < me.RouteCount && start < lookahead; i++)
            {
                var e = _routes[v * RouteLength + i];
                var edge = _network.Edges[e];
                var from = _network.Nodes[edge.From];
                var (dx, dy) = (_network.DirX[e], _network.DirY[e]);
                var along = (px - from.X) * dx + (py - from.Y) * dy;
                var side = (py - from.Y) * dx - (px - from.X) * dy - me.Lateral;
                if (along >= 0 && along <= edge.Length && Math.Abs(side) < width && start + along > 0)
                {
                    // hazard lights on: more room behind (game/js/signalcheck.js)
                    var room = p < players.Count && (HazardsOn?.Invoke(players[p].Id) ?? false) ? Math.Max(0.5, start + along - HazardRoom) : start + along;
                    if (p < players.Count && Signalling?.Invoke(players[p].Id) is not null) room /= Blinkers.Room;
                    best = Math.Min(best, room);
                    break;
                }
                start += edge.Length;
            }
        }
        return best;
    }

    private bool LeadsRing(int v)
    {
        var at = _leaderOf[v];
        for (var i = 0; i < 12 && at >= 0 && _vehicles[at].Speed < 0.5; i++, at = _leaderOf[at])
        {
            if (at == v) return true;
            if (_vehicles[at].Id < _vehicles[v].Id) return false;
        }
        return false;
    }

    /// <summary>No way past: turn round in the road and drive round the block.</summary>
    private void TurnRound(int v, DeterministicRandom random)
    {
        ref var me = ref _vehicles[v];
        var at = v * RouteLength;
        var back = _network.Reverse[_routes[at]];
        if (back < 0 || !_network.Drivable(back, me.Kind) || _closed[back]) return;
        me.S = Math.Max(0, _network.Edges[back].Length - me.S);
        _routes[at] = back;
        me.RouteCount = 1;
        me.Previous = -1;
        me.BehindCount = 0;
        me.ObstacleWait = 0;
        // it stays where it is and swings round to the left, then eases over to its own side
        me.Lateral = -me.Lateral;
        me.Swing = (float)Math.PI;
        ExtendRoute(v, random);
    }

    private void Move(int v, double target, DeterministicRandom random, double time, double dt)
    {
        ref var me = ref _vehicles[v];
        if (me.HeldFor > 0)
        {
            me.HeldFor -= (float)dt;
            (target, me.Wait) = (0, 0);
        }
        var car = me.Kind == VehicleKind.Car;
        var speed = target > me.Speed
            ? Math.Min(target, me.Speed + (car ? CarAccel : BikeAccel) * dt)
            : Math.Max(target, me.Speed - (car ? CarBrake : BikeBrake) * dt);
        me.Braking = speed < me.Speed - 0.5 * dt;
        me.Swing = Math.Max(0, me.Swing - (float)(SwingRate * dt));
        me.Speed = Math.Max(0, speed);

        var waiting = me.Speed < 0.5 && !me.AtLight;
        me.Wait = waiting ? me.Wait + (float)dt : me.Speed > 2 ? 0 : me.Wait;
        if (me.Speed > 2) me.YieldWait = 0;

        // a ring of vehicles waiting for each other: the oldest of them goes first
        if (me.Wait > 3 && time >= me.IgnoreUntil && LeadsRing(v))
        {
            me.IgnoreId = _vehicles[_leaderOf[v]].Id;
            me.IgnoreUntil = time + 2.5;
        }

        var at = v * RouteLength;
        me.S += me.Speed * dt;
        while (me.S >= _network.Edges[_routes[at]].Length)
        {
            if (me.RouteCount == 1)
            {
                me.S = _network.Edges[_routes[at]].Length;
                me.Speed = 0;
                break;
            }
            me.S -= _network.Edges[_routes[at]].Length;
            me.Previous = _routes[at];
            var trail = v * Behind;
            Array.Copy(_behind, trail, _behind, trail + 1, Behind - 1);
            _behind[trail] = me.Previous;
            me.BehindCount = Math.Min(Behind, me.BehindCount + 1);
            Array.Copy(_routes, at + 1, _routes, at, --me.RouteCount);
        }
        if (me.RouteCount < RouteLength / 2 + 4) ExtendRoute(v, random);

        var lateral = Offset(_routes[at], me.Kind) + me.Aside;
        if (car && time < me.PassUntil) lateral -= 2.5;
        me.Lateral += Math.Clamp(lateral - me.Lateral, -LateralSpeed * dt, LateralSpeed * dt);
    }
}

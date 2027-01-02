using Gde.Saving;
using System.Text.Json.Nodes;
using Gde.Core;
using Gde.World;

namespace Gde.Traffic;

public sealed record TrafficSettings
{
    /// <summary>Vehicles wanted around one player (game/js/main.js: 30 cars, 16 bikes).</summary>
    public int CarsPerPlayer { get; init; } = 30;
    public int BikesPerPlayer { get; init; } = 16;
    /// <summary>Ceilings for the whole session, shared fairly between players.</summary>
    public int MaxCars { get; init; } = 220;
    public int MaxBikes { get; init; } = 120;
    public double SpawnMin { get; init; } = 70;
    public double SpawnMax { get; init; } = 170;
    public double FirstSpawnMin { get; init; } = 12;
    public double Despawn { get; init; } = 260;
}

/// <summary>
/// The cars and bikes of the world, round every connected player. State lives in arrays indexed by slot;
/// a tick allocates nothing. Vehicles are not saved: they are refilled round the players.
/// </summary>
public sealed partial class TrafficSystem : ISystem
{
    private const int RouteLength = 16, Behind = 24, Window = 48;
    /// <summary>Half the window a path is smoothed over (<see cref="Bends"/>): bike, car, lorry or bus.</summary>
    private const double BikeBend = 6, CarBend = 6.5, LongBend = 10;

    private struct Vehicle
    {
        public long Id;
        public bool Alive, Braking, AtLight;
        public VehicleKind Kind;
        public double S, Speed, Target, Cruise, Lateral;
        public int RouteCount, Variant, Previous, BehindCount;
        /// <summary>Radians still to turn after turning round in the road.</summary>
        public float Swing;
        public float Wait, YieldWait, ObstacleWait, HeldFor;
        /// <summary>Metres extra to the right while making way for a siren.</summary>
        public float Aside;
        /// <summary>Until when it keeps to the kerb for somebody who drives at it.</summary>
        public double SwerveUntil;
        /// <summary>Until when it eases off to let a signalling player in.</summary>
        public double GiveUntil;
        /// <summary>Metres from the middle to the nose and to the far end of the trailer.</summary>
        public float Front, Rear;
        public long PassId, IgnoreId;
        public double PassUntil, IgnoreUntil, ClearedUntil;
        public int ClearedController;
        /// <summary>The reaction to a shot: from when, until when, and whether the driver speeds off or stops.</summary>
        public double ShotFrom, ShotUntil;
        public bool ShotGas;
        /// <summary>Height of its road a moment ago, null before it is known.</summary>
        public double? Height;
    }

    private TrafficNetwork _network;
    private readonly TrafficSettings _settings;
    private readonly Vehicle[] _vehicles;
    private readonly int[] _routes;
    // the edges a vehicle has left, the last one first
    private readonly int[] _behind;
    private readonly VehicleView[] _views;
    private bool[] _closed;
    private readonly List<(double X, double Y, double Radius)> _closures = [];
    private int _viewCount;
    private readonly (double X, double Y)[] _left = new (double, double)[64];
    private int _leftCount;

    /// <summary>The vehicles of the world: traffic waits behind one that somebody left in the road, or a wreck.</summary>
    public Gde.Vehicles.VehicleSystem? Standing { get; set; }

    /// <summary>The riders on horseback of the outdoor life and the clock they follow: the traffic stays behind them.</summary>
    public (Gde.Leisure.OutdoorLife Life, Func<double> Seconds)? Herds { get; set; }

    private readonly List<(double X, double Y)> _horses = new(64);

    private void ReadHorses(IReadOnlyList<Player> players)
    {
        _horses.Clear();
        if (Herds is not { } herds || Skies is not { } sky) return;
        var seconds = herds.Seconds();
        for (var p = 0; p < players.Count; p++)
            if (players[p].Connected) herds.Life.Horses(sky, seconds, players[p].Position.X, players[p].Position.Y, _horses);
    }

    // parked cars of the street (foreign, untouched) stand at the kerb and are not in the way
    private void ReadLeft()
    {
        _leftCount = 0;
        if (Standing is null) return;
        var list = Standing.Vehicles;
        for (var i = 0; i < list.Count && _leftCount < _left.Length; i++)
        {
            var v = list[i];
            if (v.Driver is not null || v.Foreign && !v.Wrecked && !v.Manned || v.Spec.Family == Gde.Vehicles.VehicleFamily.Boat || v.Spec.Flies) continue;
            _left[_leftCount++] = (v.X, v.Y);
            // a bus is long: its nose and tail are in the way too
            if (v.Spec.Family != Gde.Vehicles.VehicleFamily.Bus) continue;
            double reach = v.Spec.Length / 2 - 1, c = Math.Cos(v.Heading) * reach, s = Math.Sin(v.Heading) * reach;
            if (_leftCount < _left.Length) _left[_leftCount++] = (v.X + c, v.Y + s);
            if (_leftCount < _left.Length) _left[_leftCount++] = (v.X - c, v.Y - s);
        }
    }
    private long _nextId = 1;
    private double _carDensity = 1, _bikeDensity = 1;

    /// <summary>Busier or quieter than usual, on top of what the story asks; the difficulty sets it.</summary>
    public double DifficultyDensity { get; set; } = 1;

    /// <summary>"Drukte op straat" of the computer that simulates (game/js/qualityladder.js); not saved.</summary>
    public double StreetDensity { get; set; } = 1;

    /// <summary>The traffic streken; not saved, the streken set them again.</summary>
    public double CheatCars { get; set; } = 1;
    public double CheatBikes { get; set; } = 1;
    public bool AlwaysGreen { get; set; }

    public TrafficSystem(TrafficNetwork network, TrafficSettings? settings = null)
    {
        _network = network;
        _settings = settings ?? new TrafficSettings();
        var capacity = _settings.MaxCars + _settings.MaxBikes;
        _vehicles = new Vehicle[capacity];
        _routes = new int[capacity * RouteLength];
        _behind = new int[capacity * Behind];
        _views = new VehicleView[capacity];
        _closed = new bool[network.EdgeCount];
        InitDriving(capacity);
    }

    public string Key => "traffic";

    /// <summary>The wijk fleets; null takes any model anywhere.</summary>
    public FleetMix? Fleet { get; set; }

    /// <summary>The hour and how wet it is, for who drives and how many; null keeps the full streets.</summary>
    public Func<(double Hour, double Wet)>? Conditions { get; set; }

    /// <summary>The counted rhythm of the day, the game day it is for, and the neighbourhoods; null keeps the fleet's own rhythm.</summary>
    public TrafficProfiles? Profiles { get; set; }
    public Func<int>? GameDay { get; set; }
    public Gde.CityLife.Neighbourhoods? Neighbourhoods { get; set; }

    /// <summary>The sky at a spot, for what weather and place do to the traffic on top of the hour; null keeps the hour alone.</summary>
    public Func<double, double, Gde.Leisure.Outing>? Skies { get; set; }

    /// <summary>Who drives with a siren right now.</summary>
    public IBlueLights? Sirens { get; set; }

    public TrafficNetwork Network => _network;

    /// <summary>
    /// Takes over a network of other tiles between two ticks. Vehicles keep their road; one whose road is no
    /// longer loaded disappears.
    /// </summary>
    public void Use(TrafficNetwork network)
    {
        var old = _network;
        _network = network;
        for (var v = 0; v < _vehicles.Length; v++)
        {
            ref var vehicle = ref _vehicles[v];
            if (!vehicle.Alive) continue;
            var at = v * RouteLength;
            var kept = 0;
            while (kept < vehicle.RouteCount)
            {
                var e = Same(old, _routes[at + kept]);
                if (e < 0) break;
                _routes[at + kept++] = e;
            }
            if (kept == 0) { vehicle.Alive = false; continue; }
            vehicle.RouteCount = kept;
            if (vehicle.Previous >= 0) vehicle.Previous = Same(old, vehicle.Previous);
            var trail = 0;
            while (trail < vehicle.BehindCount)
            {
                var e = Same(old, _behind[v * Behind + trail]);
                if (e < 0) break;
                _behind[v * Behind + trail++] = e;
            }
            vehicle.BehindCount = trail;
            if (vehicle.ClearedController >= 0)
            {
                var was = old.Signals.Controllers[vehicle.ClearedController];
                vehicle.ClearedController = -1;
                for (var c = 0; c < network.Signals.Controllers.Count; c++)
                {
                    var now = network.Signals.Controllers[c];
                    if (Math.Abs(now.X - was.X) < 1 && Math.Abs(now.Y - was.Y) < 1) vehicle.ClearedController = c;
                }
            }
        }
        Grow(ref _closed, network.EdgeCount);
        MarkClosed();
        _usedEdgeCount = _usedNodeCount = _claimCount = 0;
        InitDriving(_vehicles.Length);
        PlaceRailStops();
        BuildViews();
    }

    private int Same(TrafficNetwork old, int edge)
    {
        var e = old.Edge(edge);
        return _network.Find(old.Node(e.From), old.Node(e.To));
    }

    /// <summary>The vehicles after the last tick. Valid until the next one.</summary>
    public ReadOnlySpan<VehicleView> Vehicles => _views.AsSpan(0, _viewCount);

    /// <summary>The edge a vehicle drives on, or -1 when it is gone.</summary>
    public int EdgeOf(long id)
    {
        for (var v = 0; v < _vehicles.Length; v++)
            if (_vehicles[v].Alive && _vehicles[v].Id == id) return _routes[v * RouteLength];
        return -1;
    }

    /// <summary>Takes one vehicle out of the traffic: it crashed, or somebody got out. False when it is gone.</summary>
    public bool Remove(long id)
    {
        for (var v = 0; v < _vehicles.Length; v++)
        {
            if (!_vehicles[v].Alive || _vehicles[v].Id != id) continue;
            _vehicles[v].Alive = false;
            BuildViews();
            return true;
        }
        return false;
    }

    /// <summary>Makes one vehicle stop and stand for a while (its driver got out). False when it is gone.</summary>
    public bool Hold(long id, double seconds)
    {
        for (var v = 0; v < _vehicles.Length; v++)
        {
            if (!_vehicles[v].Alive || _vehicles[v].Id != id) continue;
            _vehicles[v].HeldFor = (float)Math.Max(0, seconds);
            return true;
        }
        return false;
    }

    /// <summary>To the kerb for a while. False when the car is gone.</summary>
    public bool Swerve(long id, double seconds)
    {
        for (var v = 0; v < _vehicles.Length; v++)
        {
            if (!_vehicles[v].Alive || _vehicles[v].Id != id) continue;
            _vehicles[v].SwerveUntil = _time + seconds;
            return true;
        }
        return false;
    }

    /// <summary>The neighbourhood profile at a spot; null takes it from <see cref="Fleet"/>. What appears depends on it.</summary>
    public Func<double, double, int>? ProfileAt { get; set; }

    /// <summary>
    /// Height of the road under a car or a bike: place, heading and its height a moment ago, null where that is not known yet.
    /// Without it all traffic drives at 0.
    /// </summary>
    public Func<double, double, double, double?, double?>? Surface { get; set; }

    // metres per second from which a road counts as a main road (70 km/h), and the share of 256 that carries freight there
    private const double MainRoadSpeed = 19;
    private const int MainRoadFreight = 100;

    /// <summary>Puts one vehicle on the road (missions, tests). Returns its id, or 0 when there is no slot or no road.</summary>
    public long Place(int edge, double s, VehicleKind kind, DeterministicRandom random)
    {
        if (!_network.Drivable(edge, kind) || _closed[edge]) return 0;
        var slot = 0;
        while (slot < _vehicles.Length && _vehicles[slot].Alive) slot++;
        if (slot == _vehicles.Length) return 0;
        var car = kind == VehicleKind.Car;
        _vehicles[slot] = new Vehicle
        {
            Id = _nextId++,
            Alive = true,
            Kind = kind,
            S = s,
            Cruise = car ? 0.9 + random.NextDouble() * 0.2 : 3.6 + random.NextDouble() * 1.8,
            Lateral = Offset(edge, kind),
            RouteCount = 1,
            Previous = -1,
            ClearedController = -1,
        };
        _routes[slot * RouteLength] = edge;
        _routes[slot * RouteLength] = edge;
        Rough(slot, out var x, out var y);
        var draw = (int)(random.Next() & 0x7fffffff);
        var profile = ProfileAt?.Invoke(x, y) ?? Fleet?.ProfileIndex(x, y) ?? 0;
        // on a motorway or trunk road many are on the way to work: vans, lorries and trailers, as on an industrial estate.
        // The low bits of the draw decide, so no extra random number is taken.
        if (car && _network.Edges[edge].SpeedMps >= MainRoadSpeed && (draw & 0xff) < MainRoadFreight) profile = Gde.Vehicles.TrafficLooks.Industrial;
        var variant = Gde.Vehicles.TrafficLooks.Variant(draw, profile, (int)(Conditions?.Invoke().Hour ?? 12));
        _vehicles[slot].Variant = variant;
        var rig = car ? Gde.Vehicles.TrafficRigs.Of(variant) : default;
        _vehicles[slot].Front = (float)((car ? rig.Length : BikeLength) / 2);
        _vehicles[slot].Rear = (float)(car ? rig.Rear : BikeLength / 2);
        if (car && rig.Long)
        {
            // a lorry drives calmer and never starts in a narrow street
            _vehicles[slot].Cruise *= 0.88;
            if (Narrow(edge)) { _vehicles[slot].Alive = false; return 0; }
        }
        ExtendRoute(slot, random);
        _vehicles[slot].Speed = car ? Math.Min(4, _network.Edges[edge].SpeedMps) : 2;
        BuildViews();
        return _vehicles[slot].Id;
    }

    public void Tick(SimContext context)
    {
        _sirenCount = Sirens?.Copy(_sirens) ?? 0;
        ManagePopulation(context);
        ReadLeft();
        ReadHorses(context.Players);
        ReadWalkers(context.Players);
        Drive(context);
        BuildViews();
    }

    /// <summary>How fast a car may go and how far its middle may be to be taken over.</summary>
    public const double TakeSpeed = 2.5, TakeReach = 3.2;

    /// <summary>A cyclist can be taken off the bicycle up to this speed.</summary>
    public const double TakeBikeSpeed = 6;

    /// <summary>Whether what moves at this speed can be taken over.</summary>
    public static bool Slow(VehicleKind kind, double speed) => speed <= (kind == VehicleKind.Bike ? TakeBikeSpeed : TakeSpeed);

    public void Handle(ICommand command, SimContext context)
    {
        if (command is not TakeTrafficCar take || context.Find(take.Player) is not { } player) return;
        for (var v = 0; v < _vehicles.Length; v++)
        {
            ref var vehicle = ref _vehicles[v];
            if (!vehicle.Alive || vehicle.Id != take.Car) continue;
            Locate(v, out var x, out var y, out var dx, out var dy);
            if (!Slow(vehicle.Kind, vehicle.Speed)
                || (x - player.Position.X) * (x - player.Position.X) + (y - player.Position.Y) * (y - player.Position.Y) > TakeReach * TakeReach) return;
            vehicle.Alive = false;
            context.Publish(new TrafficCarTaken(player.Id, new WorldPos(x, y, player.Position.Height), Math.Atan2(dy, dx) + vehicle.Swing, vehicle.Variant, vehicle.Kind == VehicleKind.Bike));
            BuildViews();
            return;
        }
    }

    public void On(IEvent happened, SimContext context)
    {
        switch (happened)
        {
            case Gde.Pedestrians.PedestrianDisturbance { Kind: Gde.Pedestrians.DisturbanceKind.Gunshot or Gde.Pedestrians.DisturbanceKind.Explosion } bang:
                ShotAlarm(bang.Where.X, bang.Where.Y, context);
                break;
            case Gde.Police.PoliceShotFired shot:
                ShotAlarm(shot.From.X, shot.From.Y, context);
                break;
            case RoadClosureChanged closure:
                var at = (closure.Where.X, closure.Where.Y, closure.Radius);
                _closures.Remove(at);
                if (closure.Closed) _closures.Add(at);
                ApplyClosures(context);
                break;
            case TrafficDensityChanged density:
                (_carDensity, _bikeDensity) = (Math.Clamp(density.Cars, 0, 1), Math.Clamp(density.Bikes, 0, 1));
                break;
        }
    }

    public JsonNode? Save()
    {
        var closures = new JsonArray();
        foreach (var (x, y, radius) in _closures) closures.Add(new JsonArray(x, y, radius));
        return new JsonObject { ["next"] = _nextId, ["cars"] = _carDensity, ["bikes"] = _bikeDensity, ["closures"] = closures };
    }

    public void Load(JsonNode data)
    {
        _nextId = data["next"].Long();
        _carDensity = data["cars"].Num(1);
        _bikeDensity = data["bikes"].Num(1);
        _closures.Clear();
        foreach (var c in data["closures"].Items())
            _closures.Add((c[0].Num(), c[1].Num(), c[2].Num()));
        Array.Clear(_vehicles);
        Array.Clear(_primed);
        _viewCount = 0;
        MarkClosed();
    }

    private void MarkClosed()
    {
        Array.Clear(_closed);
        if (_closures.Count == 0) return;
        for (var e = 0; e < _network.EdgeCount; e++)
        {
            var edge = _network.Edges[e];
            var (a, b) = (_network.Nodes[edge.From], _network.Nodes[edge.To]);
            var (x, y) = ((a.X + b.X) / 2, (a.Y + b.Y) / 2);
            foreach (var c in _closures)
                if ((x - c.X) * (x - c.X) + (y - c.Y) * (y - c.Y) <= c.Radius * c.Radius) _closed[e] = true;
        }
    }

    private void ApplyClosures(SimContext context)
    {
        MarkClosed();
        for (var v = 0; v < _vehicles.Length; v++)
        {
            ref var vehicle = ref _vehicles[v];
            if (!vehicle.Alive) continue;
            // anything already on a closed road drives out of it; the rest of the plan is redone
            for (var i = 1; i < vehicle.RouteCount; i++)
                if (_closed[_routes[v * RouteLength + i]]) { vehicle.RouteCount = i; break; }
            ExtendRoute(v, context.Random);
        }
    }

    private void ExtendRoute(int v, DeterministicRandom random)
    {
        ref var vehicle = ref _vehicles[v];
        var at = v * RouteLength;
        while (vehicle.RouteCount < RouteLength)
        {
            var next = ChooseNext(_routes[at + vehicle.RouteCount - 1], vehicle.Kind, random, vehicle.Rear > 3.5f);
            if (next < 0) break;
            _routes[at + vehicle.RouteCount++] = next;
        }
    }

    /// <summary>A weighted turn: straight on and bigger roads are likelier; turning back only when nothing else is open.</summary>
    private int ChooseNext(int edge, VehicleKind kind, DeterministicRandom random, bool wide = false)
    {
        var (from, to) = (_network.Edges[edge].From, _network.Edges[edge].To);
        var outgoing = _network.Outgoing[to];
        Span<double> weights = stackalloc double[16];
        var count = Math.Min(outgoing.Length, weights.Length);
        double total = 0;
        var back = -1;
        for (var i = 0; i < count; i++)
        {
            var e = outgoing[i];
            weights[i] = 0;
            if (!_network.Drivable(e, kind) || _closed[e] || (wide && Narrow(e))) continue;
            if (_network.Edges[e].To == from) { back = e; continue; }
            var straight = _network.DirX[edge] * _network.DirX[e] + _network.DirY[edge] * _network.DirY[e];
            var straightness = 0.15 + (1 + straight) * (1 + straight);
            weights[i] = straightness * (kind == VehicleKind.Car ? 0.5 + _network.Rank[e] : 1);
            total += weights[i];
        }
        // only narrow ways on: better through them than turning round in the road
        if (total <= 0) return wide ? ChooseNext(edge, kind, random) : back;
        var roll = random.NextDouble() * total;
        for (var i = 0; i < count; i++)
        {
            roll -= weights[i];
            if (weights[i] > 0 && roll <= 0) return outgoing[i];
        }
        return back;
    }

    private bool Narrow(int edge) => _network.Rank[edge] == 0;

    private void BuildViews()
    {
        _viewCount = 0;
        for (var v = 0; v < _vehicles.Length; v++)
        {
            ref var vehicle = ref _vehicles[v];
            if (!vehicle.Alive) continue;
            Locate(v, out var x, out var y, out var dx, out var dy);
            if (Surface is not null) vehicle.Height = HeightOf(v, x, y) ?? vehicle.Height;
            _views[_viewCount++] = new VehicleView(vehicle.Id, vehicle.Kind, new WorldPos(x, y, vehicle.Height ?? 0), Math.Atan2(dy, dx) + vehicle.Swing, vehicle.Speed, vehicle.Braking, vehicle.Variant);
        }
    }

    // asked on the middle of its own road: a lane may lie over the cycle path under the edge of a viaduct
    private double? HeightOf(int v, double x, double y)
    {
        ref var me = ref _vehicles[v];
        var edge = _routes[v * RouteLength];
        var node = _network.Nodes[_network.Edges[edge].From];
        double dx = _network.DirX[edge], dy = _network.DirY[edge], s = (x - node.X) * dx + (y - node.Y) * dy;
        s = Math.Clamp(s, 0, _network.Edges[edge].Length);
        return Surface!(node.X + dx * s, node.Y + dy * s, Math.Atan2(dy, dx), me.Height);
    }

    private double Bend(in Vehicle v) => v.Kind == VehicleKind.Bike ? BikeBend : v.Rear > 3.5f ? LongBend : CarBend;

    /// <summary>Roughly where a vehicle is, on the straight of its edge: for who is near.</summary>
    private void Rough(int v, out double x, out double y)
    {
        var e = _routes[v * RouteLength];
        var from = _network.Nodes[_network.Edges[e].From];
        var s = _vehicles[v].S;
        var side = _vehicles[v].Lateral;
        x = from.X + _network.DirX[e] * s - _network.DirY[e] * side;
        y = from.Y + _network.DirY[e] * s + _network.DirX[e] * side;
    }

    /// <summary>
    /// Where a vehicle is drawn: on its lane, right of the centre line by its lateral offset, with the corners of
    /// the road as curves it can drive.
    /// </summary>
    private void Locate(int v, out double x, out double y, out double dx, out double dy)
    {
        ref var me = ref _vehicles[v];
        var at = v * RouteLength;
        double half = Bend(me), from = me.S - half, to = me.S + half, side = me.Lateral;

        // the edges under the window: some that were left, then the route
        var back = 0;
        var start = 0.0;
        while (start > from && back < me.BehindCount && back < Window / 2) start -= _network.Edges[_behind[v * Behind + back++]].Length;
        Span<int> edges = stackalloc int[Window];
        var count = 0;
        for (var i = back - 1; i >= 0; i--) edges[count++] = _behind[v * Behind + i];
        var end = 0.0;
        for (var i = 0; i < me.RouteCount && count < Window && (i == 0 || end < to); i++)
        {
            edges[count++] = _routes[at + i];
            end += _network.Edges[_routes[at + i]].Length;
        }
        var before = back < me.BehindCount ? _behind[v * Behind + back] : edges[0];
        var taken = count - back;
        var after = taken < me.RouteCount ? _routes[at + taken] : edges[count - 1];

        Span<double> along = stackalloc double[Window + 1];
        Span<double> px = stackalloc double[Window + 1];
        Span<double> py = stackalloc double[Window + 1];
        var distance = start;
        for (var j = 0; j <= count; j++)
        {
            var into = j > 0 ? edges[j - 1] : before;
            var onward = j < count ? edges[j] : after;
            var node = _network.Nodes[j < count ? _network.Edges[edges[j]].From : _network.Edges[edges[j - 1]].To];
            along[j] = distance;
            (px[j], py[j]) = Bends.Miter(node.X, node.Y, _network.DirX[into], _network.DirY[into], _network.DirX[onward], _network.DirY[onward], side);
            if (j < count) distance += _network.Edges[edges[j]].Length;
        }
        (x, y, dx, dy) = Bends.Smooth(along[..(count + 1)], px[..(count + 1)], py[..(count + 1)], me.S, half);
    }
}

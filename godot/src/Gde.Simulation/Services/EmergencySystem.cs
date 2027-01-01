using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Services;

public enum ServiceKind : byte { Ambulance, Fire }

public enum UnitState : byte { Free, Waiting, Responding, OnScene, Returning }

/// <summary>A post with vehicles waiting (hospital, ambulance post, fire station).</summary>
public readonly record struct ServiceBase(ServiceKind Kind, WorldPos Where, int Units);

/// <summary>Read-only picture of one vehicle, for drawing and networking.</summary>
public readonly record struct ServiceUnitView(int Id, ServiceKind Kind, UnitState State, WorldPos Position, double Heading, double Speed, bool Siren, WorldPos Target);

public sealed record ToggleSirenCommand(PlayerId Player) : ICommand;

/// <summary>Published by whatever needs help: a burning car, someone who fell.</summary>
public sealed record IncidentReported(ServiceKind Service, WorldPos Where, TextKey Text) : IEvent;

public sealed record EmergencyCallStarted(int Unit, ServiceKind Service, WorldPos Where, TextKey Text) : IEvent;

/// <summary>Arrived is false when the call timed out on the way.</summary>
public sealed record EmergencyCallEnded(int Unit, ServiceKind Service, WorldPos Where, bool Arrived) : IEvent;

public sealed record SirenToggled(PlayerId Player, bool On, TextKey Text) : IEvent;

/// <summary>
/// Ambulances and fire engines of the world, and the sirens of the players. The vehicles belong to nobody;
/// calls come up around every connected player and a siren switch is the driver's own.
/// </summary>
public sealed class EmergencySystem : ISystem
{
    public const int MaxUnits = 24;
    private const int RoutePoints = 256;
    private const double DispatchMetres = 2000, BusyAreaMetres = EmergencyRules.SiteMax;
    private const double SceneSeconds = 6;

    private struct Unit
    {
        public ServiceKind Kind;
        public UnitState State;
        public bool Roaming;
        public WorldPos Home, Position, Target;
        public double Heading, Speed, Until, Best, Still;
        public int Count, Next;
        /// <summary>Height of its road a moment ago, null before it is known.</summary>
        public double? Height;
    }

    private static readonly TextKey SirenOn = new("services.siren.on"), SirenOff = new("services.siren.off"),
        MedicalCall = new("services.call.medical");

    private readonly Unit[] _units = new Unit[MaxUnits];
    private readonly WorldPos[] _route = new WorldPos[MaxUnits * RoutePoints];
    private readonly ServiceUnitView[] _views = new ServiceUnitView[MaxUnits];
    private readonly HashSet<PlayerId> _sirens = [];
    private readonly IServiceSurroundings _surroundings;
    private readonly IServiceRoads _roads;
    private readonly IReadOnlyList<CallSite> _sites;
    private int _viewCount;

    public EmergencySystem(IServiceSurroundings surroundings, IServiceRoads? roads = null,
        IReadOnlyList<ServiceBase>? bases = null, IReadOnlyList<CallSite>? sites = null)
    {
        _surroundings = surroundings;
        _roads = roads ?? new StraightRoads();
        _sites = sites ?? [];
        var n = 0;
        foreach (var post in bases ?? [])
            for (var i = 0; i < post.Units && n < MaxUnits; i++, n++)
            {
                var at = post.Where with { X = post.Where.X + (i - (post.Units - 1) / 2.0) * 6.5 };
                _units[n] = new Unit { Kind = post.Kind, State = UnitState.Waiting, Home = at, Position = at };
            }
        BuildViews();
    }

    public string Key => "services.emergency";

    /// <summary>Random ambulance calls near players; tests and missions can switch them off.</summary>
    public bool RandomCalls { get; set; } = true;

    /// <summary>
    /// Height of the road under a unit: place, heading and its height a moment ago, null where that is not known yet. Without
    /// it the units drive at the height of their route.
    /// </summary>
    public Func<double, double, double, double?, double?>? Surface { get; set; }

    public ReadOnlySpan<ServiceUnitView> Units => _views.AsSpan(0, _viewCount);

    public bool SirenIsOn(PlayerId player) => _sirens.Contains(player);

    /// <summary>All running sirens, of the services and of the players.</summary>
    public int CopySirens(IReadOnlyList<Player> players, Span<Siren> buffer)
    {
        var n = 0;
        for (var i = 0; i < _units.Length && n < buffer.Length; i++)
            if (_units[i].State == UnitState.Responding) buffer[n++] = new(_units[i].Position, _units[i].Heading, _units[i].Speed);
        for (var i = 0; i < players.Count && n < buffer.Length; i++)
            if (players[i].Connected && _sirens.Contains(players[i].Id))
                buffer[n++] = new(players[i].Position, players[i].Heading, _surroundings.Speed(players[i].Id));
        return n;
    }

    /// <summary>What a guest shows: the vehicles and running sirens of the host, as far as they are near.</summary>
    public void Mirror(IReadOnlyList<ServiceUnitView> units, IReadOnlyList<PlayerId> sirens)
    {
        _viewCount = 0;
        for (var i = 0; i < units.Count && i < _views.Length; i++) _views[_viewCount++] = units[i];
        _sirens.Clear();
        for (var i = 0; i < sirens.Count; i++) _sirens.Add(sirens[i]);
    }

    public void Reset()
    {
        for (var i = 0; i < _units.Length; i++)
            if (_units[i].Home != default)
                _units[i] = new Unit { Kind = _units[i].Kind, State = UnitState.Waiting, Home = _units[i].Home, Position = _units[i].Home };
        _sirens.Clear();
        BuildViews();
    }

    public void Handle(ICommand command, SimContext context)
    {
        if (command is not ToggleSirenCommand c || !_surroundings.SirenVehicle(c.Player)) return;
        var on = _sirens.Add(c.Player);
        if (!on) _sirens.Remove(c.Player);
        context.Publish(new SirenToggled(c.Player, on, on ? SirenOn : SirenOff));
    }

    public void On(IEvent happened, SimContext context)
    {
        if (happened is PlayerLeft left && context.Find(left.Player) is not { Connected: true }) _sirens.Remove(left.Player);
        else if (happened is IncidentReported incident) Dispatch(incident.Service, incident.Where, incident.Text, context);
    }

    public void Tick(SimContext context)
    {
        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
        {
            var player = players[i];
            if (!player.Connected) continue;
            if (_sirens.Contains(player.Id) && !_surroundings.SirenVehicle(player.Id)) _sirens.Remove(player.Id);
            if (RandomCalls && context.Random.NextDouble() < EmergencyRules.CallChancePerSecond * context.Delta && !CallNear(player.Position))
                RandomCall(player.Position, context);
        }
        var now = context.Tick * Simulation.TickSeconds;
        for (var i = 0; i < _units.Length; i++)
        {
            ref var unit = ref _units[i];
            switch (unit.State)
            {
                case UnitState.Responding:
                    Drive(i, context.Delta);
                    var distance = unit.Position.DistanceTo(unit.Target);
                    unit.Best = Math.Min(unit.Best, distance);
                    var arrived = EmergencyRules.Arrived(distance, unit.Still, unit.Best);
                    if (!arrived && !EmergencyRules.Expired(now, unit.Until, distance, unit.Still)) break;
                    (unit.State, unit.Until, unit.Speed) = (UnitState.OnScene, now + SceneSeconds, 0);
                    context.Publish(new EmergencyCallEnded(i + 1, unit.Kind, unit.Target, arrived));
                    break;
                case UnitState.OnScene:
                    if (now < unit.Until) break;
                    unit.Target = unit.Home;
                    unit.State = UnitState.Returning;
                    Plan(i);
                    break;
                case UnitState.Returning:
                    Drive(i, context.Delta);
                    if (unit.Position.DistanceTo(unit.Home) > EmergencyRules.ArriveMetres && unit.Next < unit.Count) break;
                    if (unit.Roaming) unit.State = UnitState.Free;
                    else (unit.State, unit.Position, unit.Speed) = (UnitState.Waiting, unit.Home, 0);
                    break;
            }
        }
        BuildViews();
    }

    private bool CallNear(WorldPos where)
    {
        for (var i = 0; i < _units.Length; i++)
            if (_units[i].State is UnitState.Responding or UnitState.OnScene && _units[i].Target.DistanceTo(where) < BusyAreaMetres) return true;
        return false;
    }

    private void RandomCall(WorldPos near, SimContext context)
    {
        var unit = Nearest(ServiceKind.Ambulance, near);
        if (unit < 0 && !TryRoam(ServiceKind.Ambulance, near, context.Random, out unit)) return;
        var from = _units[unit].Position;
        var site = EmergencyRules.ChooseSite(_sites, from, context.Random.NextDouble());
        for (var k = 0; k < 6; k++)
        {
            var goal = site >= 0 && k < 3 ? _sites[site].Where : Around(from, EmergencyRules.SiteMin, EmergencyRules.SiteMax, context.Random);
            if (!_roads.TryRoadPoint(goal, out var on)) continue;
            var text = site >= 0 && k < 3 ? EmergencyRules.SiteText(_sites[site].Kind) : MedicalCall;
            if (Start(unit, on, text, context)) return;
        }
        if (_units[unit].Roaming && _units[unit].State == UnitState.Waiting) _units[unit].State = UnitState.Free;
    }

    private void Dispatch(ServiceKind kind, WorldPos where, TextKey text, SimContext context)
    {
        var unit = Nearest(kind, where);
        if (unit < 0 && !TryRoam(kind, where, context.Random, out unit)) return;
        if (!_roads.TryRoadPoint(where, out var on) || !Start(unit, on, text, context))
        {
            if (_units[unit].Roaming && _units[unit].State == UnitState.Waiting) _units[unit].State = UnitState.Free;
        }
        BuildViews();
    }

    /// <summary>The closest free vehicle of this service within reach, or -1.</summary>
    private int Nearest(ServiceKind kind, WorldPos where)
    {
        var best = -1;
        var bestD = DispatchMetres;
        for (var i = 0; i < _units.Length; i++)
        {
            if (_units[i].Kind != kind || _units[i].State is not (UnitState.Waiting or UnitState.Returning)) continue;
            var d = _units[i].Position.DistanceTo(where);
            if (d < bestD) (best, bestD) = (i, d);
        }
        return best;
    }

    /// <summary>A vehicle that happens to drive around nearby, when no post has one free.</summary>
    private bool TryRoam(ServiceKind kind, WorldPos near, DeterministicRandom random, out int unit)
    {
        for (unit = 0; unit < _units.Length; unit++)
        {
            if (_units[unit].State != UnitState.Free) continue;
            if (!_roads.TryRoadPoint(Around(near, EmergencyRules.SiteMin, 450, random), out var at)) return false;
            _units[unit] = new Unit { Kind = kind, State = UnitState.Waiting, Roaming = true, Home = at, Position = at };
            return true;
        }
        return false;
    }

    private static WorldPos Around(WorldPos centre, double min, double max, DeterministicRandom random)
    {
        var a = random.NextDouble() * Math.PI * 2;
        var d = min + random.NextDouble() * (max - min);
        return centre with { X = centre.X + Math.Cos(a) * d, Y = centre.Y + Math.Sin(a) * d };
    }

    private bool Start(int i, WorldPos target, TextKey text, SimContext context)
    {
        ref var unit = ref _units[i];
        var (before, state) = (unit.Target, unit.State);
        unit.Target = target;
        if (!Plan(i))
        {
            (unit.Target, unit.State) = (before, state);
            return false;
        }
        unit.State = UnitState.Responding;
        unit.Until = context.Tick * Simulation.TickSeconds + EmergencyRules.CallTimeout;
        (unit.Best, unit.Still) = (double.PositiveInfinity, 0);
        context.Publish(new EmergencyCallStarted(i + 1, unit.Kind, target, text));
        return true;
    }

    private const double TurnCircle = 4.5;

    private bool Plan(int i)
    {
        ref var unit = ref _units[i];
        unit.Next = 0;
        unit.Count = _roads.Route(unit.Position, unit.Target, _route.AsSpan(i * RoutePoints, RoutePoints));
        return unit.Count > 0;
    }

    private void Drive(int i, double delta)
    {
        ref var unit = ref _units[i];
        var left = EmergencyRules.Cruise * delta;
        var moved = 0.0;
        while (left > 0 && unit.Next < unit.Count)
        {
            var to = _route[i * RoutePoints + unit.Next];
            var d = unit.Position.DistanceTo(to);
            var last = unit.Next == unit.Count - 1 && unit.Count < RoutePoints;
            if (d <= (last ? left : TurnCircle))
            {
                // near enough to turn in: on to the next point
                if (last)
                {
                    unit.Position = to;
                    left -= d;
                    moved += d;
                }
                unit.Next++;
                // a long way comes in pieces: plan the next one
                if (unit.Next == unit.Count && unit.Count == RoutePoints) Plan(i);
                continue;
            }
            var course = Math.Atan2(to.Y - unit.Position.Y, to.X - unit.Position.X);
            // the last metres go straight at the spot, so nobody circles round it
            var (heading, ahead) = last && d < 2 * TurnCircle ? (course, 1) : Gde.World.Bends.Turn(unit.Heading, course, EmergencyRules.Cruise, TurnCircle, delta);
            unit.Heading = heading;
            var step = Math.Min(left * ahead, d);
            var t = step / d;
            unit.Position = new WorldPos(unit.Position.X + Math.Cos(heading) * step, unit.Position.Y + Math.Sin(heading) * step,
                unit.Position.Height + (to.Height - unit.Position.Height) * t);
            moved += step;
            left = 0;
        }
        unit.Speed = moved / delta;
        unit.Still = unit.Speed < 0.5 ? unit.Still + delta : 0;
    }

    private void BuildViews()
    {
        _viewCount = 0;
        for (var i = 0; i < _units.Length; i++)
        {
            ref var u = ref _units[i];
            if (u.State == UnitState.Free) continue;
            u.Height = Surface?.Invoke(u.Position.X, u.Position.Y, u.Heading, u.Height) ?? u.Height;
            if (u.Height is { } height) u.Position = u.Position with { Height = height };
            _views[_viewCount++] = new(i + 1, u.Kind, u.State, u.Position, u.Heading, u.Speed, u.State == UnitState.Responding, u.Target);
        }
    }

    // Calls are short and start again by themselves: after loading, the posts are full and the sirens off.
    public JsonNode? Save() => null;
}

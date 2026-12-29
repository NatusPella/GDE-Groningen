using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Saving;
using Gde.Vehicles;

namespace Gde.Transit;

/// <summary>
/// The stretches of the water network where others sail for pleasure (game/js/vehicle/boatwater.js): each way once,
/// sailed to the end, a while moored there, and back.
/// </summary>
public sealed class PleasureRoutes
{
    public const double Speed = 3.2, Moored = 90;
    private const double Shortest = 150;
    private readonly List<Route> _stretches = [];

    public PleasureRoutes(string vaarnet)
    {
        var (nodes, edges) = TourBoat.Graph(vaarnet);
        for (var a = 0; a < nodes.Length; a++)
            foreach (var (to, length, points) in edges[a])
            {
                // each way once, and only every third long one has a boat
                if (to <= a || length < Shortest || (a * 31 + to) % 3 != 0) continue;
                _stretches.Add(new Route([nodes[a], .. points, nodes[to]]));
            }
    }

    public int Count => _stretches.Count;
    public double Length(int boat) => _stretches[boat].Length;

    /// <summary>Seconds for one round, out, moored, back and moored.</summary>
    public double Period(int boat) => 2 * (_stretches[boat].Length / Speed + Moored);

    /// <summary>Where a boat is after so many seconds of its own sailing.</summary>
    public (WorldPos At, double Heading) At(int boat, double seconds)
    {
        var route = _stretches[boat];
        var sail = route.Length / Speed;
        var t = seconds % Period(boat);
        var back = t >= sail + Moored;
        if (back) t -= sail + Moored;
        var far = Math.Min(t, sail) * Speed;
        var (at, heading) = route.At(back ? route.Length - far : far, 9);
        return (at, back ? heading + Math.PI : heading);
    }
}

/// <summary>
/// Real boats on those stretches near the players: seen by everybody, waiting when something lies ahead, and free to
/// step into, after which they are the player's own.
/// </summary>
public sealed class PleasureBoatSystem(VehicleSystem vehicles, PleasureRoutes routes) : ISystem
{
    private const double Appear = 300, Gone = 450, Ahead = 16, Beside = 6, Look = 1;
    private const int Most = 8;
    private static readonly string[] Models = ["kajuitboot", "speedboot", "roeiboot", "zeilboot", "rubberboot"];

    private sealed class Sailor
    {
        public required int Route;
        public required EntityId Boat;
        public double Clock;
        // once somebody has been aboard it sails by itself no more
        public bool Taken;
    }

    private readonly List<Sailor> _sailors = [];
    // boats of a saved game that nobody took: they were only passing
    private readonly List<EntityId> _orphans = [];
    private double _look;

    public string Key => "pleasure";

    public JsonNode Save() => new JsonObject { ["boats"] = new JsonArray([.. _orphans.Concat(_sailors.Where(s => !s.Taken).Select(s => s.Boat)).Select(id => (JsonNode)id.Value)]) };

    public void Load(JsonNode data)
    {
        _sailors.Clear();
        _orphans.Clear();
        if (data["boats"] is JsonArray ids)
            foreach (var id in ids) _orphans.Add(new EntityId(id!.GetValue<long>()));
    }

    public void Tick(SimContext context)
    {
        foreach (var id in _orphans) vehicles.Remove(id);
        _orphans.Clear();
        for (var i = _sailors.Count - 1; i >= 0; i--)
        {
            var s = _sailors[i];
            if (vehicles.Find(s.Boat) is not { } v)
            {
                _sailors.RemoveAt(i);
                continue;
            }
            var aboard = Array.Exists(v.Occupants, o => o is not null);
            s.Taken |= aboard;
            if (!aboard && !Close(context, v.X, v.Y, Gone))
            {
                vehicles.Remove(s.Boat);
                _sailors.RemoveAt(i);
                continue;
            }
            if (s.Taken) continue;
            var (at, heading) = routes.At(s.Route, s.Clock + context.Delta);
            // wait for whoever lies ahead
            if (Blocked(v, context)) continue;
            s.Clock += context.Delta;
            (v.X, v.Y, v.Heading, v.Speed) = (at.X, at.Y, heading, 0);
        }
        if ((_look -= context.Delta) > 0) return;
        _look = Look;
        var now = context.Tick * Simulation.TickSeconds;
        for (var route = 0; route < routes.Count && _sailors.Count < Most; route++)
        {
            // a plain loop: a lambda on the loop variable would allocate for every stretch of water
            if (HasBoat(route)) continue;
            var clock = (now + route * 97.0) % routes.Period(route);
            var (at, heading) = routes.At(route, clock);
            // not out of nothing right beside somebody
            if (!Close(context, at.X, at.Y, Appear) || Close(context, at.X, at.Y, 40)) continue;
            var boat = vehicles.Spawn(Models[route % Models.Length], at.X, at.Y, heading, foreign: true);
            boat.Street = false;
            _sailors.Add(new Sailor { Route = route, Boat = boat.Id, Clock = clock });
        }
    }

    private bool HasBoat(int route)
    {
        foreach (var sailor in _sailors)
            if (sailor.Route == route) return true;
        return false;
    }

    private static bool Close(SimContext context, double x, double y, double reach)
    {
        // by index: asked for every stretch of water, and a foreach would box an enumerator each time
        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
            if (players[i] is var p && p.Connected && (p.Position.X - x) * (p.Position.X - x) + (p.Position.Y - y) * (p.Position.Y - y) < reach * reach)
                return true;
        return false;
    }

    private bool Blocked(Vehicle boat, SimContext context)
    {
        double cos = Math.Cos(boat.Heading), sin = Math.Sin(boat.Heading);
        foreach (var other in vehicles.Vehicles)
        {
            if (other == boat || other.Spec.Family != VehicleFamily.Boat) continue;
            double dx = other.X - boat.X, dy = other.Y - boat.Y, ahead = dx * cos + dy * sin;
            if (ahead > 0 && ahead < Ahead && Math.Abs(dy * cos - dx * sin) < Beside) return true;
        }
        return false;
    }
}

using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Game.Map;

public sealed record SetWaypoint(PlayerId Player, double X, double Y) : ICommand;

public sealed record ClearWaypoint(PlayerId Player) : ICommand;

public sealed record WaypointReached(PlayerId Player) : IEvent;

/// <summary>Sent by the client that sees its player arrive.</summary>
public sealed record ArriveAtWaypoint(PlayerId Player) : ICommand;

/// <summary>One waypoint per player, saved; it survives leaving and joining again.</summary>
public sealed class MapSystem : ISystem
{
    private readonly Dictionary<PlayerId, WorldPos> _waypoints = [];

    public string Key => "map";

    public WorldPos? Waypoint(PlayerId player) => _waypoints.TryGetValue(player, out var at) ? at : null;

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case SetWaypoint set:
                _waypoints[set.Player] = new WorldPos(set.X, set.Y);
                break;
            case ClearWaypoint clear:
                _waypoints.Remove(clear.Player);
                break;
            case ArriveAtWaypoint arrive:
                if (_waypoints.Remove(arrive.Player)) context.Publish(new WaypointReached(arrive.Player));
                break;
        }
    }

    public void Tick(SimContext context) { }

    public JsonNode Save()
    {
        var data = new JsonObject();
        foreach (var (player, at) in _waypoints) data[player.Value.ToString()] = new JsonArray(at.X, at.Y);
        return data;
    }

    public void Load(JsonNode data)
    {
        _waypoints.Clear();
        foreach (var (player, at) in data.AsObject())
            _waypoints[new PlayerId(int.Parse(player))] = new WorldPos(at![0]!.GetValue<double>(), at[1]!.GetValue<double>());
    }
}

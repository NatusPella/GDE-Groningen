using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Vehicles;

namespace Gde.Game.Multiplayer;

/// <summary>
/// What the simulation needs once others can join: a place and a car for a newcomer, the progress they bring, and
/// traffic offences of every driver. Add it after all other systems.
/// </summary>
// runs while the world waits: somebody who joins then brings the own progress all the same
internal sealed class HostRules : ISystem, IRunsWhileHeld
{
    private readonly GameSession _session;
    private readonly List<PlayerId> _newcomers = [];
    private readonly HashSet<PlayerId> _fresh = [];
    private readonly SortedSet<int> _brought = [];

    // how long a newcomer's story waits for the own progress before it starts from nothing
    private const double WaitSeconds = 10;
    private readonly Dictionary<PlayerId, long> _since = [];

    public HostRules(GameSession session)
    {
        _session = session;
        session.Story.Waits = Waiting;
    }

    private bool Waiting(PlayerId player)
    {
        if (!Hosting || player == Local || _brought.Contains(player.Value)) return false;
        var now = _session.Simulation.TickCount;
        _since.TryAdd(player, now);
        return (now - _since[player]) * Simulation.TickSeconds < WaitSeconds;
    }

    public string Key => "multiplayer.rules";

    /// <summary>
    /// The save sections guests get: not the streets (they come with the snapshots), not an imported game (its
    /// owner's alone) and not a server's room code and seats.
    /// </summary>
    public static bool Shared(string key) =>
        key is not ("traffic" or "pedestrians" or "imported") && !key.StartsWith("server.", StringComparison.Ordinal);

    /// <summary>Set while this side runs the simulation for others.</summary>
    public bool Hosting { get; set; }

    /// <summary>The player on this machine, whose offences Main already reports.</summary>
    public PlayerId Local { get; set; }

    /// <summary>Whose seat holds their own progress: it travels with the shared save, so the guest sees when.</summary>
    public void Settled(PlayerId player) => _brought.Add(player.Value);

    public void Handle(ICommand command, SimContext context)
    {
        if (!Hosting || command is not BringOwnCommand bring) return;
        // only into a new seat, once: a seat that was taken back holds what happened in this session
        if (_fresh.Remove(bring.Player) && !_brought.Contains(bring.Player.Value))
            Carried.Unpack(bring.Pack, bring.Player, _session.PersonalSystems);
        Settled(bring.Player);
    }

    public JsonNode? Save()
    {
        if (_brought.Count == 0 && _fresh.Count == 0) return null;
        var data = new JsonObject { [Brought] = new JsonArray([.. _brought.Select(id => (JsonNode)id)]) };
        // a newcomer whose progress is still on its way keeps that right when the group loads a game meanwhile
        if (_fresh.Count > 0) data[Fresh] = new JsonArray([.. _fresh.Select(id => id.Value).Order().Select(id => (JsonNode)id)]);
        return data;
    }

    public void Load(JsonNode data)
    {
        foreach (var id in data[Brought] as JsonArray ?? []) _brought.Add(id!.GetValue<int>());
        foreach (var id in data[Fresh] as JsonArray ?? []) _fresh.Add(new PlayerId(id!.GetValue<int>()));
    }

    private const string Fresh = "fresh";

    public void Reset()
    {
        _brought.Clear();
        _fresh.Clear();
        _since.Clear();
    }

    public const string Brought = "brought";

    public void Tick(SimContext context)
    {
        if (!Hosting) return;
        for (var i = _newcomers.Count - 1; i >= 0; i--)
            if (TryPlace(_newcomers[i], context)) _newcomers.RemoveAt(i);
    }

    public void On(IEvent happened, SimContext context)
    {
        if (!Hosting) return;
        switch (happened)
        {
            case Gde.Net.PlayerVotedOut gone:
                _session.Groups.Forget(gone.Player);
                break;
            case PlayerJoined joined when context.Find(joined.Player) is { Position: var at } && at == default:
                _newcomers.Add(joined.Player);
                _fresh.Add(joined.Player);
                break;
            case VehicleImpact hit when hit.Strength > 0.35 && _session.Vehicles.Find(hit.Vehicle)?.Driver is { } driver && driver != Local:
                context.Publish(new CrimeCommitted(driver, CrimeKind.Collision, hit.Where));
                break;
        }
    }

    private bool TryPlace(PlayerId id, SimContext context)
    {
        if (context.Find(id) is not { } player || player.Position != default) return true;
        foreach (var other in context.Players)
        {
            if (other.Id == id || !other.Connected || other.Position == default) continue;
            var at = other.Position;
            player.Position = new WorldPos(at.X + 2.5, at.Y + 1.5 * (id.Value % 5), at.Height);
            player.Heading = other.Heading;
            _session.Vehicles.Spawn("mug", player.Position.X + 2.5, player.Position.Y, other.Heading, lent: true);
            return true;
        }
        return false;
    }
}

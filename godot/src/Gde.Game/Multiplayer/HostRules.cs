using Gde.Core;
using Gde.Vehicles;

namespace Gde.Game.Multiplayer;

/// <summary>
/// What the simulation needs once others can join: a place and a car for a newcomer, traffic offences of every
/// driver, and parked traffic as obstacles (normally refreshed by GameSession.Step, which a host does not call).
/// Add it after all other systems.
/// </summary>
internal sealed class HostRules : ISystem
{
    private readonly GameSession _session;
    private readonly List<PlayerId> _newcomers = [];
    private readonly WorldPos[] _cars = new WorldPos[512];
    private int _carCount;

    public HostRules(GameSession session) => _session = session;

    public string Key => "multiplayer.rules";

    /// <summary>Set while this side runs the simulation for others.</summary>
    public bool Hosting { get; set; }

    /// <summary>The player on this machine, whose offences Main already reports.</summary>
    public PlayerId Local { get; set; }

    public void Tick(SimContext context)
    {
        if (!Hosting) return;
        _carCount = 0;
        foreach (var car in _session.Traffic.Vehicles)
            if (_carCount < _cars.Length) _cars[_carCount++] = car.Position;
        for (var i = _newcomers.Count - 1; i >= 0; i--)
            if (TryPlace(_newcomers[i], context)) _newcomers.RemoveAt(i);
    }

    public void TakeOverCars() => _session.World.Cars(() => _cars.AsSpan(0, _carCount));

    public void On(IEvent happened, SimContext context)
    {
        if (!Hosting) return;
        switch (happened)
        {
            case PlayerJoined joined when context.Find(joined.Player) is { Position: var at } && at == default:
                _newcomers.Add(joined.Player);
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
            _session.Vehicles.Spawn("mug", player.Position.X + 2.5, player.Position.Y, other.Heading);
            return true;
        }
        return false;
    }
}

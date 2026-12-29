using Gde.Core;
using Gde.Interiors;

namespace Gde.Game.Multiplayer;

/// <summary>
/// The door of a building opens for a guest at once. Until the host has had time to answer, the guest's own word
/// about where it is stands; after that the host's does, so a refused door puts the guest back.
/// </summary>
public sealed class DoorPrediction
{
    // a way there and back and a snapshot take this long on a bad line at most; not sooner is the host believed
    private const double Settle = 0.75, GiveUp = 2;

    private long _building;
    private int _flat;
    private double _since;

    public bool Pending { get; private set; }

    /// <summary>Takes a command of this guest; true when it is one that changes where it is.</summary>
    public bool Note(ICommand command, IReadOnlyList<IndoorState> shown, double now)
    {
        var (building, flat) = (Pending ? _building : 0, Pending ? _flat : 0);
        if (!Pending)
            foreach (var state in shown)
                if (state.Player == command.Player) (building, flat) = (state.Building, state.Flat);
        switch (command)
        {
            case EnterBuilding enter: (building, flat) = (enter.Building, 0); break;
            case LeaveBuilding: (building, flat) = (0, 0); break;
            case EnterFlat enter when building != 0: flat = enter.Flat; break;
            case LeaveFlat when building != 0: flat = 0; break;
            default: return false;
        }
        (_building, _flat, _since, Pending) = (building, flat, now, true);
        return true;
    }

    /// <summary>The host said no.</summary>
    public void Refuse() => Pending = false;

    /// <summary>Lays what the guest did over what the host last said about it.</summary>
    public void Apply(List<IndoorState> indoors, PlayerId me, double now)
    {
        if (!Pending) return;
        var at = -1;
        for (var i = 0; i < indoors.Count; i++)
            if (indoors[i].Player == me) at = i;
        var same = at < 0 ? _building == 0 : indoors[at].Building == _building && indoors[at].Flat == _flat;
        var age = now - _since;
        if (age >= GiveUp || same && age >= Settle) Pending = false;
        if (!Pending || same) return;
        if (at >= 0) indoors.RemoveAt(at);
        if (_building != 0) indoors.Add(new IndoorState(me, _building, _flat, false));
    }
}

/// <summary>
/// The seat a guest just asked for, so the door of the car swings before the host has answered. Only what is
/// drawn goes by it; who sits where stays the host's word.
/// </summary>
public sealed class SeatPrediction
{
    private const double GiveUp = 1.5;
    private double _since;

    public EntityId? Vehicle { get; private set; }

    public void Enter(EntityId vehicle, double now) => (Vehicle, _since) = (vehicle, now);

    public void Refuse() => Vehicle = null;

    /// <summary>The vehicle to show this guest getting into, while the host has not put it in one.</summary>
    public EntityId? Waiting(bool seated, double now)
    {
        if (seated || now - _since >= GiveUp) Vehicle = null;
        return Vehicle;
    }
}

/// <summary>
/// What a guest heard at once must not be heard again when the host tells the same: every predicted event
/// swallows one of the host's.
/// </summary>
public sealed class EventEcho
{
    private const double Window = 2;
    private readonly List<(Type Kind, long Id, double At)> _heard = [];

    public void Predicted(IEvent happened, double now)
    {
        if (Key(happened) is { } key) _heard.Add((happened.GetType(), key, now));
    }

    /// <summary>True when this event of the host was already shown.</summary>
    public bool Swallow(IEvent happened, double now)
    {
        _heard.RemoveAll(h => now - h.At > Window);
        if (Key(happened) is not { } key) return false;
        var at = _heard.FindIndex(h => h.Kind == happened.GetType() && h.Id == key);
        if (at < 0) return false;
        _heard.RemoveAt(at);
        return true;
    }

    private static long? Key(IEvent happened) => happened switch
    {
        Gde.Vehicles.VehicleImpact e => e.Vehicle.Value,
        BuildingEntered e => e.Building ^ (long)e.Player.Value << 48,
        BuildingLeft e => e.Building ^ (long)e.Player.Value << 48,
        _ => null,
    };
}

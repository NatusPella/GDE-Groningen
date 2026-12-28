using Gde.Core;
using Gde.Game.VehicleModels;
using Gde.Vehicles;
using Godot;

namespace Gde.Game;

/// <summary>Getting in and out on screen (#1533): what everybody sits in, and the own chain.</summary>
public partial class Main
{
    private VehicleDoorView? _boarding;

    private VehicleDoorView Boarders
    {
        get
        {
            if (_boarding is null) AddChild(_boarding = new VehicleDoorView());
            return _boarding;
        }
    }

    private (BoardVehicle Vehicle, int Seat)? SeatOf(PlayerId player)
    {
        if (!Guest)
            return _session.Vehicles.VehicleOf(player) is { } v
                ? (new BoardVehicle(v.Id.Value, v.Spec, v.Position, v.Heading, v.Speed), v.SeatOf(player)) : null;
        return _lan!.Guest!.TryGetVehicleOf(player, out var seen)
            ? (new BoardVehicle(seen.Id.Value, _session.VehicleCatalog[seen.Spec], seen.Position, seen.Heading, seen.Speed), seen.Seat) : null;
    }

    // no pulling away while somebody is still getting in by a door
    private double DoorsShut(long vehicle, double throttle, double speed) =>
        _options.BoardAnimation && Math.Abs(speed) <= Boarding.GrabSpeed && Boarders.Watch.Holds(vehicle, Time.GetTicksMsec() / 1000.0) ? 0 : throttle;

    private BoardPose? OwnBoarding()
    {
        var now = Time.GetTicksMsec() / 1000.0;
        var seat = SeatOf(Me);
        Boarders.Watch.Observe(Me.Value, seat?.Vehicle, seat?.Seat ?? 0, new WorldPos(_walkX, _walkY, _walkZ), now);
        return _options.BoardAnimation && Boarders.Watch.TryPose(Me.Value, now, out var pose) ? pose : null;
    }
}

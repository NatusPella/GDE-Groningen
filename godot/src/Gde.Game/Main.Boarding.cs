using Gde.Core;
using Gde.Game.Multiplayer;
using Gde.Game.VehicleModels;
using Gde.Police;
using Gde.Traffic;
using Gde.Vehicles;
using Godot;

namespace Gde.Game;

/// <summary>Getting in and out on screen (#1533): what everybody sits in, and the own chain.</summary>
public partial class Main
{
    private VehicleDoorView? _boarding;
    private CrewDoors? _crewDoors;

    private CrewDoors Crew
    {
        get
        {
            if (_crewDoors is null) AddChild(_crewDoors = new CrewDoors());
            return _crewDoors;
        }
    }

    /// <summary>The cars officers and angry drivers get out of, before <see cref="FillActors"/> draws them.</summary>
    private void CrewCars()
    {
        Crew.Begin(_session.Simulation.TickCount * Simulation.TickSeconds, _originX, _originY);
        for (var i = 0; i < _session.Police.UnitSlots; i++)
            if (_session.Police.TryGetUnit(i, out var unit) && !unit.Down
                && unit.Kind is PoliceUnitKind.Patrol or PoliceUnitKind.Interceptor or PoliceUnitKind.Roadblock)
                Crew.Car(PoliceFleet + unit.Id, _session.VehicleCatalog[Models.PoliceModel(unit.Id)],
                    OnRoad(unit.Position, unit.Heading), unit.Heading, PolicePaint);
        foreach (var rage in _session.Rage.Rages)
            foreach (var v in _session.Traffic.Vehicles)
                if (v.Id == rage.Car)
                {
                    var paint = TrafficLooks.Of(false, v.Variant).Paint;
                    var spec = _session.VehicleCatalog[TrafficRigs.Of(v.Variant).Model];
                    Crew.Car(v.Id, spec, Grounded(v.Position), v.Heading, paint > 0 ? Models.PaintColor(paint) : Models.DefaultPaint(spec));
                }
    }

    private bool CrewOut(long person, long car, WorldPos at, out BoardPose pose)
    {
        pose = default;
        return _options.BoardAnimation && Crew.Out(person, car, at, out pose);
    }

    private void CrewFigure(long person, in BoardPose pose, int seed)
    {
        var (action, speed) = VehicleDoorView.ActionOf(pose);
        _people.Set(person, Grounded(pose.At), pose.Heading, speed, seed, action: action);
        _people.Limbs(person, pose.Body);
    }

    private void CrewLeaving()
    {
        if (!_options.BoardAnimation) return;
        foreach (var (person, pose) in Crew.Leaving())
        {
            var officer = person < ExtraPeopleSection.AngryDrivers;
            CrewFigure(person, pose, officer ? (int)(person - PoliceFoot) : (int)pose.Vehicle.Id);
            if (officer) _people.Police(person);
        }
    }

    private VehicleDoorView Boarders
    {
        get
        {
            if (_boarding is null)
            {
                AddChild(_boarding = new VehicleDoorView());
                _boarding.Watch.Blocked = (vehicle, spot) => _session.Vehicles.Blocked(vehicle, spot);
                _boarding.Watch.Where = VehicleAt;
                _boarding.Watch.Standing = id => _session.Cabin?.Of(new PlayerId((int)id)) is { Standing: true } up ? (up.X, up.Z) : null;
            }
            return _boarding;
        }
    }

    // the simulation says height 0 for a vehicle on the ground: poses, doors and seats need where it is drawn
    private (BoardVehicle Vehicle, int Seat)? SeatOf(PlayerId player)
    {
        if (!Guest)
            return _session.Vehicles.VehicleOf(player) is { } v
                ? (new BoardVehicle(v.Id.Value, v.Spec, Grounded(v.Position), v.Heading, v.Speed) { Sunk = v.Sink != SinkPhase.None, Panels = Boarded(v.Spec, VehiclePanels.Code(v, _session.Simulation.Players)) }, v.SeatOf(player)) : null;
        var seated = _lan!.Guest!.TryGetVehicleOf(player, out var seen);
        // the own door swings as soon as it was asked for
        if (player == Me && _lan.Mirror!.Boarding(seated) is { } asked) seated = _lan.Guest.TryGetVehicle(asked, out seen);
        return seated
            ? (new BoardVehicle(seen.Id.Value, _session.VehicleCatalog[seen.Spec], Grounded(seen.Position), seen.Heading, seen.Speed) { Panels = Boarded(_session.VehicleCatalog[seen.Spec], _lan.Guest.PanelsOf(seen.Id.Value)) }, seen.Seat) : null;
    }

    private static int Boarded(VehicleSpec spec, int panels) => VehicleModels.DoorShapes.Boarded(VehicleModels.Models.Doors(spec), panels);

    private WorldPos? VehicleAt(long id)
    {
        var key = new EntityId(id);
        if (!Guest) return _session.Vehicles.Find(key)?.Position;
        return _lan!.Guest!.TryGetVehicle(key, out var seen) ? seen.Position : null;
    }

    // no pulling away while somebody is still getting in by a door; a foot on the pedal hurries them along
    private double DoorsShut(long vehicle, double throttle, double speed)
    {
        var now = Time.GetTicksMsec() / 1000.0;
        if (!_options.BoardAnimation || Math.Abs(speed) > Boarding.GrabSpeed || !Boarders.Watch.Holds(vehicle, now)) return throttle;
        if (throttle != 0) Boarders.Watch.Hurry(Me.Value, now);
        return 0;
    }

    private BoardPose? OwnBoarding()
    {
        var now = Time.GetTicksMsec() / 1000.0;
        var seat = SeatOf(Me);
        Boarders.Watch.Observe(Me.Value, seat?.Vehicle, seat?.Seat ?? 0, new WorldPos(_walkX, _walkY, _walkZ), now);
        return _options.BoardAnimation && Boarders.Watch.TryPose(Me.Value, now, out var pose) ? pose : null;
    }
}

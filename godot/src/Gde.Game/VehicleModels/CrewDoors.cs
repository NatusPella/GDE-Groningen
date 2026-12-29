using Gde.Core;
using Gde.Vehicles;
using Godot;

namespace Gde.Game.VehicleModels;

/// <summary>Officers and drivers getting out of and into their cars (#1533): the doors, and who is between seat and street.</summary>
public sealed partial class CrewDoors : Node3D
{
    private readonly CrewBoarding _crew = new();
    private readonly VehicleDoorView _doors = new();
    private readonly Dictionary<long, Color> _paint = [];
    private readonly List<(long Id, BoardPose Pose)> _leaving = [];
    private readonly List<long> _done = [];
    private double _now, _originX, _originY;

    public CrewDoors() => AddChild(_doors);

    public void Begin(double now, double originX, double originY)
    {
        (_now, _originX, _originY) = (now, originX, originY);
        _paint.Clear();
        _crew.Begin();
    }

    public void Car(long id, VehicleSpec spec, WorldPos grounded, double heading, Color paint)
    {
        _paint[id] = paint;
        _crew.Car(id, spec, grounded, heading, _now);
    }

    /// <summary>Somebody of a car on foot; true while they are getting out and belong at the pose.</summary>
    public bool Out(long person, long car, WorldPos at, out BoardPose pose)
    {
        var chain = _crew.Seen(person, car, at, _now, out pose);
        if (chain) Show(person, pose);
        else _doors.Drop(person);
        return chain;
    }

    /// <summary>After everybody: those who get in, to be drawn although they are gone from the world.</summary>
    public List<(long Id, BoardPose Pose)> Leaving()
    {
        _crew.Leaving(_now, _leaving, _done);
        foreach (var id in _done) _doors.Drop(id);
        foreach (var (id, pose) in _leaving) Show(id, pose);
        return _leaving;
    }

    private void Show(long person, in BoardPose pose) =>
        _doors.Draw(person, pose, _paint.GetValueOrDefault(pose.Vehicle.Id, Colors.White), _originX, _originY);
}

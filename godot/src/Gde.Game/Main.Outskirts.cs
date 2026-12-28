using Gde.Core;
using Godot;

namespace Gde.Game;

/// <summary>
/// The first time out of the city the camera looks out over the open land for a moment (cinematics.js). It only starts
/// at a calm moment (cutgates.js): not in an activity, not wanted, not in the air or on a train, not at speed. Only the
/// own picture turns; the world goes on for everybody.
/// </summary>
public partial class Main
{
    private const double OutskirtsSeconds = 8, OutskirtsMargin = 300, OutskirtsSpeed = 6;
    private double _outskirtsLeft;
    private bool _wasInCity, _outskirtsSeen;

    private void WatchOutskirts()
    {
        var here = new WorldPos(FocusX, FocusY);
        _wasInCity |= Gde.Services.Places.InCity(here);
        if (_outskirtsSeen || !_wasInCity || here.DistanceTo(Gde.Services.Places.CityCentre) < Gde.Services.Places.CityRadius + OutskirtsMargin) return;
        var calm = _session.Police.Status(Me).Stars == 0 && !_session.Activities.IsBusy(Me) && !OnTrain && !OnBus && !OnJourney
            && !(_driving && MyVehicle?.Spec.Family is Gde.Vehicles.VehicleFamily.Plane or Gde.Vehicles.VehicleFamily.Helicopter) && Math.Abs(_driving ? _speed : _walkSpeed) <= OutskirtsSpeed;
        if (!calm) return;
        (_outskirtsSeen, _outskirtsLeft) = (true, OutskirtsSeconds);
        _notices?.Say(T("ui.outskirts"));
    }

    /// <summary>Takes the camera while the land is shown: up and out, looking away from the city.</summary>
    private bool OutskirtsCamera(double delta)
    {
        if (_outskirtsLeft <= 0) return false;
        _outskirtsLeft -= delta;
        var t = (float)(1 - _outskirtsLeft / OutskirtsSeconds);
        var rise = Mathf.Sin(t * Mathf.Pi);
        var body = _driving ? _car.Position : _walker.Position;
        var out_ = new Vector2((float)(FocusX - Gde.Services.Places.CityCentre.X), (float)(FocusY - Gde.Services.Places.CityCentre.Y)).Normalized();
        var side = new Vector2(-out_.Y, out_.X);
        var eye = body + new Vector3(-out_.X, 0, -out_.Y) * (8 - 10 * rise) + new Vector3(side.X, 0, side.Y) * (rise * 18) + Vector3.Up * (5 + 40 * rise);
        _camera.Fov = 60;
        _camera.Position = eye;
        _camera.LookAt(body + new Vector3(out_.X, 0, out_.Y) * (20 + 250 * rise) + Vector3.Up);
        if (_outskirtsLeft <= 0) _snapCamera = true;
        return true;
    }
}

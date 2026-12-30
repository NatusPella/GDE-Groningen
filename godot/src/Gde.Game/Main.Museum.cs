using Gde.Core;
using Gde.Interiors;
using Gde.Vehicles;
using Godot;

namespace Gde.Game;

/// <summary>
/// The local player on the floors of the museum (MuseumInside): the spiral stair, the rooms under water and the room in
/// the tower. Position and height go to the others like any step; the rooms are the same for everyone, and nothing is
/// asked of the host. The raid of the story keeps its own player on the deck.
/// </summary>
public partial class Main
{
    private double _museumFloor;

    // the height of the deck, as the halls put their floor on it
    private double MuseumFoot => _session.World.GroundHeight(MuseumInside.Entrance.X, MuseumInside.Entrance.Y) + 0.03;

    private static bool NearMuseum(double x, double y) =>
        Math.Abs(x - MuseumInside.Stair.X) < 90 && Math.Abs(y - MuseumInside.Stair.Y) < 30;

    /// <summary>One frame of walking where the museum decides; false leaves it to the other rules.</summary>
    private bool MuseumWalk(double delta, double dx, double dy, bool jump, bool crouch, double angle, double pace)
    {
        if (!NearMuseum(_walkX, _walkY)) return false;
        var foot = MuseumFoot;
        var z = _walkZ - foot;
        // the floor of the ground under the deck may differ a little from where the walker was put down
        if (Math.Abs(z) < 0.3) z = 0;
        var open = !(_session.StoryWorld.Heist?.Running(Me) ?? false);
        if (MuseumInside.Step(_walkX, _walkY, z, dx, dy, open) is not { } step) return false;
        (_walkX, _walkY, _walkZ) = (step.X, step.Y, foot + step.Z);
        if (jump) _stance.Jump();
        _stance.Step(delta, crouch);
        if (pace > 0) Face(angle, pace);
        _bodyStale = true;
        return true;
    }

    // every frame: what is above and below the deck is indoors, and the floor arrived at is named
    private void UpdateMuseum()
    {
        var z = !_driving && NearMuseum(_walkX, _walkY) ? _walkZ - MuseumFoot : 0;
        var away = MuseumInside.Away(_walkX, _walkY, z);
        if (_interiors is not null) _interiors.MuseumStorey = !away || Math.Abs(z) < 0.5 ? 0 : Math.Sign(z);
        if (away) _atmosphere.Sheltered = true;
        var floor = away ? _museumFloor : 0;
        if (away && Math.Abs(z - MuseumInside.Floor(z)) < 0.05) floor = MuseumInside.Floor(z);
        if (floor != _museumFloor)
            _hud?.SayText(T(floor < 0 ? "landmarks.museum.under" : floor > 0 ? "landmarks.museum.tower" : "landmarks.museum.deck"));
        _museumFloor = floor;
    }

    private bool UnderMuseumRoof => !_driving && NearMuseum(_walkX, _walkY) && MuseumInside.Away(_walkX, _walkY, _walkZ - MuseumFoot);

    // above and below the deck the camera stays in the room
    private bool MuseumCamera()
    {
        if (!UnderMuseumRoof) return false;
        var foot = MuseumFoot;
        var z = _walkZ - foot;
        var at = MuseumInside.Camera(_walkX, _walkY, z, ViewYaw, 3.5 * _options.CameraDistance);
        _camera.Position = Scene(at.X, at.Y, foot + at.Z);
        var look = Scene(_walkX, _walkY, _walkZ + 1.2 + _stance.Height);
        if (look.DistanceSquaredTo(_camera.Position) > 0.05f) _camera.LookAt(look);
        _camera.Fov = Math.Max(_fov, 70);
        return true;
    }

    // --open=museum:u;v;level@s stands the player in the museum (metres from the stair), for tests and pictures
    private void MuseumStand(string spot)
    {
        var parts = spot.Split(';');
        var invariant = System.Globalization.CultureInfo.InvariantCulture;
        (_walkX, _walkY) = MuseumInside.At(double.Parse(parts[0], invariant), double.Parse(parts[1], invariant));
        (_walkZ, _driving, _bodyStale) = (MuseumFoot + int.Parse(parts[2], invariant) * MuseumInside.Storey, false, true);
        Send(new MoveCommand(Me, Focus with { Height = _walkZ }, Math.PI / 2 - _heading));
    }
}

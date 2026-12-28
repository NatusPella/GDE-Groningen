using Godot;

namespace Gde.Game;

public partial class Main
{
    private double _rideTime, _rideShotAt;
    private int _rideShot = -1;
    private Vector3 _rideDirection = Vector3.Back;
    private (double X, double Y, double Z) _ridePost, _rideWas;

    /// <summary>
    /// Riding along is a short film of its own (game/js/meerijden.js): leaving from beside the road, a look from the
    /// window side, one from above, and the vehicle coming up to where one gets off.
    /// </summary>
    private bool RideShots(double delta)
    {
        if (!OnJourney || Ui.UiTheme.Calm)
        {
            (_rideTime, _rideShot) = (0, -1);
            return false;
        }
        var body = _driving ? _car.Position : _walker.Position;
        var now = (X: body.X + _originX, Y: (double)body.Y, Z: body.Z + _originY);
        if (_rideShot >= 0)
        {
            var moved = new Vector3((float)(now.X - _rideWas.X), 0, (float)(now.Z - _rideWas.Z));
            if (moved.Length() is > 0.05f and < 20) _rideDirection = _rideDirection.Slerp(moved.Normalized(), (float)Math.Min(1, delta * 3)).Normalized();
        }
        _rideWas = now;
        _rideTime += delta;
        var shot = _rideTime < 4 ? 0 : _rideTime < 9 ? 1 : _rideTime < 13 ? 2 : 3;
        var side = _rideDirection.Cross(Vector3.Up).Normalized();
        Vector3 Scened((double X, double Y, double Z) p) => new((float)(p.X - _originX), (float)p.Y, (float)(p.Z - _originY));
        // the two standing shots are set up once, and again when the skipped middle of the way left them behind
        if (shot is 0 or 3 && (shot != _rideShot || Scened(_ridePost).DistanceTo(body) > 90 || _rideTime - _rideShotAt > 6))
        {
            var post = body + side * 7 + _rideDirection * (shot == 0 ? 2 : 35) + Vector3.Up * 2.2f;
            (_ridePost, _rideShotAt) = ((post.X + _originX, post.Y, post.Z + _originY), _rideTime);
        }
        _rideShot = shot;
        var look = body + Vector3.Up * 1.4f;
        var at = shot switch
        {
            1 => body + side * 6.5f - _rideDirection * 1.5f + Vector3.Up * 1.8f,
            2 => body - _rideDirection * 16 + Vector3.Up * 11,
            _ => Scened(_ridePost),
        };
        _camera.Fov = shot == 1 ? 55 : _fov;
        _camera.Position = Unblocked(look, at);
        if (_camera.Position.DistanceTo(look) > 0.5f) _camera.LookAt(look);
        return true;
    }
}

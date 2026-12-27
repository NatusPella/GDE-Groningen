using Gde.Activities;
using Godot;

namespace Gde.Game;

public partial class Main
{
    // what stands in the picture is judged by the game that runs the world: a guest sends the same command
    private void Photograph(Camera3D camera, float aspect)
    {
        var forward = -camera.GlobalBasis.Z;
        // a picture of the sky or of your own feet shows no landmark
        if (Mathf.Abs(forward.Y) > 0.8f) return;
        var wide = 2 * Mathf.Atan(Mathf.Tan(Mathf.DegToRad(camera.Fov) / 2) * aspect);
        var at = camera.GlobalPosition;
        Send(new PhotoTaken(Me, at.X + _originX, at.Z + _originY, Mathf.Atan2(forward.Z, forward.X), wide));
    }
}

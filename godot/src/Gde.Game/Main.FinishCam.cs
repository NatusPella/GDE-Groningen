using Gde.Activities;
using Gde.Core;
using Gde.Story;
using Godot;

namespace Gde.Game;

/// <summary>
/// The finish of a race or a checkpoint mission of the first act gets a picture of its own (cinetemplates.js,
/// akte1_plan.js): for a few seconds the camera stands beside the line and follows you through. Only for the player
/// whose finish it is; nothing stops, so others and the world go on.
/// </summary>
public partial class Main
{
    private const double FinishSeconds = 3.6;
    private static readonly string[] FinishSteps = ["M01", "M05"];
    private double _finishLeft;
    private Vector2 _finishLine, _finishWay;

    private void FinishCamOn(IEvent happened)
    {
        var raced = happened switch
        {
            ActivityFinished e => e.Player == Me && e.Place is > 0 and <= 3 && _driving,
            StepCompleted e => e.Player == Me && FinishSteps.Contains(e.Step),
            _ => false,
        };
        if (!raced || Ui.UiTheme.Calm) return;
        _finishLeft = FinishSeconds;
        (_finishWay, _finishLine) = (new Vector2((float)Math.Cos(_heading), (float)Math.Sin(_heading)), new Vector2((float)FocusX, (float)FocusY));
    }

    /// <summary>Takes the camera while the finish is shown.</summary>
    private bool FinishCamera(double delta)
    {
        if (_finishLeft <= 0) return false;
        _finishLeft -= delta;
        var t = (float)(FinishSeconds - _finishLeft);
        var body = _driving ? _car.Position : _walker.Position;
        var side = new Vector2(-_finishWay.Y, _finishWay.X);
        var at = _finishLine + _finishWay * (7 + t * 0.5f) + side * 7.5f;
        var eye = Scene(at.X, at.Y, body.Y + 1.5);
        _camera.Fov = Math.Clamp(52 - t * 2, 38, 52);
        _camera.Position = Unblocked(body + Vector3.Up * 1.1f, eye);
        _camera.LookAt(body + Vector3.Up * 1.1f);
        if (_finishLeft <= 0) _snapCamera = true;
        return true;
    }
}

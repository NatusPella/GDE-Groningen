using Gde.Activities;
using Gde.Core;
using Godot;

namespace Gde.Game;

/// <summary>
/// The first carbid shooting opens with four shots of the yard, so anybody sees what happens here (carbidintro.js).
/// Any key ends it. Only the own picture; the activity and the other players go on.
/// </summary>
public partial class Main
{
    private const double IntroSeconds = 8.4, IntroShot = 2.1;
    private const double YardX = 1683.9, YardY = -4025.98, YardRot = -1.5875; // as in CarbidRun.cs
    private double _introLeft;
    private bool _introSeen;

    private void CarbidIntroOn(IEvent happened)
    {
        if (_introSeen || happened is not ActivityStarted { Activity: "carbid" } started || started.Player != Me || Ui.UiTheme.Calm) return;
        (_introSeen, _introLeft) = (true, IntroSeconds);
    }

    private Vector3 Yard(double u, double v, double height) =>
        Scene(YardX + Math.Cos(YardRot) * u - Math.Sin(YardRot) * v, YardY + Math.Sin(YardRot) * u + Math.Cos(YardRot) * v,
            _session.World.Terrain!.TerrainHeight(YardX, YardY) + height);

    /// <summary>Takes the camera: the yard, the churn close by, the bang and the people's look at the field.</summary>
    private bool CarbidIntroCamera(double delta)
    {
        if (_introLeft <= 0) return false;
        _introLeft -= delta;
        var t = IntroSeconds - _introLeft;
        if (t > 0.6 && Input.IsAnythingPressed()) _introLeft = 0;
        var shot = (int)(t / IntroShot);
        var drift = (t - shot * IntroShot) * 0.3;
        var (eye, look, fov) = shot switch
        {
            0 => (Yard(-13 + drift, 9, 5), Yard(3, 0, 1), 60f),
            1 => (Yard(-1.8, 2.2 - drift, 1.5), Yard(0, 0, 0.7), 38f),
            2 => (Yard(-5, -3, 2), Yard(22, 0, 3), 58f),
            _ => (Yard(9, 5 - drift, 1.9), Yard(-1, 0, 1.1), 46f),
        };
        // the bang shakes the picture
        if (shot == 2 && drift < 0.15) eye += new Vector3(0, 0.12f * Mathf.Sin((float)t * 90), 0.1f * Mathf.Sin((float)t * 70));
        (_camera.Fov, _camera.Position) = (fov, eye);
        _camera.LookAt(look);
        if (_introLeft <= 0) _snapCamera = true;
        return true;
    }
}

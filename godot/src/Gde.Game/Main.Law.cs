using Gde.Police;

namespace Gde.Game;

/// <summary>What the police do to the local player's own legs, and the tracers of their shots.</summary>
public partial class Main
{
    private double _stumbleUntil;
    private bool _winded;

    private double PoliceNow => _session.Simulation.TickCount * Gde.Core.Simulation.TickSeconds;

    private void HandlePolice(Gde.Core.IEvent happened)
    {
        switch (happened)
        {
            case PlayerStumbled stumbled when stumbled.Player == Me: _stumbleUntil = PoliceNow + PoliceRules.StumbleSeconds; break;
            case PlayerWinded winded when winded.Player == Me: _winded = winded.Tired; break;
            case PoliceShotFired shot:
                _policeView.Shot(shot.From, shot.To, PoliceNow, (float)_session.World.Terrain!.TerrainHeight(shot.From.X, shot.From.Y));
                break;
        }
    }

    /// <summary>A grab trips you for a second; an empty chest runs no faster than a jog.</summary>
    private double PoliceLimited(double speed)
    {
        if (_winded) speed = Math.Min(speed, PoliceRules.TiredPace);
        return PoliceNow < _stumbleUntil ? speed * PoliceRules.StumbleFactor : speed;
    }
}

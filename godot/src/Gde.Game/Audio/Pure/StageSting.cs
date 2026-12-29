namespace Gde.Game.Audio;

/// <summary>
/// A stage of a mission that is done sounds (game/js/missions.js, #955), but not a film or a choice. The end of the
/// mission has its own sound. One per player, for the own mission.
/// </summary>
public sealed class StageSting
{
    private string _step = "";
    private int _stage;
    private bool _quiet;

    /// <param name="quiet">The stage now running is one that is not done by playing: a film or a choice.</param>
    public bool Passed(string? step, int stage, bool quiet)
    {
        var passed = step == _step && stage > _stage && !_quiet;
        (_step, _stage, _quiet) = (step ?? "", stage, quiet);
        return passed;
    }
}

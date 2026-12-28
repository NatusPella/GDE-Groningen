namespace Gde.Game.Menu;

/// <summary>
/// Alone the game stands still behind the menu, so a choice made there would wait until it closes and the screen would
/// show nothing. A choice from a menu therefore lets the simulation take a step or two: one to act on it, one for what
/// follows from that. Commands sent every frame do not count, or the game would run on behind the menu.
/// </summary>
public sealed class PausedChoices
{
    private int _steps;

    public void Made() => _steps = 2;

    /// <summary>Call every frame; runs the steps still due while the game stands still.</summary>
    public void Run(bool standing, Action step)
    {
        for (; standing && _steps > 0; _steps--) step();
        _steps = 0;
    }
}

namespace Gde.Cutscenes;

/// <summary>
/// What the screen does when a film ends (#2014). Between two films of a chain the game is not given back: no frame
/// with the player, the HUD or the gameplay camera lies between them.
/// </summary>
public static class FilmChain
{
    /// <summary>How long the black waits for a film the story only cues once this one is reported watched.</summary>
    public const double Grace = 0.4;

    /// <summary>And at least this many frames, so that one long frame cannot use up the wait on its own.</summary>
    public const int GraceFrames = 3;

    public enum Step
    {
        /// <summary>From this film straight into the next one.</summary>
        Cut,
        /// <summary>Stay black, still in film.</summary>
        Hold,
        /// <summary>Give the game back.</summary>
        Leave,
    }

    /// <param name="filmReady">The next film can open now.</param>
    /// <param name="talkWaits">Something else comes first: a talk in the bar.</param>
    public static Step After(bool filmReady, bool talkWaits, double waited, int frames) =>
        talkWaits ? Step.Leave
        : filmReady ? Step.Cut
        : waited < Grace || frames < GraceFrames ? Step.Hold
        : Step.Leave;
}

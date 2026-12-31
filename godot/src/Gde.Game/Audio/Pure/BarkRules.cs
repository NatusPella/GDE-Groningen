namespace Gde.Game.Audio;

/// <summary>When the hero says something of his own about a job.</summary>
public static class BarkRules
{
    /// <summary>
    /// "Alweer een klusje" only for a job somebody took: not the opening of the story (M00, nobody has taken anything
    /// yet), not during a film, ride or flight, and only at the first stage.
    /// </summary>
    public static bool JobStarted(string step, int stage, bool filming) => stage == 0 && !filming && step != "M00";
}

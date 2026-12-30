namespace Gde.Game.Interaction;

/// <summary>Where the prompts of this screen go; the modules with a label of their own look here.</summary>
public static class PromptStyle
{
    /// <summary>On the thing itself: the modules then keep their own label empty.</summary>
    public static bool InWorld { get; set; } = true;
}

namespace Gde.Ui;

/// <summary>
/// Why the current step is there: a new step shows its title with the first sentence of its lead in the goal bar for a
/// few seconds, and the goal key brings it back. Local to one player.
/// </summary>
public sealed class StepBrief
{
    public const double Seconds = 8;

    private string _step = "";
    private double _left;

    public bool Showing => _left > 0;

    /// <param name="held">Nothing of the goal bar is visible (film, menu): the time stands still.</param>
    public void Tick(string? step, double delta, bool held)
    {
        if ((step ?? "") != _step) (_step, _left) = (step ?? "", step is null ? 0 : Seconds);
        else if (!held && _left > 0) _left -= delta;
    }

    public void Recall() => _left = _step.Length > 0 ? Seconds : 0;

    /// <summary>Up to the first full stop, question or exclamation mark that ends a sentence.</summary>
    public static string FirstSentence(string text)
    {
        for (var i = 0; i < text.Length - 1; i++)
            if (text[i] is '.' or '!' or '?' && text[i + 1] == ' ') return text[..(i + 1)];
        return text;
    }
}

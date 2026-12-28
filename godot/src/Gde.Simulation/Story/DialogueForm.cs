namespace Gde.Story;

/// <summary>
/// The shape of a talk (dialogueform.js): a line can be cut off, followed by a silence or overlapped by the next one.
/// Text and timing of the scene only.
/// </summary>
public static class DialogueForm
{
    public const double Gap = 0.25, MinOpening = 0.3;

    /// <summary>When the next line starts, in seconds after this one.</summary>
    public static double UntilNext(LineDef line)
    {
        var (hold, next) = (line.Seconds, line.Seconds + Gap);
        if (line.Cut > 0 && line.Cut < line.Seconds) (hold, next) = (line.Cut, line.Cut);
        if (line.Pause > 0) next = hold + line.Pause;
        // a recording is never talked over: there is one voice at a time
        if (line.Overlap > 0 && line.Clip is null) next = Math.Max(MinOpening, hold - line.Overlap);
        return next;
    }

    /// <summary>A cut off line ends in three dots.</summary>
    public static string Shown(LineDef line, string text) =>
        line.Cut > 0 && line.Cut < line.Seconds ? text.TrimEnd('.', '!', '?', '…', ' ') + "..." : text;
}

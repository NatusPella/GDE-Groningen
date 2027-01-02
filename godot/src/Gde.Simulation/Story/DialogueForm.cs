namespace Gde.Story;

/// <summary>
/// The shape of a talk (dialogueform.js): a line can be cut off, followed by a silence or overlapped by the next one.
/// Text and timing of the scene only; an overlapping line is a second voice, both are heard.
/// </summary>
public static class DialogueForm
{
    public const double MinOpening = 0.3;

    /// <summary>
    /// When the next line starts, in seconds after this one started: after the speech of this one and the silence of
    /// <see cref="TalkTiming"/>, or before it ends when the next one talks into it.
    /// </summary>
    /// <param name="speech">How long this line is spoken (<see cref="VoiceTimes"/>).</param>
    /// <param name="words">The text of a text key: how a line ends and how long it is decide how fast it is answered.</param>
    public static double UntilNext(LineDef line, LineDef? next, double speech, Func<string, string>? words = null)
    {
        if (line.Cut > 0 && line.Cut < speech) return line.Cut;
        if (line.Pause > 0) return speech + line.Pause;
        var authored = line.Overlap > 0 ? -line.Overlap : next?.Gap;
        var gap = next is null ? TalkTiming.Reply
            : TalkTiming.Gap((line.Speaker, words?.Invoke(line.Text) ?? ""), (next.Speaker, words?.Invoke(next.Text) ?? ""), authored, next.Text);
        return Math.Max(MinOpening, speech + gap);
    }

    /// <summary>A cut off line ends in three dots.</summary>
    public static string Shown(LineDef line, string text) =>
        line.Cut > 0 && line.Cut < VoiceTimes.Speech(line.Clip, line.Seconds) ? text.TrimEnd('.', '!', '?', '…', ' ') + "..." : text;
}

using Gde.Core;

namespace Gde.Game.Audio;

/// <summary>
/// Where the parts that only show text say that they showed a line, so its recording is heard. Everything here is local
/// to this screen; without ears (tests, the dedicated server) nothing happens.
/// </summary>
public static class ShownText
{
    private const int Kept = 512;
    private static readonly Dictionary<(string, long), string> Heard = [];

    public static Action<string, SpeechClass, WorldPos?, bool>? Sink { get; set; }

    public static void Say(string text, SpeechClass speech = SpeechClass.React, WorldPos? at = null, bool female = false)
    {
        if (text.Length > 0) Sink?.Invoke(text, speech, at, female);
    }

    /// <summary>For a balloon or label that is drawn every frame: only a new text of this speaker is said.</summary>
    public static void Overheard(string kind, long speaker, string text, WorldPos at, bool? female = null)
    {
        if (Heard.GetValueOrDefault((kind, speaker)) == text) return;
        if (Heard.Count >= Kept) Heard.Clear();
        Heard[(kind, speaker)] = text;
        // a passer-by keeps one voice
        Say(text, SpeechClass.Ambient, at, female ?? (speaker & 1) == 1);
    }
}

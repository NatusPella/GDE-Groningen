using Godot;

namespace Gde.Game.Audio;

/// <summary>
/// The next lines of a scene are read before their subtitle comes up (game/js/voiceprewarm.js), so a slow disk does not
/// make a voice start late. At most four are kept.
/// </summary>
public sealed partial class AudioDirector
{
    private const int WarmKept = 4;
    private readonly Dictionary<string, AudioStream> _warm = [];
    private readonly Queue<string> _warmOrder = new();

    /// <summary>A line is being said right now.</summary>
    public bool Speaking => _voiceToken != 0 && (Coming(VoiceSlot) || _voice.Playing || _voiceSpatial.Playing);

    public void Prewarm(string clip)
    {
        var path = clip.StartsWith("audio/") ? clip["audio/".Length..] : clip;
        if (_warm.ContainsKey(path) || Coming("warm:" + path)) return;
        Later("warm:" + path, path, stream =>
        {
            if (stream is null) return;
            _warm[path] = stream;
            _warmOrder.Enqueue(path);
            while (_warmOrder.Count > WarmKept) _warm.Remove(_warmOrder.Dequeue());
        });
    }
}

using Godot;

namespace Gde.Game.Audio;

/// <summary>
/// Music and speech are read from disk away from the game thread: a record costs 20 to 70 ms and a line has taken over
/// 200 on a busy disk. What asked for a recording gets it in a later frame.
/// </summary>
public sealed partial class AudioDirector
{
    private readonly Dictionary<string, (Task<AudioStream?> Read, Action<AudioStream?> Then)> _coming = [];

    // one request per slot: a newer one takes its place, so that a late record never plays over a newer choice
    private void Later(string slot, string path, Action<AudioStream?> then, bool loop = false) => _coming[slot] = (_clips.Read(path, loop), then);

    private bool Coming(string slot) => _coming.ContainsKey(slot);

    private void Drop(string slot) => _coming.Remove(slot);

    private void UpdateComing()
    {
        if (_coming.Count == 0) return;
        foreach (var (slot, (read, then)) in _coming.Where(c => c.Value.Read.IsCompleted).ToArray())
        {
            _coming.Remove(slot);
            then(read.IsCompletedSuccessfully ? read.Result : null);
        }
    }
}

namespace Gde.Game.Audio;

public sealed partial class AudioDirector
{
    /// <summary>A story scene starts: its record comes on, on this player's radio only.</summary>
    public bool CueStoryRecord(string scene)
    {
        if (!_radioOn || StoryRecords.For(scene) is not { } file || !StoryRecords.Plays(_channel.Id)) return false;
        if (!_clips.Has("gmusic/" + file)) return false;
        var track = _tracks.FirstOrDefault(t => t.File == file);
        EndBreak();
        _track = track;
        _jingle = -1;
        _retryAt = 0;
        if (track is not null) _history.Add(track.Id);
        Later(DeckSlot, "gmusic/" + file, stream =>
        {
            if (stream is not null && _radioOn) Play(stream, track is null ? 1 : RadioRules.TrimGain(track.Lufs, track.Peak), track?.Start ?? 0);
        });
        NowPlaying?.Invoke(new Gde.Core.TextKey($"audio.channel.{_channel.Id}.name"), Path.GetFileNameWithoutExtension(file).Replace('_', ' '));
        return true;
    }
}

using Gde.Core;

namespace Gde.Game.Audio;

public sealed partial class AudioDirector
{
    private readonly List<Cue> _cues = [];
    private ScoreTracker _tracker = null!;
    private PlayerId _me = new(1);
    private IAudioPlaces _places = new NoPlaces();

    private sealed class NoPlaces : IAudioPlaces;

    /// <summary>
    /// Whose ears these are and how places are looked up. Call once, after the node entered the tree.
    /// </summary>
    public void Attach(PlayerId me, IAudioPlaces places)
    {
        (_me, _places) = (me, places);
        _tracker = new ScoreTracker(_score, me);
    }

    /// <summary>Feed every event of every tick (Simulation.LastEvents).</summary>
    public void Handle(IEvent happened)
    {
        _tracker.Note(happened, _places);
        Chatter(happened);
        Stadium(happened);
        Jingle(happened);
        News(happened);
        _cues.Clear();
        AudioCues.For(happened, _me, _places, _cues);
        foreach (var cue in _cues)
        {
            if (cue.Delay > 0) _delayed.Add((_now + cue.Delay, cue.Key, cue.At, cue.Gain));
            else PlaySfx(cue.Key, cue.At, cue.Gain, cue.Pitch);
        }
        // the saucer over Zernike puts its station on the radio
        if (happened is Gde.Activities.ItemDiscovered { Item: "ufo" } found && found.Player == _me) UnlockSecret("ufo");
    }
}

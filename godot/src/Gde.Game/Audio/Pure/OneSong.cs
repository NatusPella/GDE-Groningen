namespace Gde.Game.Audio;

/// <summary>Where music can come from, the one that wins first: a piece the film asks for, the title song, the loop of
/// the moment, the radio.</summary>
public enum Song { None, Cue, Theme, Loop, Radio }

/// <summary>
/// Only one song at a time (owner, 31-12): whoever takes over waits until the other has faded out. The film's cue, the
/// title song, the score and the radio each play at <see cref="Level"/> of themselves and at nothing otherwise.
/// </summary>
public sealed class OneSong
{
    public const double FadeIn = 1.2, FadeOut = 0.8;

    private double _level;

    public Song Holder { get; private set; }

    public static Song Wanted(bool cue, bool theme, bool loop, bool radio) =>
        cue ? Song.Cue : theme ? Song.Theme : loop ? Song.Loop : radio ? Song.Radio : Song.None;

    public double Level(Song song) => song == Holder && song != Song.None ? _level : 0;

    public void Step(Song wanted, double delta)
    {
        if (wanted == Holder)
        {
            _level = Math.Min(1, _level + delta / FadeIn);
            return;
        }
        _level = Holder == Song.None ? 0 : Math.Max(0, _level - delta / FadeOut);
        if (_level <= 0) Holder = wanted;
    }
}

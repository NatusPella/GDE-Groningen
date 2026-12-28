using Godot;

namespace Gde.Game.Audio;

/// <summary>The sounds of a fire basket: it snaps (our own synthesis) and people talk low round it (a CC0 recording).</summary>
public sealed partial class AudioDirector
{
    public (AudioStream Crackle, AudioStream? Talk) Fireside() =>
        (_clips.Synthetic("synth_crackle", loop: true), _clips.Load("sfx/menigte_gemurmel.ogg", loop: true));

    /// <summary>The bus of what one hears around: follows the effects slider and is muffled behind a menu.</summary>
    public static string Surroundings => AmbienceBus;
}

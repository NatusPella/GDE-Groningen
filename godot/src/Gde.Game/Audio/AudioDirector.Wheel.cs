namespace Gde.Game.Audio;

public sealed partial class AudioDirector
{
    /// <summary>What sounds on the station that is on now, for the radio wheel. All null or false while it is silent.</summary>
    public (string? Record, bool Talk, bool Jingle) OnAir => !_radioOn ? default : (_inBreak ? null : _track?.Id.Replace('_', ' '), _inBreak, _jingle >= 0);
}

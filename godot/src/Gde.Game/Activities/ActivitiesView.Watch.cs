using Gde.Activities;
using Gde.Football;

namespace Gde.Game.Activities;

/// <summary>Watching the match on television without playing; a local choice of each player.</summary>
public sealed partial class ActivitiesView
{
    private readonly FootballRadar _radar = new();
    private Broadcast? _broadcast;

    public bool Watching => _broadcast is not null;

    /// <summary>Switches the broadcast on or off.</summary>
    public void Watch()
    {
        if (_broadcast is not null || _system.Data.Football is not { } data) _broadcast = null;
        else _broadcast = new Broadcast(data, Block());
    }

    private static long Block() => (long)(DateTimeOffset.UtcNow.ToUnixTimeSeconds() / Broadcast.BlockSeconds);

    private void FillBroadcast()
    {
        if (_broadcast is not { } on) return;
        if (on.Block != Block()) _broadcast = on = new Broadcast(_system.Data.Football!, Block());
        on.Advance(DateTimeOffset.UtcNow.ToUnixTimeMilliseconds() / 1000.0 % Broadcast.BlockSeconds);
        on.Capture(_frame);
    }
}

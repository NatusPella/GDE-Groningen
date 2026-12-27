using Gde.Transit;

namespace Gde.Game;

/// <summary>What the departure boards show besides the timetable.</summary>
public sealed partial class GameSession
{
    /// <summary>The live feeds of this machine, when it is the one that asks the public source.</summary>
    public LiveTransit? LiveFeeds { get; set; }

    /// <summary>On a guest: the state of the feeds and the delays near by, as the host has them.</summary>
    public (LiveState Trains, LiveState Buses, LiveTrains Delays)? MirroredLive { get; set; }
}

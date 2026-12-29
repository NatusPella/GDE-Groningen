using Gde.Core;
using Gde.Pedestrians;
using Gde.Traffic;

namespace Gde.Game;

public sealed partial class GameSession
{
    private readonly PedestrianView[] _crossers = new PedestrianView[512];

    /// <summary>The people on foot who are moving: traffic waits for the ones crossing its lane.</summary>
    private void CrossingWalkers(IReadOnlyList<Player> players, List<TrafficSystem.Walker> into)
    {
        var count = Pedestrians.CopyTo(_crossers, 0);
        for (var i = 0; i < count; i++)
        {
            var p = _crossers[i];
            if (p.Speed > 0) into.Add(new TrafficSystem.Walker(p.X, p.Y, p.Heading, p.Speed));
        }
    }
}

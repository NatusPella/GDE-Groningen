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

    private readonly PedestrianView[] _busWalkers = new PedestrianView[512];
    private int _busWalkerCount;
    private long _busWalkerTick = -1;

    // what a real bus brakes for beside players and vehicles: walkers, the traffic and lowered barriers
    private void AroundBus(WorldPos at, List<Gde.Transit.Hindrance> into)
    {
        const double Reach = 60;
        if (_busWalkerTick != Simulation.TickCount) (_busWalkerCount, _busWalkerTick) = (Pedestrians.CopyTo(_busWalkers, 0), Simulation.TickCount);
        for (var i = 0; i < _busWalkerCount; i++)
        {
            var p = _busWalkers[i];
            if (Math.Abs(p.X - at.X) < Reach && Math.Abs(p.Y - at.Y) < Reach) into.Add(new(p.X, p.Y, 0.4));
        }
        foreach (var car in Traffic.Vehicles)
            if (Math.Abs(car.Position.X - at.X) < Reach && Math.Abs(car.Position.Y - at.Y) < Reach && Math.Abs(car.Position.Height - at.Height) < 3)
                into.Add(new(car.Position.X, car.Position.Y, car.Kind == Gde.Traffic.VehicleKind.Bike ? 0.4 : 1.2));
        Span<Gde.Vehicles.Obstacle> arms = stackalloc Gde.Vehicles.Obstacle[8];
        Span<int> ids = stackalloc int[8];
        var n = World.Booms(at.X, at.Y, 30, arms, ids);
        for (var i = 0; i < n; i++)
            for (var t = 0.0; t <= 1; t += 0.25)
                into.Add(new(arms[i].Ax + (arms[i].Bx - arms[i].Ax) * t, arms[i].Ay + (arms[i].By - arms[i].Ay) * t, 0.3));
    }
}

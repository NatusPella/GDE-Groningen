using Gde.Core;
using Gde.Vehicles;

namespace Gde.Game;

public sealed partial class GameSession
{
    public HitchhikerSystem? Hitchhiker { get; private set; }

    private const double Kerb = 4.5;

    // hitchhikers wait at the bus stops, beside the road and not on it
    private void AddHitchhiker()
    {
        if (Buses is not { } buses) return;
        List<HitchStop>? stops = null;
        Hitchhiker = new HitchhikerSystem(Vehicles, () => stops ??= buses.Stops.Select(stop =>
        {
            var line = buses.Lines[stop.Line];
            var s = line.Stops[stop.Stop];
            WorldPos at = line.Route.At(s).Position, on = line.Route.At(s + 3).Position;
            double dx = on.X - at.X, dy = on.Y - at.Y, length = Math.Max(0.1, Math.Sqrt(dx * dx + dy * dy));
            // y points south: (-dy, dx) is the right-hand side
            return new HitchStop(new WorldPos(at.X - dy / length * Kerb, at.Y + dx / length * Kerb), stop.Place);
        }).ToList(), () => Clock.Day, (player, sum, context) => Economy.Wallet.Earn(player, sum, new TextKey("hitch.wage"), context));
        Simulation.Add(Hitchhiker);
    }
}

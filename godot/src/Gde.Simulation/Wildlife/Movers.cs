using Gde.Core;
using Gde.Vehicles;

namespace Gde.Wildlife;

/// <summary>
/// Who the animals can see coming: every player, and every vehicle that drives, with a speed worked out from
/// where they were a moment ago. The simulation and each screen keep their own, from the same positions.
/// </summary>
public sealed class MoverTracker
{
    private const double Every = 0.2, Jump = 60;
    private readonly Dictionary<PlayerId, (double X, double Y, double At, double Speed)> _last = [];
    private readonly List<Mover> _movers = [];

    public ReadOnlySpan<Mover> Update(IReadOnlyList<Player> players, IReadOnlyList<Vehicle> vehicles, double time)
    {
        _movers.Clear();
        for (var i = 0; i < players.Count; i++)
        {
            var player = players[i];
            if (!player.Connected) continue;
            var p = player.Position;
            if (!_last.TryGetValue(player.Id, out var was)) _last[player.Id] = was = (p.X, p.Y, time, 0);
            else if (time - was.At >= Every || time < was.At)
            {
                var far = Math.Sqrt((p.X - was.X) * (p.X - was.X) + (p.Y - was.Y) * (p.Y - was.Y));
                // a jump is a journey, not speed
                _last[player.Id] = was = (p.X, p.Y, time, far > Jump || time <= was.At ? 0 : far / (time - was.At));
            }
            _movers.Add(new Mover(p.X, p.Y, was.Speed));
        }
        for (var i = 0; i < vehicles.Count; i++)
            if (Math.Abs(vehicles[i].Speed) > 1)
                _movers.Add(new Mover(vehicles[i].X, vehicles[i].Y, Math.Abs(vehicles[i].Speed)));
        return System.Runtime.InteropServices.CollectionsMarshal.AsSpan(_movers);
    }
}

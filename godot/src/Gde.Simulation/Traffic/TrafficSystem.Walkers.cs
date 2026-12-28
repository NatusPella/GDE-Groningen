using Gde.Core;

namespace Gde.Traffic;

/// <summary>
/// Traffic stops for people who cross its road (game/js/trafficyield.js, zebraSpeedLimit). Whoever walks along the
/// street is on the pavement or in the gutter; only somebody moving across a lane counts. A car that cannot stop
/// comfortably any more drives on, and the walker waits for the gap.
/// </summary>
public sealed partial class TrafficSystem
{
    /// <summary>A walker on foot: where, and the way and pace they walk.</summary>
    public readonly record struct Walker(double X, double Y, double Heading, double Speed);

    private const double CrossingSpeed = 0.2, AlongLimit = 0.5, ZebraRoom = 2.5, ComfortShare = 1.6;

    /// <summary>Fills the list with the walkers near the players; unset means nobody yields to walkers.</summary>
    public Action<IReadOnlyList<Player>, List<Walker>>? Walkers { get; set; }

    private readonly List<Walker> _walking = new(128);

    private void ReadWalkers(IReadOnlyList<Player> players)
    {
        _walking.Clear();
        Walkers?.Invoke(players, _walking);
    }

    /// <summary>The speed that stops a vehicle before the first walker crossing its route, or the largest value.</summary>
    private double WalkerLimit(int v, double lookahead, double decel, double half)
    {
        if (_walking.Count == 0) return double.MaxValue;
        ref var me = ref _vehicles[v];
        Locate(v, out var x, out var y, out _, out _);
        var width = me.Kind == VehicleKind.Car ? 1.6 : 0.9;
        var limit = double.MaxValue;
        for (var p = 0; p < _walking.Count; p++)
        {
            var w = _walking[p];
            var reach = lookahead + 5;
            if (w.Speed < CrossingSpeed || (w.X - x) * (w.X - x) + (w.Y - y) * (w.Y - y) > reach * reach) continue;
            var start = -me.S;
            for (var i = 0; i < me.RouteCount && start < lookahead; i++)
            {
                var e = _routes[v * RouteLength + i];
                var edge = _network.Edges[e];
                var from = _network.Nodes[edge.From];
                var (dx, dy) = (_network.DirX[e], _network.DirY[e]);
                var along = (w.X - from.X) * dx + (w.Y - from.Y) * dy;
                var side = (w.Y - from.Y) * dx - (w.X - from.X) * dy - me.Lateral;
                if (along >= 0 && along <= edge.Length && Math.Abs(side) < width + 1 && start + along > 0)
                {
                    if (Math.Abs(Math.Cos(w.Heading) * dx + Math.Sin(w.Heading) * dy) > AlongLimit) break;
                    var stop = start + along - half - ZebraRoom;
                    if (stop >= -0.5 && me.Speed * me.Speed <= 2 * decel * ComfortShare * (stop + 1))
                        limit = Math.Min(limit, Math.Sqrt(2 * decel * Math.Max(0, stop)));
                    break;
                }
                start += edge.Length;
            }
        }
        return limit;
    }
}

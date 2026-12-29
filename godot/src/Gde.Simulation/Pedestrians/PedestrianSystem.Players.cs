using Gde.Core;

namespace Gde.Pedestrians;

public sealed partial class PedestrianSystem
{
    private const double MergeDistance = 150;
    private const double JumpDistance = 60;

    // connected players of this tick
    private readonly double[] _px = new double[MaxPlayers], _py = new double[MaxPlayers], _ph = new double[MaxPlayers], _ps = new double[MaxPlayers];
    private readonly int[] _pid = new int[MaxPlayers];
    private int _players;

    // the previous tick, to tell how fast a player moves and whether one jumped
    private readonly double[] _lx = new double[MaxPlayers], _ly = new double[MaxPlayers];
    private readonly int[] _lid = new int[MaxPlayers];
    private int _last;
    private bool _refill;
    private long _freeSpawnUntil;

    // groups of players standing together (they share one crowd)
    private readonly double[] _fx = new double[MaxPlayers], _fy = new double[MaxPlayers];
    private int _foci;

    private readonly Obstacle[] _vehicles = new Obstacle[320];
    private int _vehicleCount;

    private void ReadPlayers(SimContext context)
    {
        (_last, _players) = (_players, 0);
        for (var i = 0; i < _last; i++) (_lx[i], _ly[i], _lid[i]) = (_px[i], _py[i], _pid[i]);
        var all = context.Players;
        for (var i = 0; i < all.Count && _players < MaxPlayers; i++)
        {
            var p = all[i];
            if (!p.Connected) continue;
            var n = _players++;
            (_px[n], _py[n], _ph[n], _pid[n], _ps[n]) = (p.Position.X, p.Position.Y, p.Heading, p.Id.Value, 0);
            var known = false;
            for (var k = 0; k < _last; k++)
            {
                if (_lid[k] != _pid[n]) continue;
                var moved = Math.Sqrt(Sq(_px[n] - _lx[k]) + Sq(_py[n] - _ly[k]));
                known = moved <= JumpDistance;
                if (known) _ps[n] = moved / context.Delta;
            }
            // a player who just arrived sees an empty street, so filling it in sight is fine for a moment
            if (!known) (_refill, _freeSpawnUntil) = (true, context.Tick + Ticks(0.3));
        }
    }

    private void ReadObstacles() => _vehicleCount = _obstacles is null ? 0 : Math.Min(_vehicles.Length, _obstacles.CopyTo(_vehicles));

    private void BuildFoci()
    {
        _foci = 0;
        for (var p = 0; p < _players; p++)
        {
            var near = false;
            for (var f = 0; f < _foci && !near; f++) near = Sq(_px[p] - _fx[f]) + Sq(_py[p] - _fy[f]) <= MergeDistance * MergeDistance;
            if (!near) (_fx[_foci], _fy[_foci++]) = (_px[p], _py[p]);
        }
    }

    private int NearestPlayer(double x, double y, out double distance)
    {
        var best = -1;
        var bestD = double.MaxValue;
        for (var p = 0; p < _players; p++)
        {
            var d = Sq(x - _px[p]) + Sq(y - _py[p]);
            if (d < bestD) (best, bestD) = (p, d);
        }
        distance = Math.Sqrt(bestD);
        return best;
    }

    /// <summary>Whether some player could be looking at this spot: close by and ahead of them.</summary>
    private bool InSight(double x, double y)
    {
        for (var p = 0; p < _players; p++)
        {
            double dx = x - _px[p], dy = y - _py[p];
            var d = Math.Sqrt(dx * dx + dy * dy);
            if (d < 18 || d < 70 && (dx * Math.Cos(_ph[p]) + dy * Math.Sin(_ph[p])) > d * 0.3) return true;
        }
        return false;
    }
}

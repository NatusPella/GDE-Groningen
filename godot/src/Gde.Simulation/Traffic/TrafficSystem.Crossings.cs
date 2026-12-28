namespace Gde.Traffic;

public sealed partial class TrafficSystem
{
    private const double Cell = 128;

    /// <summary>Where on an edge a vehicle waits for a level crossing, and how far it is from there past the far side.</summary>
    private readonly record struct RailStop(int Crossing, float S, float Depth);

    private readonly Dictionary<int, RailStop> _railStops = [];
    private ILevelCrossings? _crossings;
    // the crossings never move, so they are sorted into cells once and not at every new network
    private readonly Dictionary<(int, int), List<CrossingRoadArea>> _crossingCells = [];

    /// <summary>Cars and bikes stop in front of a closed level crossing.</summary>
    public ILevelCrossings? Crossings
    {
        get => _crossings;
        set
        {
            _crossings = value;
            _crossingCells.Clear();
            foreach (var r in value?.Roads ?? [])
            {
                var key = ((int)Math.Floor(r.X / Cell), (int)Math.Floor(r.Y / Cell));
                if (!_crossingCells.TryGetValue(key, out var list)) _crossingCells[key] = list = [];
                list.Add(r);
            }
            PlaceRailStops();
        }
    }

    private void PlaceRailStops()
    {
        _railStops.Clear();
        if (_crossings is null) return;
        for (var e = 0; e < _network.EdgeCount; e++)
        {
            var edge = _network.Edges[e];
            var (a, b) = (_network.Nodes[edge.From], _network.Nodes[edge.To]);
            var (cx, cy) = ((int)Math.Floor(a.X / Cell), (int)Math.Floor(a.Y / Cell));
            for (var x = cx - 1; x <= cx + 1; x++)
            for (var y = cy - 1; y <= cy + 1; y++)
            {
                if (!_crossingCells.TryGetValue((x, y), out var list)) continue;
                foreach (var r in list)
                {
                    var (dy, dx) = Math.SinCos(r.Angle);
                    var along = _network.DirX[e] * dx + _network.DirY[e] * dy;
                    if (Math.Abs(along) < 0.8) continue;
                    var line = along > 0 ? r.From - CrossingGate.StopBefore : r.To + CrossingGate.StopBefore;
                    double ua = (a.X - r.X) * dx + (a.Y - r.Y) * dy, ub = (b.X - r.X) * dx + (b.Y - r.Y) * dy;
                    if (along > 0 ? line < ua || line >= ub : line > ua || line <= ub) continue;
                    var t = (line - ua) / (ub - ua);
                    double px = a.X + (b.X - a.X) * t - r.X, py = a.Y + (b.Y - a.Y) * t - r.Y;
                    if (Math.Abs(py * dx - px * dy) > r.Width / 2 + 2) continue;
                    _railStops[e] = new RailStop(r.Crossing, (float)(t * edge.Length), (float)(r.To - r.From + 2 * CrossingGate.StopBefore));
                }
            }
        }
    }
}

using Gde.Core;
using Gde.Countryside;
using Gde.Game.VehicleModels;
using Gde.Traffic;
using Gde.Vehicles;
using Gde.World;
using Godot;

namespace Gde.Game.Countryside;

/// <summary>
/// The slow traffic on the country roads (<see cref="PolderRoad"/>) out of reach; near a player it is a vehicle of the
/// simulation (<see cref="PolderSystem"/>). The roads of the tiles of the province
/// round the player are read in the background; what drives on them follows from the clock.
/// </summary>
public sealed class PolderTrafficView(Node parent, VehicleCatalog catalog, string worldDirectory, Func<PolderVehicle, bool> real)
{
    private const double Sight = 550, TileReach = 600;
    private readonly VehicleFleet _fleet = new(parent, catalog) { MaxDistance = (float)Sight };
    private readonly Task<WorldIndex> _index = Task.Run(() => WorldIndex.Open(worldDirectory));
    private readonly Dictionary<(int, int), Task<List<PolderRoad>>> _tiles = [];
    private readonly HashSet<long> _drawn = [];
    private readonly List<(int, int)> _gone = [];

    /// <summary>Who draws the people in these vehicles.</summary>
    public IRiderSink Riders { set => _fleet.Riders = value; }

    public void Draw(double seconds, double delta, double x, double y, double originX, double originY, Func<double, double, double> ground, Camera3D camera, float shadows)
    {
        if (!_index.IsCompletedSuccessfully) return;
        Load(x, y);
        _fleet.Begin();
        _drawn.Clear();
        foreach (var task in _tiles.Values)
        {
            if (!task.IsCompletedSuccessfully) continue;
            foreach (var road in task.Result)
            {
                if (road.At(seconds) is not { } v || Math.Abs(v.X - x) > Sight || Math.Abs(v.Y - y) > Sight || !_drawn.Add(v.Id) || real(v)) continue;
                var at = new WorldPos(v.X, v.Y, ground(v.X, v.Y));
                var (model, paint) = v.Kind switch
                {
                    PolderKind.Tractor when FarmRigs.OnRoad(v.Variant, seconds).Spec is var spec => (spec, Models.DefaultPaint(catalog[spec])),
                    PolderKind.Quad => ("quad", new Color(v.Variant % 2 == 0 ? "2f5fa8" : "c9a227")),
                    _ => Models.Traffic(v.Kind == PolderKind.Cyclist, v.Variant),
                };
                _fleet.Set(v.Id, model, at, v.Heading, paint, v.Speed, rider: v.Kind is PolderKind.Cyclist, crewed: true);
            }
        }
        _fleet.Draw(1, delta, originX, originY, camera.GlobalPosition, -camera.GlobalBasis.Z, shadows);
    }

    private void Load(double x, double y)
    {
        var index = _index.Result;
        var (low, high) = (WorldIndex.TileOf(x - TileReach, y - TileReach), WorldIndex.TileOf(x + TileReach, y + TileReach));
        for (var i = low.I; i <= high.I; i++)
        for (var j = low.J; j <= high.J; j++)
        {
            // the city has its own traffic
            if (_tiles.ContainsKey((i, j)) || !index.Tiles.TryGetValue((i, j), out var tile) || WorldIndex.InCore(i, j)) continue;
            var (ti, tj) = (i, j);
            _tiles[(i, j)] = Task.Run(() => PolderRoad.From(WorldIndex.Read(tile).Roads, ti, tj));
        }
        if (_tiles.Count <= 16) return;
        _gone.Clear();
        foreach (var key in _tiles.Keys)
            if (WorldIndex.Distance(key.Item1, key.Item2, x, y) > 2 * TileReach) _gone.Add(key);
        foreach (var key in _gone) _tiles.Remove(key);
    }
}

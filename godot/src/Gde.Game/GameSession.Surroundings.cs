using Gde.Core;
using Gde.Countryside;
using Gde.Economy;
using Gde.Places;
using Gde.Progress;
using Gde.Story;
using Gde.Terrain;
using Gde.World;

namespace Gde.Game;

/// <summary>What story, progress and countryside need to know of the rest of the game, and the terrain tiles under it.</summary>
public sealed partial class GameSession : IStoryFacts, IProgressSurroundings, ICountrysideEnvironment, ICountrysideSurroundings
{
    private const double OutsideTheCity = 7000;

    private Task<(TerrainTile? Tile, int I, int J)>? _terrainRead;
    private readonly HashSet<(int, int)> _noTerrain = [];

    /// <summary>Reads the terrain around the players before a query needs it, one tile at a time on a worker.</summary>
    private void StreamTerrain()
    {
        var terrain = World.Terrain!;
        if (_terrainRead is { IsCompleted: true })
        {
            var (tile, i, j) = _terrainRead.GetAwaiter().GetResult();
            if (tile is not null) terrain.Add(tile);
            else _noTerrain.Add((i, j));
            _terrainRead = null;
        }
        if (_terrainRead is not null) return;
        var players = Simulation.Players;
        for (var p = 0; p < players.Count; p++)
        {
            if (!players[p].Connected) continue;
            var (i, j) = TerrainWorld.TileOf(players[p].Position.X, players[p].Position.Y);
            for (var a = i - 1; a <= i + 1; a++)
            for (var b = j - 1; b <= j + 1; b++)
            {
                if (_noTerrain.Contains((a, b)) || terrain.IsLoaded(a, b)) continue;
                var (x, y) = (a, b);
                _terrainRead = Task.Run(() => (terrain.Read(x, y), x, y));
                return;
            }
        }
    }

    /// <summary>"wanted", "night", or "owns:" with "bike", a vehicle or a weapon.</summary>
    public bool Has(PlayerId player, string fact)
    {
        if (fact == "wanted") return Police.Status(player).Stars > 0;
        if (fact == "night") return Clock.Night > 0.5;
        if (!fact.StartsWith("owns:", StringComparison.Ordinal)) return false;
        var what = fact["owns:".Length..];
        if (what == "bike")
        {
            foreach (var vehicle in Economy.Catalog.Vehicles.Values)
                if (vehicle.Shop == "fietsen" && Economy.Garage.Find(player, vehicle.Id) is not null) return true;
            return false;
        }
        return Economy.Garage.Find(player, what) is not null || Economy.Shop.HasWeapon(player, what);
    }

    ProgressVehicle? IProgressSurroundings.Vehicle(PlayerId player) => Vehicles.VehicleOf(player) is { } v
        ? new ProgressVehicle(Economy.Catalog.Vehicles.GetValueOrDefault(v.Spec.Id)?.Kind ?? v.Spec.Id, Math.Abs(v.Speed), v.Driver == player,
            Economy.Garage.Find(player, v.Spec.Id) is not null)
        : null;

    bool IProgressSurroundings.Swimming(PlayerId player) =>
        Vehicles.VehicleOf(player) is null && Simulation.Find(player) is { } p && World.Terrain!.IsWater(p.Position.X, p.Position.Y);

    string? IProgressSurroundings.District(WorldPos position) => PlaceCatalog.AreaAt(AreaLevel.Neighbourhood, position.X, position.Y)?.Id;
    bool IProgressSurroundings.InOmmeland(WorldPos position) => position.X * position.X + position.Y * position.Y > OutsideTheCity * OutsideTheCity;
    bool IProgressSurroundings.Thunder(WorldPos position) => Weather.At(position.X, position.Y).Thunder;
    double IProgressSurroundings.SunElevation => Clock.SunElevation;
    double IProgressSurroundings.Hour => Clock.Hour;
    string? IProgressSurroundings.AreaLevel(string area) => PlaceCatalog.Area(area)?.Level switch
    {
        AreaLevel.Neighbourhood => "buurt",
        AreaLevel.District => "wijk",
        AreaLevel.Town => "woonplaats",
        AreaLevel.Municipality => "gemeente",
        AreaLevel.Province => "provincie",
        _ => null,
    };

    double ICountrysideEnvironment.Hour => Clock.Hour;
    int ICountrysideEnvironment.Day => Clock.Day;
    double ICountrysideEnvironment.Wetness => Weather.In(Gde.Environment.Region.Stad).Wet;

    bool ICountrysideSurroundings.InVehicle(PlayerId player) => Vehicles.VehicleOf(player) is not null;

    int ICountrysideSurroundings.CopyVehicles(Span<CountryVehicle> buffer)
    {
        var n = 0;
        var own = Vehicles.Vehicles;
        for (var i = 0; i < own.Count && n < buffer.Length; i++) buffer[n++] = new CountryVehicle(own[i].X, own[i].Y, own[i].Speed);
        foreach (var car in Traffic.Vehicles)
        {
            if (n == buffer.Length) break;
            buffer[n++] = new CountryVehicle(car.Position.X, car.Position.Y, car.Speed);
        }
        return n;
    }
}

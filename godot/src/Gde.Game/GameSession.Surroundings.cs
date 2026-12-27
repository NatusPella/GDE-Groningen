using Gde.Core;
using Gde.Countryside;
using Gde.Places;
using Gde.Progress;
using Gde.Terrain;
using Gde.World;

namespace Gde.Game;

/// <summary>What progress and countryside need to know of the rest of the game, and the terrain tiles under it.</summary>
public sealed partial class GameSession : IProgressSurroundings, ICountrysideEnvironment, ICountrysideSurroundings
{
    private const double OutsideTheCity = 7000;

    /// <summary>How many tiles are read at once: enough to be in before a car gets there, few enough to leave cores for the game.</summary>
    private const int TerrainReads = 3;
    // a tile in the city is about 7 MB of managed memory; enough for four players far apart, and a farm or depot they keep going back to
    private const int KeptTiles = 80;
    // a query takes the tiles around its own point, and the street asks for spots up to a few hundred metres off
    private const double PrefetchReach = 1300;
    private readonly WorldPos[] _keep = new WorldPos[64];

    /// <summary>Reads the terrain around the players before a query needs it, on workers.</summary>
    private void StreamTerrain()
    {
        var terrain = World.Terrain!;
        terrain.TakeRequested();
        var players = Simulation.Players;
        // the whole province does not fit: what nobody is near any more goes, and is read again when needed
        if (terrain.LoadedTiles > KeptTiles && Simulation.TickCount % 300 == 0)
        {
            var near = 0;
            for (var p = 0; p < players.Count && near < _keep.Length; p++)
                if (players[p].Connected) _keep[near++] = players[p].Position;
            if (near > 0) terrain.Trim(_keep.AsSpan(0, near));
        }
        // first the tile everybody stands on, then those around it
        for (var ring = 0; ring <= 1; ring++)
        for (var p = 0; p < players.Count; p++)
        {
            if (!players[p].Connected) continue;
            var (i, j) = TerrainWorld.TileOf(players[p].Position.X, players[p].Position.Y);
            for (var a = i - ring; a <= i + ring; a++)
            for (var b = j - ring; b <= j + ring; b++)
            {
                if (terrain.Requested >= TerrainReads) return;
                terrain.Request(a, b);
            }
        }
        for (var p = 0; p < players.Count; p++)
        {
            if (!players[p].Connected) continue;
            var at = players[p].Position;
            var (west, south) = TerrainWorld.TileOf(at.X - PrefetchReach, at.Y - PrefetchReach);
            var (east, north) = TerrainWorld.TileOf(at.X + PrefetchReach, at.Y + PrefetchReach);
            for (var a = west; a <= east; a++)
            for (var b = south; b <= north; b++)
            {
                if (terrain.Requested >= TerrainReads) return;
                terrain.Request(a, b);
            }
            if (Simulation.TickCount % 30 == 0) Craft.Berths.Prefetch(terrain, at);
        }
    }

    /// <summary>
    /// True when the ground the first ticks around this point ask about is in; asks for it otherwise. For the loading
    /// screen, so without the limit on reads at once.
    /// </summary>
    public bool TerrainReady(double x, double y)
    {
        var terrain = World.Terrain!;
        terrain.TakeRequested();
        var ready = true;
        var (west, south) = TerrainWorld.TileOf(x - PrefetchReach, y - PrefetchReach);
        var (east, north) = TerrainWorld.TileOf(x + PrefetchReach, y + PrefetchReach);
        for (var a = west; a <= east; a++)
        for (var b = south; b <= north; b++)
        {
            if (terrain.IsLoaded(a, b)) continue;
            terrain.Request(a, b);
            ready = false;
        }
        return Craft.Berths.Prefetch(terrain, new WorldPos(x, y)) && ready;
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

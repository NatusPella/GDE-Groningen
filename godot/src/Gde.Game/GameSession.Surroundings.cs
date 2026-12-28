using Gde.Core;
using Gde.Countryside;
using Gde.Places;
using Gde.Progress;
using Gde.Terrain;
using Gde.Vehicles;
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
    private readonly WorldPos[] _ahead = new WorldPos[64];
    private int _aheadCount;

    /// <summary>Reads the terrain around the players before a query needs it, on workers.</summary>
    private void StreamTerrain()
    {
        var terrain = World.Terrain!;
        terrain.TakeRequested();
        var players = Simulation.Players;
        _aheadCount = Destinations();
        var ahead = _ahead.AsSpan(0, _aheadCount);
        // the whole province does not fit: what nobody is near any more goes, and is read again when needed
        if (terrain.LoadedTiles > KeptTiles && Simulation.TickCount % 300 == 0)
        {
            var near = 0;
            for (var p = 0; p < players.Count && near < _keep.Length; p++)
                if (players[p].Connected) _keep[near++] = players[p].Position;
            if (near > 0) terrain.Trim(_keep.AsSpan(0, near), blocks: ahead);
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
        // where somebody may be put from one tick to the next: the ticks there must not have to read
        for (var ring = 0; ring <= 1; ring++)
        foreach (var to in ahead)
        {
            var (i, j) = TerrainWorld.TileOf(to.X, to.Y);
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
    /// The far places the game already knows somebody may jump to, into <see cref="_ahead"/>: the end of a journey, the
    /// hospital of who is down, the next places of a mission (or the start of the next one) and the field that is worked
    /// from anywhere. Only reading ahead: a query still waits for its tile, so no answer depends on it.
    /// </summary>
    private int Destinations()
    {
        var count = 0;
        var players = Simulation.Players;
        // four a player at most, and the field
        for (var p = 0; p < players.Count && count < _ahead.Length - 4; p++)
        {
            if (!players[p].Connected) continue;
            var id = players[p].Id;
            if (Journeys.DestinationOf(id) is { } end) _ahead[count++] = end;
            if (Combat.IsDowned(id)) _ahead[count++] = CombatSurroundings.Hospital(players[p].Position);
            if ((Story.MissionOf(id) ?? Story.ActivityOf(id)) is { } run)
            {
                // the next two stages that have a place: a stage without one may be over at once
                var stages = run.Step.Stages;
                for (int k = run.Stage, found = 0; k < stages.Length && found < 2; k++)
                {
                    var stage = stages[k];
                    if (stage.At is { } area) _ahead[count++] = new WorldPos(area.X, area.Y);
                    else if (stage.Points.Length > 0)
                    {
                        var point = stage.Points[k == run.Stage ? Math.Clamp(run.Count, 0, stage.Points.Length - 1) : 0];
                        _ahead[count++] = new WorldPos(point.X, point.Y);
                    }
                    else continue;
                    found++;
                }
            }
            else if (Story.CurrentStep(id)?.Start is { } start) _ahead[count++] = new WorldPos(start.X, start.Y);
        }
        if (count > 0) _ahead[count++] = new WorldPos(StartFieldX, StartFieldY);
        return count;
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
    string? IProgressSurroundings.DistrictNamed(string name)
    {
        foreach (var area in PlaceCatalog.AreasOf(AreaLevel.Neighbourhood))
            if (PlaceName(area.Name) == name) return area.Id;
        return null;
    }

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

    // the villages along the railway (game/js/ommelandlines.js)
    private static readonly string[] VillageStations = ["Haren", "Zuidhorn", "Sauwerd", "Winsum", "Bedum", "Stedum", "Loppersum", "Kropswolde"];
    private const double TrainSeenReach = 70, BalloonReach = 40;
    private int _neighbourhoods = -1;

    int IProgressSurroundings.Neighbourhoods => _neighbourhoods >= 0 ? _neighbourhoods
        : _neighbourhoods = PlaceCatalog.Areas.Count(a => a.Level == AreaLevel.Neighbourhood);
    bool IProgressSurroundings.Storm(WorldPos position) => Weather.At(position.X, position.Y).Thunder;
    string? IProgressSurroundings.Station(int station) => Trains is { } t && station >= 0 && station < t.Plan.Timetable.Stations.Count
        ? t.Plan.Timetable.Stations[station].Name : null;
    bool IProgressSurroundings.VillageStation(string station) => VillageStations.Contains(station);

    ProgressCraft? IProgressSurroundings.Craft(PlayerId player)
    {
        if (Vehicles.VehicleOf(player) is not { Spec.Family: VehicleFamily.Plane or VehicleFamily.Helicopter } v || v.Driver != player) return null;
        var near = false;
        var balloons = Craft.Balloons.Balloons;
        for (var i = 0; i < balloons.Count && !near; i++)
        {
            var b = balloons[i];
            near = !b.OnGround && Math.Abs(b.X - v.X) < BalloonReach && Math.Abs(b.Y - v.Y) < BalloonReach
                && Math.Abs(b.GroundHeight + b.Altitude - v.Z) < BalloonReach;
        }
        return new ProgressCraft(v.Spec.Family == VehicleFamily.Helicopter, Economy.Garage.Find(player, v.Spec.Id) is not null, v.OnGround, near);
    }

    string? IProgressSurroundings.TrainSeen(WorldPos position)
    {
        if (Trains is null) return null;
        var trains = Trains.Trains;
        for (var i = 0; i < trains.Length; i++)
        {
            ref readonly var train = ref trains[i];
            if (train.Position.DistanceTo(position) > TrainSeenReach) continue;
            // the three kinds of rolling stock of the game
            return train.Leg.Intercity ? "virm" : train.Leg.Line.EndsWith("Leeuwarden", StringComparison.Ordinal) ? "gtw" : "wink";
        }
        return null;
    }

    bool IProgressSurroundings.RacingTrain(PlayerId player)
    {
        if (Trains is null || Vehicles.VehicleOf(player) is not { } v || v.Driver != player || v.Spec.Family == VehicleFamily.Boat) return false;
        var trains = Trains.Trains;
        for (var i = 0; i < trains.Length; i++)
        {
            ref readonly var train = ref trains[i];
            if (train.Speed <= 8 || Math.Abs(v.Speed) <= train.Speed + 3) continue;
            var dx = train.Position.X - v.X;
            var dy = train.Position.Y - v.Y;
            if (dx * dx + dy * dy < 25 * 25 && Math.Abs(Math.Cos(train.Heading - v.Heading)) > 0.85) return true;
        }
        return false;
    }

    bool IProgressSurroundings.AtClosedCrossing(WorldPos position)
    {
        if (Trains is null) return false;
        for (var i = 0; i < Trains.CrossingCount; i++)
        {
            var crossing = Trains.Crossing(i);
            if (crossing.Boom > 0.9 && Math.Abs(crossing.Site.X - position.X) < 20 && Math.Abs(crossing.Site.Y - position.Y) < 20) return true;
        }
        return false;
    }

    int ICountrysideSurroundings.CopyDestinations(Span<WorldPos> buffer)
    {
        var n = Math.Min(_aheadCount, buffer.Length);
        _ahead.AsSpan(0, n).CopyTo(buffer);
        return n;
    }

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

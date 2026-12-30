using Gde.Core;

namespace Gde.Traffic;

public sealed partial class TrafficSystem
{
    private const int RefillTicks = 6, PlayerSlots = 64;
    private const double RoadPerVehicle = 70;
    private const int MinimumPerPlayer = 4, AttemptsPerRefill = 40, SpawnsPerRefill = 4;

    /// <summary>Players whose surroundings have had their first fill.</summary>
    private readonly PlayerId?[] _primed = new PlayerId?[PlayerSlots];

    private void ManagePopulation(SimContext context)
    {
        var players = context.Players;
        var connected = 0;
        for (var i = 0; i < players.Count; i++)
            if (players[i].Connected) connected++;

        for (var v = 0; v < _vehicles.Length; v++)
        {
            if (!_vehicles[v].Alive) continue;
            Rough(v, out var x, out var y);
            var nearest = NearestPlayer(players, x, y);
            if (nearest > _settings.Despawn || (_vehicles[v].Wait > 90 && nearest > 60)) _vehicles[v].Alive = false;
        }

        for (var i = 0; i < PlayerSlots; i++)
            if (_primed[i] is { } id && context.Find(id) is not { Connected: true }) _primed[i] = null;
        if (connected == 0) return;

        for (var i = 0; i < players.Count; i++)
        {
            var player = players[i];
            if (!player.Connected) continue;
            var first = Array.IndexOf(_primed, player.Id) < 0;
            // spread the refills of several players over different ticks
            if (!first && (context.Tick + i) % RefillTicks != 0) continue;
            if (first && Array.IndexOf(_primed, null) is var free and >= 0) _primed[free] = player.Id;
            Refill(context, player.Position, VehicleKind.Car, connected, first);
            Refill(context, player.Position, VehicleKind.Bike, connected, first);
        }
    }

    private const double CentreX = 191.86, CentreY = 138.11;

    // full in the centre from the morning rush to the evening, fading out a kilometre from it
    private static double CityBikes(WorldPos at, double hour)
    {
        var d = Math.Sqrt((at.X - CentreX) * (at.X - CentreX) + (at.Y - CentreY) * (at.Y - CentreY));
        var near = Math.Clamp((1400 - d) / 700, 0, 1);
        var h = (hour % 24 + 24) % 24;
        var day = Math.Clamp(Math.Min(h - 7, 21 - h) / 1.5, 0, 1);
        return 1 + 1.2 * near * day;
    }

    private static double NearestPlayer(IReadOnlyList<Player> players, double x, double y)
    {
        var best = double.MaxValue;
        for (var i = 0; i < players.Count; i++)
        {
            if (!players[i].Connected) continue;
            var (dx, dy) = (players[i].Position.X - x, players[i].Position.Y - y);
            best = Math.Min(best, dx * dx + dy * dy);
        }
        return Math.Sqrt(best);
    }

    private void Refill(SimContext context, WorldPos centre, VehicleKind kind, int connected, bool first)
    {
        var car = kind == VehicleKind.Car;
        var cap = car ? _settings.MaxCars : _settings.MaxBikes;
        var wanted = Math.Min(car ? _settings.CarsPerPlayer : _settings.BikesPerPlayer, cap / connected);

        var reach = (int)Math.Ceiling(_settings.SpawnMax / TrafficNetwork.CellSize);
        var ci = (int)Math.Floor(centre.X / TrafficNetwork.CellSize);
        var cj = (int)Math.Floor(centre.Y / TrafficNetwork.CellSize);
        double metres = 0;
        for (var i = ci - reach; i <= ci + reach; i++)
        for (var j = cj - reach; j <= cj + reach; j++)
            if (_network.CellAt(i, j) is { } cell) metres += car ? cell.CarMetres : cell.BikeMetres;
        if (metres <= 0) return;
        // a hamlet with two short roads takes fewer vehicles than a city grid
        wanted = Math.Min(wanted, Math.Max(MinimumPerPlayer, (int)Math.Ceiling(metres / RoadPerVehicle)));
        wanted = Math.Min(cap, (int)Math.Round(wanted * (car ? _carDensity * CheatCars : _bikeDensity * CheatBikes) * DifficultyDensity * StreetDensity));
        // the Stad bikes: in and round the centre there are far more cyclists than cars by day
        if (!car && Conditions is not null) wanted = Math.Min(cap, (int)Math.Round(wanted * CityBikes(centre, Conditions().Hour)));
        if (Fleet is not null && Conditions is not null)
        {
            var (hour, wet) = Conditions();
            wanted = (int)Math.Round(wanted * HourShare(centre, car, hour, wet));
        }

        if (Skies is not null)
        {
            // the cells hold the road of a wide square, the walkers count only what is round them
            var place = Gde.Leisure.Busyness.PlaceAt(centre.X, centre.Y, Neighbourhoods, metres / 4);
            var sky = Skies(centre.X, centre.Y);
            wanted = Math.Min(cap, (int)Math.Round(wanted * (car ? Gde.Leisure.Busyness.Cars(place, sky) : Gde.Leisure.Busyness.Bikes(place, sky))));
        }

        int near = 0, total = 0;
        for (var v = 0; v < _vehicles.Length; v++)
        {
            if (!_vehicles[v].Alive || _vehicles[v].Kind != kind) continue;
            total++;
            Rough(v, out var x, out var y);
            var (dx, dy) = (x - centre.X, y - centre.Y);
            if (dx * dx + dy * dy <= _settings.Despawn * _settings.Despawn) near++;
        }

        var budget = first ? wanted : SpawnsPerRefill;
        var min = first ? _settings.FirstSpawnMin : _settings.SpawnMin;
        var random = context.Random;
        for (var attempt = 0; attempt < (first ? wanted * 8 : AttemptsPerRefill) && near < wanted && total < cap && budget > 0; attempt++)
        {
            var angle = random.NextDouble() * Math.Tau;
            var radius = Math.Sqrt(min * min + random.NextDouble() * (_settings.SpawnMax * _settings.SpawnMax - min * min));
            var cell = _network.CellAt(
                (int)Math.Floor((centre.X + Math.Cos(angle) * radius) / TrafficNetwork.CellSize),
                (int)Math.Floor((centre.Y + Math.Sin(angle) * radius) / TrafficNetwork.CellSize));
            if (cell is null) continue;
            var edges = car ? cell.CarEdges : cell.BikeEdges;
            if (edges.Length == 0) continue;
            var e = edges[random.Below(edges.Length)];
            // the ring draws more cars than an alley
            if (car && random.NextDouble() * 3.5 > 0.5 + _network.Rank[e]) continue;
            if (!TrySpawn(context, e, random.NextDouble() * _network.Edges[e].Length, kind, first ? _settings.FirstSpawnMin : _settings.SpawnMin)) continue;
            near++;
            total++;
            budget--;
        }
    }

    // the counted figures where they are loaded, else the rhythm of the fleet
    private double HourShare(WorldPos centre, bool car, double hour, double wet)
    {
        if (Profiles is null || GameDay is null)
            return car ? Fleet!.CarShare(centre.X, centre.Y, hour, wet) : FleetMix.BikeShare(hour, wet);
        var day = GameDay();
        var weekday = Gde.Environment.Calendar.WeekdayOf(day);
        if (!car) return Profiles.Bikes(hour, weekday, day, wet);
        var inCentre = Fleet!.Profile(centre.X, centre.Y) == "centrum";
        var kind = inCentre ? RoadKind.Ring : Neighbourhoods?.At(centre.X, centre.Y) is { Urbanity: >= 4 } ? RoadKind.Village : RoadKind.Street;
        return Profiles.Cars(kind, hour, weekday, day, wet) * (inCentre ? FleetMix.CentreCars : 1);
    }

    private bool TrySpawn(SimContext context, int edge, double s, VehicleKind kind, double minPlayerDistance)
    {
        var from = _network.Nodes[_network.Edges[edge].From];
        var (x, y) = (from.X + _network.DirX[edge] * s, from.Y + _network.DirY[edge] * s);
        // never pop up next to anyone, whoever this spawn is for
        if (NearestPlayer(context.Players, x, y) < minPlayerDistance) return false;
        for (var v = 0; v < _vehicles.Length; v++)
        {
            if (!_vehicles[v].Alive) continue;
            Rough(v, out var ox, out var oy);
            if ((ox - x) * (ox - x) + (oy - y) * (oy - y) < 12 * 12) return false;
        }
        return Place(edge, s, kind, context.Random) != 0;
    }

    private double Offset(int edge, VehicleKind kind)
    {
        var twoWay = _network.Reverse[edge] is var back and >= 0 && _network.Drivable(back, kind);
        // on a one way main road with lanes: the right hand lane
        if (kind == VehicleKind.Car) return twoWay ? 1.5 : _network.Edges[edge].KeepRight;
        var onRoad = _network.CarEdge[edge];
        return onRoad ? 2.3 : twoWay ? 0.6 : 0;
    }
}

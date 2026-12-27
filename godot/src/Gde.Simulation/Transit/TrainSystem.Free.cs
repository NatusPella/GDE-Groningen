using Gde.Core;

namespace Gde.Transit;

/// <summary>A line for the trains outside the timetable: its track and its stops.</summary>
public sealed record FreeLine(string Name, Route Route, IReadOnlyList<(string Stop, double S)> Stops);

/// <summary>
/// The trains on the open track (<see cref="AmbientLine"/>, game/js/railway.js stapAmbient) as real trains: in the world
/// around any player, so that the crossings close for them, they hit what stands in their way and a standing one can be
/// taken over. Nobody rides along as a passenger. They follow from the clock, so host and guest see the same.
/// </summary>
public sealed partial class TrainSystem
{
    public const double FreeSight = 800, FreeClear = 220, FreeApart = 90;
    /// <summary>A taken-over free train keeps its id; which way it drove goes into the save.</summary>
    private sealed record Free(AmbientLine Trains, TrainLeg Up, TrainLeg Down);

    private readonly List<Free> _free = [];
    // the call a shown train stands at: for a free train not part of its id
    private readonly int[] _callAt = new int[Capacity];

    public void Roam(IReadOnlyList<FreeLine> lines)
    {
        _free.Clear();
        foreach (var line in lines)
        {
            var route = line.Route;
            var stops = line.Stops.Where(s => s.S >= 0 && s.S <= route.Length).OrderBy(s => s.S).ToList();
            _free.Add(new(new AmbientLine(line.Name, [.. stops.Select(s => s.S)]),
                Leg(line.Name, "heen", route, stops), Leg(line.Name, "terug", route.Reversed(), [.. stops.Select(s => (s.Stop, route.Length - s.S)).Reverse()])));
        }
    }

    private TrainLeg Leg(string name, string way, Route route, IReadOnlyList<(string Stop, double S)> stops) => new()
    {
        Type = DayType.Weekday, Number = $"vrij-{name}-{way}", Destination = name, Line = name, Path = route,
        Calls = [.. stops.Select(s => new PlannedCall(StationIndex(s.Stop), 0, 0, s.S, ""))],
        Crossings = [.. TrainPlan.CrossingsAlong(route, _plan.Crossings)],
    };

    private int StationIndex(string name)
    {
        for (var i = 0; i < _plan.Stations.Count; i++)
            if (_plan.Stations[i].Name == name) return i;
        return -1;
    }

    private bool NearSomebody(WorldPos at, SimContext context)
    {
        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
            if (players[i].Connected && Math.Abs(players[i].Position.X - at.X) < FreeSight && Math.Abs(players[i].Position.Y - at.Y) < FreeSight) return true;
        return false;
    }

    private void Roaming(SimContext context)
    {
        var type = TrainTimetable.TypeOfDay(_clock.Day);
        for (var l = 0; l < _free.Count; l++)
        {
            var line = _free[l];
            for (var i = 0; i < line.Trains.Count; i++)
            {
                var state = line.Trains.At(i, _clock.DaySeconds);
                var up = state.Direction > 0;
                var leg = up ? line.Up : line.Down;
                var along = up ? state.Along : leg.Path.Length - state.Along;
                var (at, _) = leg.Path.At(along);
                var id = new TrainId(type, -1 - l, i);
                if (!NearSomebody(at, context) || Occupied(at) || RideOf(id) is not null) continue;
                var call = 0;
                for (var k = 1; k < leg.Calls.Length; k++)
                    if (Math.Abs(leg.Calls[k].Along - along) < Math.Abs(leg.Calls[call].Along - along)) call = k;
                var standing = state.Speed == 0;
                var station = standing ? leg.Calls[call].Station : -1;
                if (_count < Capacity) _callAt[_count] = call;
                Show(id, leg, along, state.Speed, station, standing, state.HaltLeft, false);
            }
        }
    }

    private bool Occupied(WorldPos at)
    {
        for (var i = 0; i < _count; i++)
            if (_trains[i].Position.DistanceTo(at) < (_trains[i].Free ? FreeApart : FreeClear)) return true;
        return false;
    }
}

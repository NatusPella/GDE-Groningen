using Gde.Core;
using Gde.Game.VehicleModels;
using Gde.Transit;
using Godot;

namespace Gde.Game.Transit;

/// <summary>
/// Trains on the open track (<see cref="AmbientLine"/>). Only to look at: they follow from the clock, so they are the same
/// for every player, and they step aside for a timetabled train.
/// </summary>
public sealed class AmbientTrainView
{
    private const double Sight = 800, Clear = 220, Apart = 90;
    private readonly TransitData _data;
    private readonly Func<double, double, double> _ground;
    private readonly ExtraFleet _cars;
    private readonly List<(RailLine Line, AmbientLine Trains)> _lines = [];
    private readonly List<WorldPos> _placed = [];

    public AmbientTrainView(Node parent, TransitData data, Func<double, double, double> ground)
    {
        (_data, _ground) = (data, ground);
        _cars = new ExtraFleet(parent, 96);
        foreach (var line in data.Lines)
            _lines.Add((line, new AmbientLine(line.Name, [.. line.Stops.Where(s => !s.OffMap && s.S >= 0 && s.S <= line.Route.Length).Select(s => s.S)])));
    }

    /// <param name="seconds">Second of the day of the shared clock.</param>
    public void Draw(double seconds, TrainSystem scheduled, double x, double y, double originX, double originY)
    {
        _cars.Begin();
        _placed.Clear();
        for (var l = 0; l < _lines.Count; l++)
        {
            var (line, trains) = _lines[l];
            for (var i = 0; i < trains.Count; i++)
            {
                var state = trains.At(i, seconds);
                var (at, _) = line.Route.At(state.Along);
                if (Math.Abs(at.X - x) > Sight || Math.Abs(at.Y - y) > Sight || Taken(at, scheduled)) continue;
                _placed.Add(at);
                var set = line.Name.Contains("Intercity") ? TransitScene.Virm
                    : line.Name.Contains("Winschoten") || line.Name.Contains("Veendam") ? TransitScene.Wink : TransitScene.Gtw;
                TransitScene.Consist(_cars, _data, _ground, l * 100 + i, line.Route, state.Along, set, 0);
            }
        }
        _cars.Draw(1, x, y, originX, originY);
    }

    private bool Taken(WorldPos at, TrainSystem scheduled)
    {
        foreach (var train in scheduled.Trains)
            if (train.Position.DistanceTo(at) < Clear) return true;
        foreach (var other in _placed)
            if (other.DistanceTo(at) < Apart) return true;
        return false;
    }
}

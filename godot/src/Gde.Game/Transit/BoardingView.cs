using Gde.Core;
using Gde.Game.Characters;
using Gde.Transit;
using Godot;

namespace Gde.Game.Transit;

/// <summary>Draws the people waiting at bus stops and platforms and getting on and off (game/js/boarding3d.js).</summary>
public sealed partial class BoardingView(GameSession session, TransitScene scene) : Node3D
{
    private const double Reach = 90, Every = 1;
    private const int MostStops = 8, MostWaiting = 3, MostOff = 3;

    private readonly CharacterRenderer _people = CharacterRenderer.CreateStreet(Characters.StreetChannel.Boarding);
    private readonly List<(double X, double Y, double AlongX, double AlongY)> _stops = [];
    private readonly BusView[] _buses = new BusView[16];
    // when each standing vehicle was first seen standing
    private readonly Dictionary<long, double> _standing = [];
    private readonly HashSet<long> _seen = [];
    private double _clock, _look;

    public override void _Ready() => AddChild(_people);

    public void Update(WorldPos at, double originX, double originY, double delta)
    {
        if (GetViewport().GetCamera3D() is not { } camera) return;
        _clock += delta;
        if ((_look -= delta) <= 0)
        {
            _look = Every;
            scene.StopsAround(at.X, at.Y, Reach, _stops);
        }
        _people.Begin();
        _seen.Clear();
        var (day, hour) = (session.Clock.Day, session.Clock.Hour);
        var buses = session.Buses?.Near(at, Reach, _buses) ?? 0;
        for (var s = 0; s < _stops.Count && s < MostStops; s++)
        {
            var stop = _stops[s];
            var seed = Boarding.Seed(stop.X, stop.Y, day, hour);
            BusView? here = null;
            for (var i = 0; i < buses; i++)
                if (_buses[i].AtStop && Math.Abs(_buses[i].Position.X - stop.X) < 14 && Math.Abs(_buses[i].Position.Y - stop.Y) < 14) here = _buses[i];
            // away from the road is to the right of the way the line drives
            double awayX = -stop.AlongY, awayY = stop.AlongX;
            var waiting = Boarding.Waiting(seed, MostWaiting);
            Door door = default;
            var since = 0.0;
            if (here is { } bus)
            {
                double fx = Math.Cos(bus.Heading), fy = Math.Sin(bus.Heading);
                // the front door on the kerb side of the drawn bus, which keeps right of its line
                door = new Door(bus.Position.X + fx * 4 - fy * 3.1, bus.Position.Y + fy * 4 + fx * 3.1, -fy, fx);
                since = Since(bus.Id.Line * 1_000_000L + bus.Id.Run * 2L + (bus.Id.Direction > 0 ? 0 : 1));
            }
            for (var i = 0; i < waiting; i++)
            {
                var spot = Boarding.Spot(seed, i, stop.X, stop.Y, stop.AlongX, stop.AlongY, awayX, awayY);
                var person = here is null ? new Traveller(spot.X, spot.Y, Math.Atan2(-awayY, -awayX), false, true)
                    : Boarding.GettingOn(door, spot, i, since);
                Show(seed + i, person);
            }
            if (here is null) continue;
            var off = Boarding.Waiting(seed + 7, MostOff);
            for (var i = 0; i < off; i++) Show(seed + 1000 + i, Boarding.GettingOff(door, seed, i, since));
        }
        Platforms(at, day, hour);
        foreach (var key in _standing.Keys)
            if (!_seen.Contains(key)) _standing.Remove(key);
        _people.Draw(1, originX, originY, camera, delta);
    }

    private void Platforms(WorldPos at, int day, double hour)
    {
        if (session.Trains is not { } trains) return;
        foreach (var train in trains.Trains)
        {
            if (!train.Boardable || train.Position.DistanceTo(at) > Reach) continue;
            var path = train.Leg.Path;
            var (middle, heading) = path.At(train.Along);
            double fx = Math.Cos(heading), fy = Math.Sin(heading), outX = -fy, outY = fx;
            var seed = Boarding.Seed(middle.X, middle.Y, day, hour);
            var since = Since(-1 - (((long)train.Id.Type * 10_000 + train.Id.Leg) * 1000 + train.Id.Call));
            var waiting = 1 + Boarding.Waiting(seed, 4);
            var off = Boarding.Waiting(seed + 7, 4);
            for (var i = 0; i < Math.Max(waiting, off); i++)
            {
                // one door every other traveller, spread over the train
                var (p, _) = path.At(train.Along + (i % 3 - 1) * (train.Leg.HalfLength - 4));
                var door = new Door(p.X + outX * 1.45, p.Y + outY * 1.45, outX, outY);
                if (i < waiting)
                {
                    var spot = Boarding.Spot(seed, i, p.X + outX * 3, p.Y + outY * 3, fx, fy, outX, outY);
                    Show(seed + i, Boarding.GettingOn(door, spot, i / 3, since));
                }
                if (i < off) Show(seed + 1000 + i, Boarding.GettingOff(door, seed, i / 3, since));
            }
        }
    }

    private double Since(long vehicle)
    {
        _seen.Add(vehicle);
        if (!_standing.TryGetValue(vehicle, out var from)) _standing[vehicle] = from = _clock;
        return _clock - from;
    }

    private void Show(long id, Traveller person)
    {
        if (!person.Seen) return;
        var height = session.World.GroundHeight(person.X, person.Y);
        _people.Set(id, new WorldPos(person.X, person.Y, height), person.Heading, person.Walking ? Boarding.WalkSpeed : 0, (int)(id & 0x7fffffff));
    }
}

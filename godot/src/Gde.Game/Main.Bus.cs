using Gde.Core;
using Gde.Game.Characters;
using Gde.Game.Transit;
using Gde.Transit;
using Gde.Vehicles;

namespace Gde.Game;

/// <summary>Riding a bus: the inside view, and those who stand up in it as everybody else sees them.</summary>
public partial class Main
{
    private BusRideView? _busView;
    // who was drawn on their feet in a bus last frame: back in the hands of the vehicle when they sit
    private readonly HashSet<int> _onTheirFeet = [], _feetNow = [];

    private void SetupBus()
    {
        if (_session.Cabin is null) return;
        AddChild(_busView = new BusRideView(_session, Me, BusOf, player => PersonStyle.Of(_session.Wardrobe, player), Translate, Send));
    }

    // the vehicle not to draw while its inside is shown: a driven bus, or the real bus of a run one rides
    private long HiddenBus => _busView is { HiddenScheduled: not 0 } && _session.Buses is { } buses && buses.Riding(Me) is { } id && buses.Find(id) is { Vehicle: > 0 } bus
        ? bus.Vehicle : _busView?.HiddenVehicle ?? 0;

    /// <summary>The bus somebody rides, where it is drawn on this screen.</summary>
    private BusSeen? BusOf(PlayerId player)
    {
        if (SeatOf(player) is var (vehicle, seat))
            return vehicle.Spec.Family == VehicleFamily.Bus
                ? new BusSeen(new BusRide(vehicle.Spec.Id, vehicle.Id, seat), vehicle.Position, vehicle.Heading) : null;
        if (_session.Buses is not { } buses || buses.Riding(player) is not { } id || buses.Find(id) is not { } bus) return null;
        // where the bus is drawn: right of the middle of its line
        var at = new WorldPos(bus.Position.X - Math.Sin(bus.Heading) * TransitScene.Lane, bus.Position.Y + Math.Cos(bus.Heading) * TransitScene.Lane, bus.Position.Height);
        return new BusSeen(new BusRide(CabinSystem.Scheduled, CabinSystem.KeyOf(id), -1), at, bus.Heading);
    }

    // whoever stands in a bus seen from the street is drawn where they stand, not on their chair
    private void BusStanders()
    {
        if (_session.Cabin is not { } cabin) return;
        _feetNow.Clear();
        var players = _session.Simulation.Players;
        for (var i = 0; i < players.Count; i++)
        {
            var player = players[i].Id;
            if (cabin.Of(player) is not { Standing: true } spot || BusOf(player) is not { } bus || bus.Ride.Key != spot.Key) continue;
            _feetNow.Add(player.Value);
            _people.Boarding.Add(player.Value);
            if (_busView is { Inside: true }) continue;
            var (c, s) = (Math.Cos(bus.Heading), Math.Sin(bus.Heading));
            var at = new WorldPos(bus.At.X + spot.X * c - spot.Z * s, bus.At.Y + spot.X * s + spot.Z * c, bus.At.Height + BusInterior.FloorY);
            _people.Show(player, at, bus.Heading + spot.Facing, 0, PersonStyle.Of(_session.Wardrobe, player), CharacterAction.Move);
        }
        foreach (var gone in _onTheirFeet)
        {
            if (_feetNow.Contains(gone)) continue;
            _people.Boarding.Remove(gone);
            _people.Hide(new PlayerId(gone));
        }
        _onTheirFeet.Clear();
        _onTheirFeet.UnionWith(_feetNow);
    }

    /// <summary>Stand up or sit down, in the menu of things to do.</summary>
    private void CollectBus()
    {
        if (_busView?.Action() is { } offer) Self().Add(Way((offer.Prompt, () => Send(offer.Command)), "use", "bus"));
    }
}

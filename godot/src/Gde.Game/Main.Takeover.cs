using Gde.Breakables;
using Gde.Core;
using Gde.Police;
using Gde.Traffic;
using Gde.Vehicles;
using Gde.World;

namespace Gde.Game;

/// <summary>Taking what is on the street but no vehicle yet: police vehicles, cyclists and the bicycles of the scenery.</summary>
public partial class Main
{
    private const double SceneryReach = 1.8, ParkedScooterReach = 1.6;
    private readonly List<Prop> _scooters = [];

    private (string Prompt, Action Do)? PoliceAction(WorldPos at) =>
        _session.Police.Takeable(at) is { } unit ? TakePolice(at, unit.Id, unit.Kind == PoliceUnitKind.Horse) : null;

    private (string Prompt, Action Do) TakePolice(WorldPos at, int unit, bool horse) => horse
        ? (T("street.take.horse"), () => _hud?.Say("street.take.horse.no"))
        : (T("street.take.police"), () =>
        {
            Send(new TakePoliceVehicle(Me, unit));
            _audio?.PlayCarDoor(at);
        });

    private (string Prompt, Action Do) TakeFromTraffic(WorldPos at, long id, bool bike) => (T(bike ? "street.take.bike" : "street.take"), () =>
    {
        Send(new TakeTrafficCar(Me, id));
        if (!bike) _audio?.PlayCarDoor(at);
    });

    // a standing bicycle or scooter, one ridden by somebody of the leisure life, or a car of the Forum garage
    private (string Prompt, Action Do)? SceneryAction(WorldPos at)
    {
        var height = _walkZ;
        if (_streamer.BikeNear(at.X, at.Y, height, SceneryReach) is { } bike)
            return Scenery("street.take.bike", new TakeScenery(Me, bike.Key, new WorldPos(bike.X, bike.Y, height), bike.Heading, bike.Model, bike.Colour, bike.Lying));
        _scooters.Clear();
        _session.Breakables.Field.Near(at.X, at.Y, ParkedScooterReach, _scooters);
        foreach (var prop in _scooters)
        {
            if (prop.Kind != InstanceKind.Scooter || _session.Breakables.Broken.ContainsKey(prop.Key) || Math.Abs(prop.Z - height) > 2.5
                || at.DistanceTo(new WorldPos(prop.X, prop.Y)) > ParkedScooterReach) continue;
            var paint = _streamer.TintOf(prop.Key) is { } tint ? (int)(tint.ToRgba32() >> 8) : 0;
            return Scenery("street.take.scooter", new TakeScenery(Me, prop.Key, new WorldPos(prop.X, prop.Y, height), Math.Atan2(prop.Hy, prop.Hx), "snorscooter", paint));
        }
        if (_outdoor?.RiderNear(at.X, at.Y, SceneryReach) is { } rider)
            return Scenery(rider.Motor ? "street.take.motor" : "street.take.bike",
                new TakeScenery(Me, rider.Key, rider.At with { Height = height }, rider.Heading, rider.Model, rider.Colour));
        if (_forum?.CarNear(at.X, at.Y, height) is { } car)
            return Scenery("street.take.car", new TakeScenery(Me, car.Key, new WorldPos(car.X, car.Y, car.Height), car.Heading, car.Model, car.Colour));
        return null;
    }

    private (string Prompt, Action Do) Scenery(string prompt, TakeScenery take) => (T(prompt), () => Send(take));
}

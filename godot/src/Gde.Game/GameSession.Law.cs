using Gde.Core;
using Gde.Police;
using Gde.Traffic;
using Gde.Vehicles;
using Access = Gde.World.Access;

namespace Gde.Game;

/// <summary>The rules of the road and what they need to know about each player.</summary>
public sealed partial class GameSession : ILawSurroundings, IBlueLights, Gde.Pedestrians.IPedestrianGate
{
    public TrafficLawSystem TrafficLaws { get; private set; } = null!;
    private RoadProbe _roadProbe = null!;

    private void AddTrafficLaw(RoadProbe probe)
    {
        _roadProbe = probe;
        Traffic.Fleet = _fleetMix;
        Traffic.Conditions = () => (Clock.Hour, Weather.In(Gde.Environment.Region.Stad).Wet);
        Traffic.Sirens = this;
        Simulation.Add(TrafficLaws = new TrafficLawSystem(Economy.Wallet, Police, this));
        Traffic.HazardsOn = player => Vehicles.VehicleOf(player) is { Hazards: true };
        Traffic.Signalling = player => Vehicles.VehicleOf(player) is { Hazards: false } v && v.Indicator != 0 ? new Gde.Traffic.Blinking(v.Indicator, v.X, v.Y, v.Heading, Math.Abs(v.Speed)) : null;
    }

    bool IPoliceSurroundings.OnTwoWheels(PlayerId player) => Vehicles.VehicleOf(player)?.Spec.Family is
        VehicleFamily.Bicycle or VehicleFamily.Motorcycle or VehicleFamily.Scooter;

    int IBlueLights.Copy(Span<BlueLight> into)
    {
        var count = 0;
        for (var i = 0; i < Police.UnitSlots && count < into.Length; i++)
            if (Police.TryGetUnit(i, out var unit) && unit.Kind is PoliceUnitKind.Patrol or PoliceUnitKind.Interceptor or PoliceUnitKind.Motor && unit.Speed >= 1.5)
                into[count++] = new BlueLight(unit.Position.X, unit.Position.Y, unit.Heading, unit.Speed);
        return count;
    }

    Ride ILawSurroundings.RideOf(PlayerId player)
    {
        if (Vehicles.VehicleOf(player) is not { } vehicle)
            return new Ride(RideMode.Walk, 0, 0);
        // the rules are the driver's to keep
        if (vehicle.Driver != player) return default;
        var mode = vehicle.Spec.Family switch
        {
            VehicleFamily.Boat or VehicleFamily.Plane or VehicleFamily.Helicopter or VehicleFamily.Trailer => RideMode.None,
            VehicleFamily.Bicycle => RideMode.Bike,
            _ => RideMode.Car,
        };
        return new Ride(mode, vehicle.Speed, vehicle.Heading, vehicle.HighBeam);
    }

    bool ILawSurroundings.Exempt(PlayerId player) =>
        Story.MissionOf(player) is not null || SideJobs.RunOf(player) is not null || Activities.RunOf(player) is not null
        || Interiors.InsideOf(player) != 0 || Trains?.Rider(player) is not null || Buses?.Riding(player) is not null
        || Combat.IsDowned(player);

    bool ILawSurroundings.RoadAt(WorldPos where, double heading, out RoadUnder road)
    {
        if (!_roadProbe.TryFind(where, heading, out road)) return false;
        // a car free street lets loading traffic in at set times (#1712)
        if ((road.Access & Access.Car) == 0
            && Gde.World.RoadFeatures.Shipped.Delivery(where.X, where.Y, Gde.Environment.Calendar.WeekdayOf(Clock.Day), Clock.Hour))
            road = road with { Access = road.Access | Access.Car };
        return true;
    }

    bool Gde.Pedestrians.IPedestrianGate.MustWait(double x, double y, double aheadX, double aheadY) =>
        Trains is { } trains && CrossingGate.Entering(trains, x, y, aheadX, aheadY)
        || Traffic.Network.Signals.WalkerWaits(x, y, aheadX, aheadY, Simulation.TickCount * Core.Simulation.TickSeconds);

    bool ILawSurroundings.RanRed(WorldPos from, WorldPos to, double heading, VehicleKind kind) =>
        Traffic.Network.Signals.RanRed(from.X, from.Y, to.X, to.Y, heading, Simulation.TickCount * Core.Simulation.TickSeconds, kind);

    bool ILawSurroundings.DarkOut => Clock.Night > 0.5;
    bool ILawSurroundings.CrossTraffic(WorldPos where, double heading)
    {
        var (sin, cos) = Math.SinCos(heading);
        foreach (var v in Traffic.Vehicles)
        {
            double dx = v.Position.X - where.X, dy = v.Position.Y - where.Y, d = Math.Sqrt(dx * dx + dy * dy);
            // beside you rather than in front or behind
            if (d is >= 1 and <= 28 && Math.Abs(v.Speed) >= 2 && Math.Abs(dx * -sin + dy * cos) / d >= 0.5) return true;
        }
        return false;
    }
    int ILawSurroundings.Indicator(PlayerId player) => Vehicles.VehicleOf(player)?.Indicator ?? 0;
}

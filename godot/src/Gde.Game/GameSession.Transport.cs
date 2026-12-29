using Gde.Vehicles;
using Gde.Game.Craft;
using Gde.Core;
using Gde.Game.Phone;
using Gde.Places;
using Gde.Transit;
using Gde.World;

namespace Gde.Game;

/// <summary>The services behind the phone, journeys from the map, and what the story puts on the phone.</summary>
public sealed partial class GameSession
{
    public PhoneServices PhoneServices { get; private set; } = null!;

    private (double X, double Y)[]? _stations;
    private readonly Gde.Pedestrians.PedestrianView[] _targets = new Gde.Pedestrians.PedestrianView[512];

    private void AddJourneys(NavGraph graph)
    {
        Router? city = null;
        Map.Planning = () => _ = ProvinceRoutes;
        Journeys.Plan = (from, to, mode) => mode switch
        {
            RideMode.Train => Trains is { } trains ? JourneyPaths.Rail(trains.Plan, from, to) : null,
            RideMode.Bus => Buses is { } buses ? JourneyPaths.Bus(buses.Lines, from, to) : null,
            // the province's roads take seconds to read; until then the city's
            _ => JourneyPaths.Road(ProvinceRoutes is { IsCompletedSuccessfully: true } province ? province.Result : city ??= new Router(graph), from, to),
        };
        Map.Journey = Journeys.Start;
        Simulation.Add(Journeys);
    }

    private void AddTransportServices()
    {
        // the profile is older than the craft
        Craft.Duty.Options = Profile.Options;
        Craft.School.Options = Profile.Options;
        Craft.Pigeons.Hits = (x, y) =>
        {
            var count = Pedestrians.CopyTo(_targets, Simulation.TickCount);
            for (var i = 0; i < count; i++)
                if (Math.Abs(_targets[i].X - x) < 2 && Math.Abs(_targets[i].Y - y) < 2) return true;
            return false;
        };
        Craft.Pigeons.Blocked = (x, y) => World.Terrain?.InBuilding(x, y) ?? false;
        Craft.Pigeons.Targets = PigeonTargets;
        Vehicles.RunBlocked = (x, y) => World.Terrain is { } ground && (ground.InBuilding(x, y) || ground.IsWater(x, y));
        Craft.Pigeons.Rides = (x, y) =>
        {
            var all = Vehicles.Vehicles;
            for (var i = 0; i < all.Count; i++)
                if (Math.Abs(all[i].X - x) < 4 && Math.Abs(all[i].Y - y) < 4)
                    return all[i].Spec.Family switch { VehicleFamily.Bus => "bus", VehicleFamily.Boat => "boot", VehicleFamily.Car or VehicleFamily.Truck => "auto", _ => null };
            var cars = Traffic.Vehicles;
            foreach (var car in cars)
                if (Math.Abs(car.Position.X - x) < 4 && Math.Abs(car.Position.Y - y) < 4) return "auto";
            return null;
        };
        PhoneServices = new PhoneServices(Economy.Wallet, player =>
            Story.MissionOf(player) is not null ? new TextKey("phone.busy") : Map.TravelBlock?.Invoke(player))
        {
            Walkable = (x, y) => World.Terrain!.CanStand(x, y, World.GroundHeight(x, y)),
        };
        PhoneServices.RankDistance = at => PlaceCatalog.Sites.Nearest(SiteSet.Of(SiteKind.Taxi), at.X, at.Y) is var i && i >= 0
            ? Math.Sqrt(Math.Pow(PlaceCatalog.Sites[i].X - at.X, 2) + Math.Pow(PlaceCatalog.Sites[i].Y - at.Y, 2)) : 2500;
        Simulation.Add(PhoneServices);
        Map.Wallet = Economy.Wallet;
        Map.PassTime = Clock.Travel;
        // read at the first journey: public transport is loaded later
        Map.Rides = (from, to) => TravelOptions.Find(from, to,
            _stations ??= [.. (Transit?.Stations ?? []).Select(s => (s.X, s.Y))], Transit?.Buses ?? []);
        // free-play messages wait until the action is over (freeplayphone.js)
        Phone.Busy = player => Police.Status(player).Stars > 0 || Story.MissionOf(player) is not null || Activities.RunOf(player) is { Done: false };
        Map.RideLines = (from, to) => TravelOptions.Lines(from, to,
            _stations ??= [.. (Transit?.Stations ?? []).Select(s => (s.X, s.Y))], Transit?.Buses ?? []);
        Phone.Lead = player => Story.CurrentStep(player) is { Lead: { } lead, LeadSpeaker: { } speaker }
            ? (new TextKey(speaker), new TextKey(lead)) : null;
    }
}

public sealed partial class GameSession
{
    private readonly Gde.Story.StoryGuide _pigeonGuide = new();
    private readonly List<PigeonTarget> _pigeonTargets = [];

    /// <summary>The knots of Jelle's flag (M24): the spots of the running stage, reached on foot or from the air.</summary>
    public (string Signal, IReadOnlyList<PigeonTarget> Targets)? PigeonTargets(Gde.Core.PlayerId player)
    {
        if (Story.MissionOf(player) is not { } run || run.Current.Signal is not { } signal || !signal.StartsWith("pigeon:", StringComparison.Ordinal)) return null;
        if (!StoryWorld.Describe(player, Simulation.TickCount, _pigeonGuide)) return null;
        _pigeonTargets.Clear();
        foreach (var spot in _pigeonGuide.Spots)
            if (spot.Id is { } id)
                _pigeonTargets.Add(new PigeonTarget(id, spot.X, spot.Y, spot.Radius, spot.High > 0 ? spot.Low : 0, spot.High > 0 ? spot.High : 120));
        return (signal, _pigeonTargets);
    }
}

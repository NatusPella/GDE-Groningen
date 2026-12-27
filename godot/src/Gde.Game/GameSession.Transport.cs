using Gde.Core;
using Gde.Game.Phone;
using Gde.Places;
using Gde.Transit;

namespace Gde.Game;

/// <summary>The services behind the phone, journeys from the map, and what the story puts on the phone.</summary>
public sealed partial class GameSession
{
    public PhoneServices PhoneServices { get; private set; } = null!;

    private (double X, double Y)[]? _stations;
    private readonly Gde.Pedestrians.PedestrianView[] _targets = new Gde.Pedestrians.PedestrianView[512];

    private void AddTransportServices()
    {
        Craft.Pigeons.Hits = (x, y) =>
        {
            var count = Pedestrians.CopyTo(_targets, Simulation.TickCount);
            for (var i = 0; i < count; i++)
                if (Math.Abs(_targets[i].X - x) < 2 && Math.Abs(_targets[i].Y - y) < 2) return true;
            return false;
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
        Phone.Lead = player => Story.CurrentStep(player) is { Lead: { } lead, LeadSpeaker: { } speaker }
            ? (new TextKey(speaker), new TextKey(lead)) : null;
    }
}

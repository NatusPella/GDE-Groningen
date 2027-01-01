using Gde.Core;
using Gde.Folk;
using Gde.Places;
using Gde.Traffic;
using Gde.Transit;

namespace Gde.Game;

/// <summary>Who works and buys on the trains, the street characters, the entries after a conquest and the drivers' temper.</summary>
public sealed partial class GameSession
{
    public TrainCrewSystem? Crew { get; private set; }
    /// <summary>Who sits and stands where inside the buses.</summary>
    public CabinSystem? Cabin { get; private set; }
    public TicketSystem? Tickets { get; private set; }
    public StreetFolkSystem StreetFolk { get; private set; } = null!;
    public ParadeSystem Parades { get; private set; } = null!;

    private void AddFolk()
    {
        if (Trains is { } trains)
        {
            Crew = new TrainCrewSystem(trains, Economy.Wallet);
            trains.EmergencyBrake = Crew.Braking;
            Tickets = new TicketSystem(trains.Plan, Clock, Economy.Wallet, player => Police.Status(player).Stars > 0);
            Simulation.Add(Crew);
            Simulation.Add(Tickets);
        }
        StreetFolk = new StreetFolkSystem(Clock, Economy.Wallet);
        Simulation.Add(StreetFolk);
        Parades = new ParadeSystem(
            id => PlaceCatalog.Area(id) is { Level: >= AreaLevel.Town } area
                ? new ParadeArea(id, area.Name, PlaceName(area.Name), area.X, area.Y) : null,
            Sights,
            player => Story.MissionOf(player) is not null || Police.Status(player).Stars > 0 || SideJobs.RunOf(player) is not null
                || Activities.RunOf(player) is not null || Trains?.Rider(player) is not null
                || Vehicles.VehicleOf(player) is { } v && Math.Abs(v.Speed) > 1);
        Simulation.Add(Parades);
        Simulation.Add(new TrafficReactSystem(Traffic, Vehicles));
        Simulation.Add(new BailOutSystem(Traffic, Vehicles, Pedestrians) { Busy = car => Rage?.Rages.Any(r => r.Car == car) == true });
    }

    private void Sights(ParadeArea area, List<ParadeStop> found)
    {
        const double reach = 600;
        Span<int> sites = stackalloc int[32];
        var count = PlaceCatalog.Sites.Query(area.X - reach, area.Y - reach, area.X + reach, area.Y + reach, SiteSet.Of(SiteKind.Landmark, SiteKind.Park), sites);
        var region = PlaceCatalog.Area(area.Id)!;
        for (var i = 0; i < count && i < sites.Length && found.Count < 4; i++)
        {
            var site = PlaceCatalog.Sites[sites[i]];
            if (region.Contains(site.X, site.Y)) found.Add(new ParadeStop(site.X, site.Y, found.Count % 2 == 0 ? 2.5 : 14));
        }
    }
}

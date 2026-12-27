using Gde.CityLife;
using Gde.Core;
using Gde.Places;

namespace Gde.Game;

/// <summary>The village outings and the Ommeland passport, the nightlife at the doors and the opening hours.</summary>
public sealed partial class GameSession : IVillageFacts
{
    private const double ShopDoor = 8;

    public CityLifeData CityLifeData { get; private set; } = null!;
    public VillageSystem Villages { get; private set; } = null!;
    public NightlifeSystem Nightlife { get; private set; } = null!;

    private void AddCityLife(string dataDirectory)
    {
        CityLifeData = CityLifeData.Load(Path.Combine(dataDirectory, "citylife"));
        Villages = new VillageSystem(CityLifeData, Economy.Wallet, Vehicles, this);
        Simulation.Add(Villages);
        Nightlife = new NightlifeSystem(VenuesNear, (x, y) => !World.Terrain!.InBuilding(x, y) && !World.Terrain.IsWater(x, y),
            () => Weather.In(Gde.Environment.Region.Stad).Wet, () => Gde.Environment.Calendar.WeekdayOf(Clock.Day));
        Simulation.Add(Nightlife);
        InteriorSurroundings.ShutNow = Shut;
    }

    /// <summary>The cafés, snack bars and churches around a point.</summary>
    public void VenuesNear(double x, double y, List<Venue> into)
    {
        const double reach = Gde.CityLife.Nightlife.MaxDistance;
        Span<int> found = stackalloc int[64];
        var count = PlaceCatalog.Sites.Query(x - reach, y - reach, x + reach, y + reach, SiteSet.Of(SiteKind.Eatery), found);
        for (var i = 0; i < count && i < found.Length; i++)
        {
            var site = PlaceCatalog.Sites[found[i]];
            if (site.Sub is "cafe" or "snackbar") into.Add(new Venue(site.Sub == "cafe" ? VenueKind.Cafe : VenueKind.Snack, site.X, site.Y));
        }
        foreach (var church in CityLifeData.Churches)
            if (Math.Abs(church.X - x) < reach && Math.Abs(church.Y - y) < reach) into.Add(new Venue(VenueKind.Church, church.X, church.Y));
    }

    // a shut door is atmosphere and never a lock on the game: whoever is at work, on a mission or the owner gets in
    private bool Shut(PlayerId player, Gde.Interiors.InteriorPlan plan) =>
        !OpeningHours.Open(plan.Kind, plan.Variant, Clock.Hour)
        && Story.MissionOf(player) is null && SideJobs.RunOf(player) is null
        && PlaceCatalog.ShopAt(plan.Door.X, plan.Door.Y, ShopDoor) is null
        && (InteriorSurroundings.Buildings.Info(plan.Building) is not { } info || Business.Premises.Find(player, info.PropertyId) is null);

    IReadOnlyCollection<string> IVillageFacts.Set(PlayerId player, string set) => Progress.Discovered(player, set);
    IEnumerable<string> IVillageFacts.Finds(PlayerId player) => RegionLife.Found(player);
    bool IVillageFacts.SeenAgenda(PlayerId player, string id) => Services.Agenda.Seen(player, id);
    bool IVillageFacts.Wanted(PlayerId player) => Police.Status(player).Stars > 0;
    bool IVillageFacts.OnMission(PlayerId player) => Story.MissionOf(player) is not null;
    string? IVillageFacts.StreekAt(double x, double y) => StreekAt(x, y);
}

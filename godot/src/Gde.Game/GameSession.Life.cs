using Gde.Activities;
using Gde.Core;
using Gde.Pedestrians;
using Gde.Places;

namespace Gde.Game;

/// <summary>The living street: overheard talk, the residents and who knows them, encounters and finds, onlookers.</summary>
public sealed partial class GameSession
{
    // the middle of the city and how far residents live from it (metres)
    private const double CityX = 191.86, CityY = 138.11, CityReach = 2500;

    public Acquaintances Acquaintances { get; private set; } = null!;
    public RegionLifeSystem RegionLife { get; private set; } = null!;

    string IPedestrianEnvironment.Region(WorldPos where) => StreekAt(where.X, where.Y);

    private void AddLife(string dataDirectory)
    {
        var content = LifeContent.Load(Path.Combine(dataDirectory, "life"));
        Acquaintances = new Acquaintances(content)
        {
            Day = () => Clock.Day,
            Gift = (player, food) => Economy.Shop.AddFood(player, food, 1),
        };
        Simulation.Add(Acquaintances);
        Pedestrians.Use(content, ResidentPool(), Acquaintances);
        RegionLife = new RegionLifeSystem(content, StreekAt, Economy.Wallet,
            player => Story.MissionOf(player) is not null || SideJobs.RunOf(player) is not null || Activities.RunOf(player) is not null);
        Simulation.Add(RegionLife);
        Simulation.Add(new Onlookers());
    }

    private ResidentPlaces ResidentPool()
    {
        static bool InCity(double x, double y) => (x - CityX) * (x - CityX) + (y - CityY) * (y - CityY) < CityReach * CityReach;
        var sites = Enumerable.Range(0, PlaceCatalog.Sites.Count).Select(i => PlaceCatalog.Sites[i]).Where(s => InCity(s.X, s.Y)).ToArray();
        WorldPos[] Of(params SiteKind[] kinds) => [.. sites.Where(s => kinds.Contains(s.Kind)).Select(s => new WorldPos(s.X, s.Y))];
        return new ResidentPlaces(
            [.. PlaceCatalog.Safehouses.Where(h => InCity(h.X, h.Y)).Select(h => new WorldPos(h.X, h.Y))],
            Of(SiteKind.Garage, SiteKind.Hospital, SiteKind.GpPost, SiteKind.Doctors, SiteKind.Pharmacy, SiteKind.Police, SiteKind.Fire,
                SiteKind.BusStation, SiteKind.Storefront, SiteKind.Landmark),
            Of(SiteKind.Shop, SiteKind.Storefront), Of(SiteKind.Eatery),
            [.. Of(SiteKind.Park), .. Vignettes.Spots.Where(s => s.Id.StartsWith("park_")).Select(s => new WorldPos(s.X, s.Y))],
            [],
            [new(391.97, 116.7), new(398.36, 200.15), new(161.05, 93.31)]);
    }

    /// <summary>A few games draw onlookers; they cheer a medal and leave a little later (crowd.js, kermis_uitslag.js).</summary>
    private sealed class Onlookers : ISystem
    {
        private const double Radius = 11, StayAfter = 8;
        private const int People = 24;
        private static readonly HashSet<string> Watched = ["kermis", "kartbaan", "penalty", "skatepark", "skatefiets", "carbid", "zwembad", "klimtoren", "waterski"];

        private readonly List<(string Key, long Until)> _leaving = [];

        public string Key => "onlookers";

        private static string Name(PlayerId player, string activity) => $"activity:{player.Value}:{activity}";

        public void On(IEvent happened, SimContext context)
        {
            switch (happened)
            {
                case ActivityStarted started when Watched.Contains(started.Activity) && context.Find(started.Player) is { } p:
                    var key = Name(started.Player, started.Activity);
                    for (var i = _leaving.Count - 1; i >= 0; i--)
                        if (_leaving[i].Key == key)
                            _leaving.RemoveAt(i);
                    context.Publish(new CrowdRequested(key, p.Position, Radius, People));
                    break;
                case ActivityFinished finished when Watched.Contains(finished.Activity):
                    if (finished.Medal > 0 || finished.NewRecord) context.Publish(new CrowdCheered(Name(finished.Player, finished.Activity)));
                    _leaving.Add((Name(finished.Player, finished.Activity), context.Tick + (long)(StayAfter / Simulation.TickSeconds)));
                    break;
                case ActivityAborted aborted when Watched.Contains(aborted.Activity):
                    context.Publish(new CrowdDismissed(Name(aborted.Player, aborted.Activity)));
                    break;
            }
        }

        public void Tick(SimContext context)
        {
            for (var i = _leaving.Count - 1; i >= 0; i--)
            {
                if (context.Tick < _leaving[i].Until) continue;
                context.Publish(new CrowdDismissed(_leaving[i].Key));
                _leaving.RemoveAt(i);
            }
        }

        public void Reset() => _leaving.Clear();
    }
}

using System.Text.Json;
using Gde.Core;
using Gde.Economy;
using Gde.Places;
using Gde.Vehicles;

namespace Gde.Game;

/// <summary>The housing market, life at home, the extra counters, vehicle looks and sitting, wired to the world.</summary>
public sealed partial class GameSession
{
    private const double EateryReach = 5, DealerReach = 10, BoatHireReach = 15, WaterSearch = 60;

    public HomeCatalog HomeData { get; private set; } = null!;
    public HousingSystem Housing { get; private set; } = null!;
    public HomeLifeSystem HomeLife { get; private set; } = null!;
    public LeisureSystem Leisure { get; private set; } = null!;
    public LookSystem Looks { get; private set; } = null!;
    public SitSystem Sitting { get; private set; } = null!;

    private Dictionary<string, string>? _placeNames;
    private string _dataDirectory = "";

    private void AddHomes(string dataDirectory)
    {
        _dataDirectory = dataDirectory;
        HomeData = HomeCatalog.Load(Path.Combine(dataDirectory, "home"));
        Housing = new HousingSystem(HomeData, Economy.Wallet) { OfferOfBuilding = OfferOfBuilding };
        Simulation.Add(Housing);
        var lengths = VehicleCatalog.All.ToDictionary(s => s.Id, s => s.Length);
        HomeLife = new HomeLifeSystem(HomeData, Economy.Home, Economy.Garage, Economy.Catalog)
        {
            Health = player => Combat.View(player).Health,
            Armor = player => Combat.View(player).Armor,
            Length = vehicle => lengths.GetValueOrDefault(vehicle, 4),
        };
        Simulation.Add(HomeLife);
        Map.Home = HomeDoor;
        Leisure = new LeisureSystem(HomeData, Economy.Wallet, Economy.Shop)
        {
            Armor = player => Combat.View(player).Armor,
            AtEatery = at => PlaceCatalog.Sites.Nearest(SiteSet.Of(SiteKind.Eatery), at.X, at.Y, EateryReach) >= 0,
            AtTractorDealer = at => PlaceCatalog.ShopAt(at.X, at.Y, DealerReach) is { Sub: "auto" },
            AtBoatHire = at => PlaceCatalog.ShopAt(at.X, at.Y, BoatHireReach) is { Sub: "boot" }
                || PlaceCatalog.Sites.Nearest(SiteSet.Of(SiteKind.BoatRental, SiteKind.Marina), at.X, at.Y, BoatHireReach) >= 0,
            Deliver = DeliverRental,
            Collect = CollectRental,
        };
        Simulation.Add(Leisure);
        Looks = new LookSystem(LookCatalog.Load(Path.Combine(dataDirectory, "vehicles")), Economy.Catalog, Economy.Wallet, Economy.Garage)
        {
            Day = () => Clock.Day,
            Level = (x, y) => PlaceCatalog.ShopAt(x, y, 8) is { Sub: "tuning" or "fietsenmaker" } shop ? GarageLevels.Of(shop.X, shop.Y) : GarageLevels.Most,
        };
        Simulation.Add(Looks);
        Simulation.Add(new Gde.Incidents.IncidentSystem(Economy.Wallet));
        Sitting = new SitSystem { Health = player => Combat.View(player).Health, Stars = player => Police.Status(player).Stars };
        Simulation.Add(Sitting);
    }

    private readonly Dictionary<string, WorldPos> _homeDoors = new(StringComparer.Ordinal);

    /// <summary>The front door of the farm or the museum, or null when there is no free spot.</summary>
    public WorldPos? DoorOfHome(string home)
    {
        if (_homeDoors.TryGetValue(home, out var known)) return known;
        if (HomeData.DoorOf(home, (x, y) => !World.Terrain!.IsWater(x, y) && !World.Terrain!.InBuilding(x, y)) is not { } door) return null;
        return _homeDoors[home] = new WorldPos(door.X, door.Y);
    }

    private WorldPos? HomeDoor(PlayerId player) =>
        Economy.Home.Active(player) is var home && home != HomeSystem.Flat ? DoorOfHome(home) : new WorldPos(HomeStart.WalkX, HomeStart.WalkY);

    private HomeOffer? OfferOfBuilding(long building)
    {
        if (InteriorSurroundings.Buildings.Info(building) is not { Ring.Count: > 2 } b) return null;
        double x = 0, y = 0, twice = 0;
        for (var i = 0; i < b.Ring.Count; i++)
        {
            var (ax, ay) = b.Ring[i];
            var (bx, by) = b.Ring[(i + 1) % b.Ring.Count];
            (x, y, twice) = (x + ax, y + ay, twice + ax * by - bx * ay);
        }
        (x, y) = (x / b.Ring.Count, y / b.Ring.Count);
        var area = PlaceCatalog.AreaAt(AreaLevel.District, x, y) ?? PlaceCatalog.AreaAt(AreaLevel.Town, x, y);
        var district = area is null ? "" : PlaceName(area.Name);
        return HomeOffers.For(building, b.Type, Math.Abs(twice) / 2, b.Height, district, x, y, HomeData.DistrictFactor(district));
    }

    private string PlaceName(TextKey key)
    {
        if (_placeNames is null)
        {
            var file = Path.Combine(_dataDirectory, "..", "text", "places.nl.json");
            _placeNames = File.Exists(file) ? JsonSerializer.Deserialize<Dictionary<string, string>>(File.ReadAllText(file))! : [];
        }
        return _placeNames.GetValueOrDefault(key.Id, "");
    }

    private EntityId? DeliverRental(string spec, WorldPos at)
    {
        var boat = VehicleCatalog.All.FirstOrDefault(s => s.Id == spec) is { Family: VehicleFamily.Boat };
        // rings around the counter: a boat on the water, a tractor on dry ground
        for (var radius = 4.0; radius <= WaterSearch; radius += 2)
            for (var a = 0; a < 16; a++)
            {
                var (dx, dy) = (Math.Cos(a * Math.PI / 8), Math.Sin(a * Math.PI / 8));
                double x = at.X + dx * radius, y = at.Y + dy * radius;
                var fits = boat ? World.Terrain!.IsWater(x, y) && World.Terrain!.IsWater(x + 3, y) && World.Terrain!.IsWater(x - 3, y) && World.Terrain!.IsWater(x, y + 3) && World.Terrain!.IsWater(x, y - 3)
                    : !World.Terrain!.IsWater(x, y) && !World.Terrain!.InBuilding(x, y);
                if (fits) return Vehicles.Spawn(spec, x, y, Math.Atan2(dy, dx) + Math.PI / 2, lent: true).Id;
            }
        return null;
    }

    private bool CollectRental(EntityId id)
    {
        var players = Simulation.Players;
        for (var i = 0; i < players.Count; i++)
            if (Vehicles.VehicleOf(players[i].Id)?.Id == id) return false;
        Vehicles.Remove(id);
        return true;
    }
}

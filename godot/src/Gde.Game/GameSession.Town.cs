using Gde.Core;
using Gde.Town;

namespace Gde.Game;

/// <summary>The city that reacts, the Beppe arc and what happens to property.</summary>
public sealed partial class GameSession
{
    public CityStateSystem CityState { get; private set; } = null!;
    public BeppeSystem Beppe { get; private set; } = null!;

    public Gde.Town.WorldEndsSystem WorldEnds { get; private set; } = null!;

    /// <summary>How fast the player drives, 0 on foot.</summary>
    private double SpeedOfPlayer(Gde.Core.PlayerId player) => Vehicles.VehicleOf(player) is { } car && car.Driver == player ? Math.Abs(car.Speed) : 0;
    public LandSystem Land { get; private set; } = null!;

    private void AddTown(string dataDirectory)
    {
        var data = TownData = TownData.Load(dataDirectory);
        CityState = new CityStateSystem(data, (p, step) => Story.IsDone(p, step), (p, trade) => Economy.Career.Level(p, trade));
        Beppe = new BeppeSystem(data, (p, step) => Story.IsDone(p, step), Economy.Wallet)
        {
            House = InteriorSurroundings.Buildings.Halls.All.FirstOrDefault(h => h.Id == "beppe") is { } hall
                ? new WorldPos(hall.X, hall.Y, World.Terrain!.GroundHeight(hall.X, hall.Y)) : null,
        };
        Land = new LandSystem(data, Business, Economy)
        {
            ParcelDistrict = parcel => Economy.Property.DistrictOf(parcel),
            BuildingDistrict = id => Holdings.Building(id) is { } b ? StreekAt(b.X, b.Y) : "overig",
            PlayerDistrict = id => Simulation.Find(id) is { } p ? StreekAt(p.Position.X, p.Position.Y) : "overig",
        };
        Land.Wire();
        // the premises of a sponsor, and what it earns its owner before a home match
        var takings = Business.Premises.RevenueScale;
        Business.Premises.RevenueScale = (player, shop) => (takings?.Invoke(player, shop) ?? 1) * Football.SponsorTakings(player, shop.Id);
        Football.SponsorPremises = SponsorPremises;
        Simulation.Add(CityState);
        Simulation.Add(Beppe);
        Simulation.Add(Land);
        Simulation.Add(Evening);
        WorldEnds = new Gde.Town.WorldEndsSystem(player => Progress.Discovered(player, Gde.Town.WorldEndsSystem.Set), SpeedOfPlayer);
        Simulation.Add(WorldEnds);
    }

    public TownData TownData { get; private set; } = null!;
    public string StreekOf(double x, double y) => StreekAt(x, y);

    /// <summary>What a guest needs of the town for his own screen.</summary>
    public IPlayerState[] TownStates => [CityState, Beppe, Land, Evening];
}

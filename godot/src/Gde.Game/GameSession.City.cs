using Gde.Core;
using Gde.Pedestrians;
using Gde.Places;
using Gde.Police;
using Gde.Services;

namespace Gde.Game;

/// <summary>What street robbery and greetings need to know of the rest of the game.</summary>
public sealed partial class GameSession : IMuggingSurroundings
{
    public MuggingSystem Muggings { get; private set; } = null!;

    private void AddMuggings()
    {
        Muggings = new MuggingSystem(Economy.Wallet, this);
        Simulation.Add(Muggings);
    }

    string? IMuggingSurroundings.Area(WorldPos where) => PlaceCatalog.AreaAt(AreaLevel.Neighbourhood, where.X, where.Y)?.Id;
    double IMuggingSurroundings.Night => Clock.Night;
    bool IMuggingSurroundings.Clear(WorldPos from, WorldPos to) => World.Clear(from.X, from.Y, to.X, to.Y);

    bool IMuggingSurroundings.CanBeMugged(PlayerId player) =>
        Vehicles.VehicleOf(player) is null && !Combat.IsDowned(player) && Police.Status(player).Stars == 0
        && Story.MissionOf(player) is null && SideJobs.RunOf(player) is null
        && Activities.RunOf(player) is null && Interiors.InsideOf(player) == 0 && Trains?.Rider(player) is null && Buses?.Riding(player) is null && Journeys.Of(player) is null
        && Simulation.Find(player) is { } p && !World.Terrain!.IsWater(p.Position.X, p.Position.Y);

    bool IPedestrianEnvironment.Wanted(PlayerId player) => Police.Status(player).Stars > 0;
    bool IPedestrianEnvironment.Tessa(PlayerId player) => Story.IsTessa(player);
    double IPedestrianEnvironment.Health(PlayerId player) => Combat.View(player).Health;
    int IPedestrianEnvironment.Carries(PlayerId player, string food) => Economy.Shop.Food(player, food);
    void IPedestrianEnvironment.HandOver(PlayerId player, string food) => Economy.Shop.AddFood(player, food, -1);

    double IPedestrianEnvironment.GreetFactor(PlayerId player) => Business.Reputation.GreetFactor(player);
    double IPedestrianEnvironment.StareChance(PlayerId player) => Math.Max(Business.Reputation.StareChance(player),
        Gde.Wardrobe.ClothingRules.OutfitStare(OutfitOf(player), Clock.Hour));

    /// <summary>The whole set or look somebody wears, for what the street says of it.</summary>
    public string? OutfitOf(PlayerId player) =>
        Gde.Wardrobe.ClothingRules.OutfitKey(Wardrobe.Catalog, Wardrobe.HeroOf(player), Wardrobe.EffectiveWorn(player));
    int IPedestrianEnvironment.ExtraWalkers(WorldPos where) => AgendaRules.ExtraWalkers(Services.Catalog, where, Clock.Day, Clock.Hour);

    bool IPedestrianEnvironment.Conquered(PlayerId player, WorldPos where) =>
        PlaceCatalog.AreaAt(AreaLevel.Neighbourhood, where.X, where.Y) is { } area && Muggings.Conquered(player, area.Id);
}

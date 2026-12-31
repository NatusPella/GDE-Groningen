using Gde.Core;

namespace Gde.Game;

public sealed partial class GameSession
{
    /// <summary>Everything a player keeps as their own: what a guest takes along into another game.</summary>
    public IReadOnlyList<ISystem> PersonalSystems =>
    [
        Economy.Wallet, Economy.Partnership, Economy.Career, Economy.Garage, Economy.Shop, Economy.Property, Economy.Farm, Economy.Home, Economy.Moments, Freight,
        Business.Reputation, Business.Premises, Business.Chain, Business.Wagons, Business.Herds, Business.Loans,
        Housing, HomeLife, Leisure, Looks, Wardrobe, Combat, Progress, Exploration, Countryside, Story,
        Economy.Choices, Acquaintances, RegionLife, Craft.School, SideSightings, SideFollowUps, Services.Scenes, Gate, CityState, Beppe, Land, Drachten, Jelle,
        Activities, SideJobs, CollectionRewards, Craft.Aviation,
    ];
}

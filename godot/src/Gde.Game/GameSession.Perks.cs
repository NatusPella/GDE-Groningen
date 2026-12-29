using Gde.Core;
using Gde.Economy;

namespace Gde.Game;

/// <summary>The unlocks of Bezit (#1597), laid over the prices and pay of the systems they make cheaper or better.</summary>
public sealed partial class GameSession
{
    public ActPerkSystem Perks { get; private set; } = null!;

    // after the difficulty, which sets the hooks these build on
    private void AddActPerks()
    {
        Perks = new ActPerkSystem(Economy.Wallet) { Act = player => Story.CurrentStep(player)?.Act ?? 7, GrantSafehouse = GrantSafehouse };
        Simulation.Add(Perks);
        var repair = Economy.Garage.RepairScale;
        Economy.Garage.RepairScale = player => (repair?.Invoke(player) ?? 1) * Perks.RepairFactor(player);
        var land = Economy.Property.PriceScale;
        Economy.Property.PriceScale = player => (land?.Invoke(player) ?? 1) * Perks.LandFactor(player);
        Business.Premises.PriceScale = Economy.Property.PriceScale;
        var pay = Economy.Jobs.Bonus;
        Economy.Jobs.Bonus = player => pay(player) * Perks.JobFactor(player);
        Map.Fare = Perks.Fare;
    }

    // the cheapest safehouse the player does not have yet; the key opens its door like a bought one
    private bool GrantSafehouse(PlayerId player)
    {
        var house = PlaceCatalog.Safehouses
            .Where(s => !Economy.Property.OwnsHouse(player, s.Area) && Economy.Property.HousePrice(player, s.Area) > 0)
            .MinBy(s => (Economy.Property.HousePrice(player, s.Area), s.Id));
        if (house is null) return false;
        Economy.Property.ImportHouse(player, house.Area);
        return true;
    }
}

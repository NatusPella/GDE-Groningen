using Gde.Business;
using Gde.Core;
using Gde.Economy;

namespace Gde.Game;

/// <summary>The cash book, the savings goal and the production chains.</summary>
public sealed partial class GameSession
{
    public LedgerSystem Ledger { get; private set; } = null!;
    public SupplyChainSystem Supply { get; private set; } = null!;

    private void AddBooksAndChains()
    {
        Ledger = new LedgerSystem();
        Simulation.Add(Ledger);
        Supply = new SupplyChainSystem(Business, Economy)
        {
            BuildingAt = id => Holdings.Building(id) is { } b ? (b.X, b.Y) : null,
            ParcelAt = id => HoldingSpot(id) is { } spot ? (spot.X, spot.Y) : null,
        };
        Simulation.Add(Supply);
    }

    /// <summary>What this player could save for now; a finished story counts as the last act.</summary>
    public SavingsGoal? SavingsGoalOf(PlayerId player)
    {
        var act = Story.CurrentStep(player)?.Act ?? 7;
        long? bar = Business.Chain.Owned(player).Count > 0 ? Business.Chain.NextPrice(player) : null;
        // a safehouse of your own is something to save for too (dagstaatbed.js)
        var homes = PlaceCatalog.Safehouses.Where(s => !Economy.Property.OwnsHouse(player, s.Area))
            .Select(s => new SavingsGoal("safehuis", s.Name, Economy.Property.HousePrice(player, s.Area))).Where(g => g.Price > 0);
        var perks = Perks.ForSale(player).Select(p => new SavingsGoal("voordeel", p.Name, p.Price));
        return SavingsGoal.Pick(Economy.Wallet.Balance(player), SavingsGoal.Candidates(Economy, player, act, bar).Concat(homes).Concat(perks));
    }
}

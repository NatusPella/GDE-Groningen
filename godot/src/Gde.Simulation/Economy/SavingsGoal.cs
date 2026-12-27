using Gde.Core;

namespace Gde.Economy;

/// <summary>Something for sale to save for. <see cref="Kind"/> picks the Dutch sentence "savings.where." + kind.</summary>
public readonly record struct SavingsGoal(string Kind, TextKey Name, long Price)
{
    // game/js/spaardoelakten.js: one vehicle per act of the story
    private static readonly (int Act, string Vehicle)[] ActVehicles =
        [(1, "fatbike"), (2, "koopman"), (3, "klusbus"), (4, "wervelwind"), (5, "stormvogel"), (6, "landloper")];

    public long Missing(long money) => Price - Math.Max(0, money);
    public double Share(long money) => Price <= 0 ? 0 : Math.Clamp(Math.Max(0, money) / (double)Price, 0, 0.99);

    /// <summary>
    /// The cheapest thing the player does not have and cannot pay yet (game/js/spaardoel.js): farm machines from the
    /// second act, the next snack bar, the vehicles of the acts so far and furniture. Null when there is nothing left.
    /// Multiplayer: per player; nothing crosses the network, every screen works it out from the shared state.
    /// </summary>
    public static SavingsGoal? Pick(long money, IEnumerable<SavingsGoal> candidates)
    {
        SavingsGoal? best = null;
        foreach (var c in candidates)
            if (c.Price > money && (best is not { } b || c.Price < b.Price || c.Price == b.Price && string.CompareOrdinal(c.Name.Id, b.Name.Id) < 0))
                best = c;
        return best;
    }

    public static IEnumerable<SavingsGoal> Candidates(EconomyModule economy, PlayerId player, int act, long? nextSnackBar)
    {
        if (act >= 2)
            foreach (var m in economy.Catalog.Farm.Machines)
                if (!economy.Farm.OwnsMachine(player, m.Id)) yield return new("machine", new TextKey(m.Name), m.Buy);
        if (nextSnackBar is { } bar) yield return new("snackbar", new TextKey("savings.snackbar"), bar);
        foreach (var (from, id) in ActVehicles)
            if (act >= from && economy.Catalog.Vehicles.TryGetValue(id, out var v) && economy.Garage.Find(player, id) is null)
                yield return new("vehicle", new TextKey(v.Name), v.Price);
        foreach (var f in HomeSystem.Furniture)
            if (economy.Home.SpotOf(player, f.Id) is null) yield return new("furniture", f.Name, f.Price);
    }
}

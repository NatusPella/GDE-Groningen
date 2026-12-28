using Gde.Core;
using Gde.Economy;
using Gde.World;

namespace Gde.Breakables;

/// <summary>
/// A few euros for the street furniture a player knocks over with a vehicle, never more than a little per ten minutes
/// (game/js/omverrules.js). Each player has their own ceiling; people are never part of it.
/// </summary>
public sealed class KnockOverPay(WalletSystem wallet) : ISystem
{
    public const long Ceiling = 25;
    private const double WindowSeconds = 600;

    private readonly Dictionary<PlayerId, List<(long Tick, long Euro)>> _paid = [];

    public string Key => "breakables.pay";

    public static long Worth(InstanceKind kind) => kind switch
    {
        InstanceKind.Bin => 1,
        InstanceKind.BikeRack => 2,
        InstanceKind.Bench => 3,
        _ => 0,
    };

    public void On(IEvent happened, SimContext context)
    {
        if (happened is PropBroken { By: { } by } broken && Worth(broken.Kind) is > 0 and var euro) Pay(by, euro, context);
    }

    // a method of its own: the lambda below would otherwise make every event allocate
    private void Pay(PlayerId by, long euro, SimContext context)
    {
        if (!_paid.TryGetValue(by, out var paid)) _paid[by] = paid = [];
        paid.RemoveAll(p => (context.Tick - p.Tick) * context.Delta >= WindowSeconds);
        var amount = Math.Min(euro, Ceiling - paid.Sum(p => p.Euro));
        if (amount <= 0) return;
        paid.Add((context.Tick, amount));
        wallet.Earn(by, amount, new TextKey("vehicle.omver.pay"), context);
    }

    public void Tick(SimContext context) { }

    public void Reset() => _paid.Clear();
}

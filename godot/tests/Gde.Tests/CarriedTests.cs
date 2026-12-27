using Gde.Core;
using Gde.Economy;
using Gde.Linked;
using Gde.Linked.Multiplayer;

namespace Gde.Tests;

/// <summary>What a guest takes along arrives in the guest's seat and nowhere else.</summary>
public static class CarriedTests
{
    private static GameSession Open() =>
        new(Check.World(), Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "../../../../../data-src")), Path.GetTempPath());

    [Test]
    public static void Carried_FillsOnlyTheGuestsSeat()
    {
        var own = Open();
        var me = new PlayerId(1);
        own.Simulation.Join(me, "Eigen");
        own.Economy.Wallet.Earn(me, 1234, new TextKey("t"), new SimContext(own.Simulation));
        var host = Open();
        var first = new PlayerId(1);
        var guest = new PlayerId(2);
        host.Simulation.Join(first, "Een");
        host.Simulation.Join(guest, "Twee");
        var before = host.Economy.Wallet.Balance(first);
        Carried.Unpack(Carried.Pack(own.Simulation.Save(), me), guest, host.PersonalSystems);
        Check.That(host.Economy.Wallet.Balance(guest) == own.Economy.Wallet.Balance(me), "the guest did not bring the wallet");
        Check.That(host.Economy.Wallet.Balance(first) == before, "somebody else's wallet changed");
        Carried.Unpack([1, 2, 3], guest, host.PersonalSystems);
        Check.That(host.Economy.Wallet.Balance(guest) == own.Economy.Wallet.Balance(me), "rubbish changed the seat");
    }
}

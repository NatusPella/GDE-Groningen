using Gde.Core;
using Gde.Net;

namespace Gde.Tests;

/// <summary>Who owns which seat, and with it whose money and progress.</summary>
public static class NetSeatTests
{
    [Test]
    public static void ANewcomerInALoadedGameGetsAnOwnSeat()
    {
        var rig = new NetRig();
        // a saved game of an earlier session: its host (1) and somebody who played along (2)
        var sim = rig.Side.Sim;
        sim.Join(new PlayerId(2), "Anna");
        sim.Leave(new PlayerId(2));
        var (host, _) = rig.Host.JoinLocal("Baas");
        var guest = rig.Add("Vreemde");
        rig.Run(1);
        Check.Equal(1, host.Value);
        Check.Equal(3, guest.Player.Value, "took over the seat of somebody else");
        Check.Equal("Vreemde", sim.Find(guest.Player)!.Name);
        Check.Equal("Anna", sim.Find(new PlayerId(2))!.Name);
    }

    [Test]
    public static void TheTokenBringsBackTheSameSeat()
    {
        var rig = new NetRig();
        rig.Host.JoinLocal("Baas");
        var first = rig.Add("Gast");
        rig.Run(1);
        first.Leave();
        rig.Run(1);
        var again = rig.Add(options: new ClientOptions(NetRig.Info) { Token = first.Token });
        var stranger = rig.Add("Ander");
        rig.Run(1);
        Check.Equal(first.Player, again.Player);
        Check.That(stranger.Player != first.Player, "a seat handed out twice");
    }
}

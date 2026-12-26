using Gde.Core;
using Gde.Net;

namespace Gde.Tests;

public static class NetHandoverTests
{
    private static (NetSide Side, HostSession Host) TakeOver(ClientSession successor)
    {
        var side = new NetSide();
        var host = HostSession.Resume(successor.Offer!, side.Sim, side.Registry, new HostOptions(NetRig.Info), successor.Player);
        return (side, host);
    }

    [Test]
    public static void PlannedHandoverKeepsTheWholeSimulation()
    {
        var rig = new NetRig { Loss = 0.1, Jitter = 0.02 };
        var (local, localToken) = rig.Host.JoinLocal("Baas");
        var next = rig.Add("Een");
        var other = rig.Add("Twee");
        rig.Run(2);
        rig.Host.Submit(new NetCountCommand(local, 3));
        next.Submit(new NetCountCommand(next.Player, 4));
        // enough state for a save of many packets
        for (var i = 100; i < 1500; i++) rig.Side.Tally.Counts[i] = i;
        rig.Run(1);

        Check.That(rig.Host.BeginHandover(next.Player), "handover refused");
        var tick = rig.Side.Sim.TickCount;
        for (var i = 0; i < 100 && next.Offer is null; i++) rig.Run(0.1);
        Check.That(next.Offer is not null, "no offer");
        var (side, host) = TakeOver(next);
        next.AcceptHandover();
        for (var i = 0; i < 100 && !next.TakeOver; i++) rig.Run(0.1);
        rig.Run(1);
        Check.That(next.TakeOver, "old host did not confirm");
        Check.Equal(HostState.HandedOver, rig.Host.State);
        Check.Equal(tick, side.Sim.TickCount);
        Check.Equal(ClientStatus.AwaitingHost, other.Status);
        // sent while nobody runs the world: arrives at the next host
        other.Submit(new NetCountCommand(other.Player, 9));
        rig.Run(1);

        rig.Clients.Remove(next);
        rig.Events.RemoveAt(0);
        var id = other.Player;
        other.Reconnect(rig.Link(host).A);
        var old = new ClientSession(rig.Link(host).A, NetSide.NewRegistry(), new ClientOptions(NetRig.Info) { Token = localToken });
        rig.Clients.Add(old);
        rig.Events.Add([]);
        rig.Run(3, host);

        Check.Equal(ClientStatus.Joined, other.Status);
        Check.Equal(id, other.Player);
        Check.Equal(local, old.Player);
        Check.Equal(3, side.Tally.Counts[local.Value]);
        Check.Equal(4, side.Tally.Counts[next.Player.Value]);
        Check.Equal(9, side.Tally.Counts[id.Value]);
        Check.Equal(1403, side.Tally.Counts.Count);
        Check.Equal(3, side.Sim.Players.Count(p => p.Connected));
        Check.That(other.View.TryGetPlayer(next.Player, out _), "no snapshots from the new host");
    }

    [Test]
    public static void SuccessorTakesOverWhenTheHostDisappears()
    {
        var rig = new NetRig();
        rig.Host.JoinLocal("Baas");
        var first = rig.Add("Een");
        rig.Run(0.5);
        var second = rig.Add("Twee");
        rig.Run(1);
        first.Submit(new NetCountCommand(first.Player, 2));
        rig.Run(11);
        foreach (var link in rig.Links) link.Down = true;
        rig.Run(13);
        Check.That(first.TakeOver && first.Offer is not null, "longest connected guest did not take over");
        Check.That(!second.TakeOver, "two sides took over");
        var (side, host) = TakeOver(first);
        Check.Equal(2, side.Tally.Counts[first.Player.Value]);
        rig.Clients.Remove(first);
        second.Reconnect(rig.Link(host).A);
        rig.Run(16, host);
        Check.Equal(ClientStatus.Joined, second.Status);
        Check.Equal(2, side.Sim.Players.Count(p => p.Connected));
    }

    [Test]
    public static void HandoverIsUndoneWhenTheSuccessorDoesNotAnswer()
    {
        var rig = new NetRig();
        var guest = rig.Add();
        var other = rig.Add("Twee");
        rig.Run(1);
        Check.That(rig.Host.BeginHandover(guest.Player), "refused");
        rig.Run(Protocol.HandoverTimeout + 1);
        Check.Equal(HostState.Running, rig.Host.State);
        Check.That(guest.Offer is null && !guest.TakeOver, "offer still open");
        Check.Equal(ClientStatus.Joined, other.Status);
        other.Submit(new NetCountCommand(other.Player, 1));
        rig.Run(1);
        Check.Equal(1, rig.Side.Tally.Counts[other.Player.Value]);
    }
}

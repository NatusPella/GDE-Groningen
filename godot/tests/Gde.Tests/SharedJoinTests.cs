using Gde.Core;
using Gde.Linked.Phone;
using Gde.Net;

namespace Gde.Tests;

/// <summary>What the first playtest with a dedicated server found (#2020, #2021).</summary>
public static class SharedJoinTests
{
    private static readonly PlayerId One = new(1);

    [Test]
    public static void AJoinerWhoStandsStillWhileLoadingIsNotGivenUpOn()
    {
        var client = new ClientSession(new MemoryLink(0, 0, 0, 1).A, NetSide.NewRegistry(), new ClientOptions(NetRig.Info));
        client.Update(0.1);
        // loading: single frames of many seconds
        foreach (var stall in new[] { 23.0, 50.0, 51.0 }) client.Update(stall);
        Check.Equal(ClientStatus.Connecting, client.Status);
        for (var t = 0.0; t < Protocol.HelloTimeout + 1 && client.Status == ClientStatus.Connecting; t += 0.1) client.Update(0.1);
        Check.Equal(ClientStatus.Rejected, client.Status);
        Check.Equal(RejectReason.Timeout, client.Rejection);
    }

    [Test]
    public static void AMessageLoadedAgainIsNotANewOne()
    {
        var sim = new Simulation();
        var phone = new PhoneSystem();
        sim.Add(phone);
        sim.Join(One, "een");
        sim.Publish(new Gde.Pedestrians.ContactGiven(One, 7));
        for (var i = 0; i < 4 && phone.Messages(One).Count == 0; i++) sim.Step();
        var first = phone.Messages(One)[^1];
        phone.Load(System.Text.Json.Nodes.JsonNode.Parse(phone.Save().ToJsonString())!);
        var again = phone.Messages(One)[^1];
        Check.That(!ReferenceEquals(first, again), "a load makes new messages");
        Check.That(again.SameAs(first), "the loaded message counts as new");
        Check.That(!again.SameAs(first with { Tick = first.Tick + 1 }), "a later message counts as the same");
        Check.That(!again.SameAs(first with { Args = ["iets anders"] }), "other words count as the same");
    }
}

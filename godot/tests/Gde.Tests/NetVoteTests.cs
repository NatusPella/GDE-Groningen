using Gde.Core;
using Gde.Net;

namespace Gde.Tests;

public static class NetVoteTests
{
    private static List<IEvent> Step(NetSide side, params ICommand[] commands)
    {
        foreach (var c in commands) side.Sim.Enqueue(c);
        side.Sim.Step();
        var events = side.Sim.LastEvents.ToList();
        side.Sim.Step();
        events.AddRange(side.Sim.LastEvents);
        return events;
    }

    private static NetSide Players(int count)
    {
        var side = new NetSide();
        for (var i = 1; i <= count; i++) side.Sim.Join(new PlayerId(i), "");
        Step(side);
        return side;
    }

    private static PlayerId P(int id) => new(id);

    [Test]
    public static void CountingRuleGivesATieToTheProposer()
    {
        Check.Equal(VoteOutcome.Yes, VoteRules.Decided(1, 1, 0));
        Check.Equal(VoteOutcome.Yes, VoteRules.Decided(2, 0, 2));
        Check.Equal(VoteOutcome.No, VoteRules.Decided(1, 2, 0));
        Check.Equal(VoteOutcome.Open, VoteRules.Decided(1, 1, 1));
        Check.Equal(VoteOutcome.No, VoteRules.Expired(1, 0, 2));
    }

    [Test]
    public static void GroupVoteWorksAloneAndInAGroup()
    {
        var alone = Players(1);
        var events = Step(alone, new ProposeGroupVoteCommand(P(1), "sleep"));
        Check.That(events.OfType<VoteResolved>().Single().Outcome == VoteOutcome.Yes, "one player decides");

        var side = Players(3);
        var vote = Step(side, new ProposeGroupVoteCommand(P(2), "sleep")).OfType<VoteOpened>().Single().Vote;
        Check.That(Step(side, new ProposeGroupVoteCommand(P(1), "load")).OfType<VoteRefused>().Any(), "second vote at once");
        var done = Step(side, new CastVoteCommand(P(1), vote, false), new CastVoteCommand(P(3), vote, false)).OfType<VoteResolved>().Single();
        Check.Equal(VoteOutcome.No, done.Outcome);
    }

    [Test]
    public static void KickNeedsTheOthersAndHasACooldown()
    {
        var side = Players(4);
        var events = Step(side, new ProposeKickCommand(P(1), P(4)));
        var vote = events.OfType<VoteOpened>().Single().Vote;
        Check.That(!events.OfType<VoteResolved>().Any(), "one of three is not enough");
        Step(side, new CastVoteCommand(P(4), vote, false));
        Check.Equal(1, side.Votes.OpenCount);
        Check.That(Step(side, new CastVoteCommand(P(2), vote, true)).OfType<PlayerVotedOut>().Single().Player == P(4), "not voted out");
        Check.Equal("net.vote.cooldown", Step(side, new ProposeKickCommand(P(1), P(3))).OfType<VoteRefused>().Single().Reason.Id);
        Check.Equal("net.vote.self", Step(side, new ProposeKickCommand(P(2), P(2))).OfType<VoteRefused>().Single().Reason.Id);
    }

    [Test]
    public static void KickWithTwoPlayersWaitsAndSilenceIsNo()
    {
        var two = Players(2);
        Check.Equal("net.vote.wait", Step(two, new ProposeKickCommand(P(1), P(2))).OfType<VoteRefused>().Single().Reason.Id);
        for (var i = 0; i < 60 * 30; i++) two.Sim.Step();
        Check.That(Step(two, new ProposeKickCommand(P(1), P(2))).OfType<PlayerVotedOut>().Any(), "proposer decides after a minute");

        var four = Players(4);
        Step(four, new ProposeKickCommand(P(1), P(4)));
        var events = new List<IEvent>();
        for (var i = 0; i < 11 * 30; i++) events.AddRange(Step(four));
        Check.Equal(VoteOutcome.No, events.OfType<VoteResolved>().Single().Outcome);
    }

    [Test]
    public static void LeaversDropOutAndARunningVoteIsSaved()
    {
        var side = Players(4);
        var vote = Step(side, new ProposeGroupVoteCommand(P(1), "load")).OfType<VoteOpened>().Single().Vote;
        var copy = new NetSide();
        copy.Sim.Load(side.Sim.Save());
        for (var i = 1; i <= 4; i++) copy.Sim.Join(P(i), "");
        Check.Equal(1, copy.Votes.OpenCount);

        side.Sim.Leave(P(3));
        side.Sim.Leave(P(4));
        Check.Equal(VoteOutcome.Yes, Step(side).OfType<VoteResolved>().Single().Outcome);
        Check.Equal(VoteOutcome.Yes, Step(copy, new CastVoteCommand(P(2), vote, true)).OfType<VoteResolved>().Single().Outcome);
    }

    [Test]
    public static void JoiningAnActivityIsEveryonesOwnChoice()
    {
        var side = Players(3);
        var vote = Step(side, new StartParticipationCommand(P(1), "race")).OfType<VoteOpened>().Single().Vote;
        Step(side, new CastVoteCommand(P(2), vote, true));
        var events = new List<IEvent>();
        for (var i = 0; i < 11 * 30; i++) events.AddRange(Step(side));
        var closed = events.OfType<ParticipationClosed>().Single();
        Check.That(closed.Participants.SequenceEqual([P(1), P(2)]), "no answer must be no");
    }

    [Test]
    public static void KickedGuestIsRemovedAndCannotReturn()
    {
        var rig = new NetRig();
        var a = rig.Add("Een");
        var b = rig.Add("Twee");
        var c = rig.Add("Drie");
        // a new seat cannot vote somebody out right away
        rig.Run(61);
        a.Submit(new ProposeKickCommand(a.Player, c.Player));
        rig.Run(1);
        var vote = rig.Events[1].OfType<VoteOpened>().Single().Vote;
        b.Submit(new CastVoteCommand(b.Player, vote, true));
        rig.Run(1);
        Check.Equal(ClientStatus.Ended, c.Status);
        Check.Equal(ByeReason.Kicked, c.Farewell!.Value);
        Check.That(!rig.Side.Sim.Find(c.Player)!.Connected, "still in the simulation");
        var again = rig.Add(options: new ClientOptions(NetRig.Info) { Token = c.Token });
        rig.Run(1);
        Check.Equal(RejectReason.Banned, again.Rejection);
    }

    [Test]
    public static void VotingOutTheHostMovesTheSessionFirst()
    {
        var rig = new NetRig();
        var (local, _) = rig.Host.JoinLocal("Baas");
        var a = rig.Add("Een");
        var b = rig.Add("Twee");
        rig.Run(61);
        a.Submit(new ProposeKickCommand(a.Player, local));
        rig.Run(1);
        b.Submit(new CastVoteCommand(b.Player, rig.Events[1].OfType<VoteOpened>().Single().Vote, true));
        rig.Run(1);
        Check.That(rig.Host.VotedOut, "host ignored the vote");
        Check.That(a.Offer is not null, "no handover to the next player");
    }

    // no confirmation from the successor in time: the vote still stands
    [Test]
    public static void AVotedOutHostTriesAnotherSuccessorWhenTheFirstStalls()
    {
        var code = 0;
        var rig = new NetRig(new HostOptions(NetRig.Info) { NewPassword = () => $"code{++code}" });
        var (local, _) = rig.Host.JoinLocal("Baas");
        var a = rig.Add("Een");
        var b = rig.Add("Twee");
        rig.Run(61);
        a.Submit(new ProposeKickCommand(a.Player, local));
        rig.Run(1);
        b.Submit(new CastVoteCommand(b.Player, rig.Events[1].OfType<VoteOpened>().Single().Vote, true));
        rig.Run(1);
        Check.That(a.Offer is not null, "no offer to the first");
        rig.Run(Protocol.HandoverTimeout);
        Check.That(rig.Host.VotedOut, "the vote was forgotten");
        Check.Equal(0, code, "the code changed while the voted-out host stays");
        rig.Host.Submit(new NetCountCommand(local, 5));
        for (var i = 0; i < 100 && b.Offer is null; i++) rig.Run(0.1);
        Check.That(b.Offer is not null, "no other successor was tried");
        Check.Equal(0, rig.Side.Tally.Counts.GetValueOrDefault(local.Value), "a voted-out player still acts");
        b.AcceptHandover();
        rig.Run(1);
        Check.Equal(HostState.HandedOver, rig.Host.State);
    }

    [Test]
    public static void AVotedOutHostWithoutASuccessorHandsOverAsSoonAsThereIsOne()
    {
        var rig = new NetRig();
        var (local, _) = rig.Host.JoinLocal("Baas");
        rig.Side.Sim.Publish(new PlayerVotedOut(local));
        rig.Run(1);
        Check.That(rig.Host.VotedOut, "host ignored the vote");
        var late = rig.Add("Een");
        for (var i = 0; i < 100 && late.Offer is null; i++) rig.Run(0.1);
        Check.That(late.Offer is not null, "no handover");
    }

    [Test]
    public static void TheOthersHearThatSomebodyDropped()
    {
        var rig = new NetRig();
        var stays = rig.Add("Een");
        rig.Add("Twee");
        rig.Run(1);
        rig.Links[1].Down = true;
        rig.Run(Protocol.LostAfter + 1);
        Check.That(rig.Events[0].OfType<PlayerDropped>().Any(), "nobody was told");
        stays.Submit(new ResumeWorldCommand(stays.Player));
    }

    // a loaded game that is played by the second seat: hosting it must not hand out the first one
    [Test]
    public static void TheHostKeepsTheSeatOfTheLoadedGame()
    {
        var rig = new NetRig();
        rig.Side.Sim.Join(new PlayerId(1), "Een");
        rig.Side.Sim.Join(new PlayerId(2), "Twee");
        var (player, _) = rig.Host.JoinLocal("Twee", new PlayerId(2));
        Check.Equal(new PlayerId(2), player);
        var guest = rig.Add("Drie");
        rig.Run(1);
        Check.Equal(new PlayerId(3), guest.Player);
    }
}

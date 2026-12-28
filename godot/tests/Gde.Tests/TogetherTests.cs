using Gde.Activities;
using Gde.Atlas;
using Gde.Core;
using Gde.Football;
using Gde.Linked.Multiplayer;

namespace Gde.Tests;

public static class TogetherTests
{
    private static readonly PlayerId Host = new(1);

    [Test]
    public static void AGuestSharesAGoalAndTravelsToAPlayer()
    {
        var table = new GuestActionTests.Table();
        table.Client.Submit(new ShareGoalCommand(table.Guest, Host));
        table.Run(1);
        Check.Equal(1, table.Count<TogetherRefused>(e => e.Why == "together.goal.none"), "shared without a goal");
        table.Client.Submit(new SetWaypoint(table.Guest, 233000, 582000));
        table.Run(0.5);
        table.Client.Submit(new ShareGoalCommand(table.Guest, Host));
        table.Client.Submit(new ShareGoalCommand(table.Guest, Host));
        table.Run(1);
        Check.Equal(1, table.Count<GoalOffered>(e => e.Player == Host && e.From == table.Guest && e.X == 233000), "one offer at a time");
        Check.That(table.Game.Map.Waypoint(Host) is null, "the goal of the other changed without a yes");

        var there = table.Game.Simulation.Find(Host)!;
        there.Position = new WorldPos(234000, 583000);
        table.Client.Submit(new JoinPlayerCommand(table.Guest, Host));
        table.Run(1);
        var me = table.Game.Simulation.Find(table.Guest)!;
        Check.That(me.Position.DistanceTo(there.Position) < 5, $"not beside the other: {me.Position}");
        Check.Equal(1, table.Count<Travelled>(e => e.Player == table.Guest), "the guest is not told to move");
        table.Client.Submit(new JoinPlayerCommand(table.Guest, Host));
        table.Run(1);
        Check.Equal(1, table.Count<TogetherRefused>(e => e.Why == "together.travel.wait"), "no pause between trips");
    }

    [Test]
    public static void TheDriversStationReachesWhoRidesAlongAlsoLater()
    {
        var table = new GuestActionTests.Table();
        var at = table.Game.Simulation.Find(Host)!.Position;
        var car = table.Game.Vehicles.Spawn("mug", at.X + 3, at.Y, 0)!;
        table.Game.Simulation.Enqueue(new Gde.Vehicles.EnterVehicle(Host, car.Id));
        table.Run(0.5);
        table.Game.Simulation.Enqueue(new TuneRadioCommand(Host, "nachtstreek"));
        table.Game.Simulation.Enqueue(new TuneRadioCommand(table.Guest, "<b>"));
        table.Run(0.5);
        table.Game.Simulation.Find(table.Guest)!.Position = new WorldPos(car.X + 1, car.Y, car.Z);
        table.Game.Simulation.Enqueue(new Gde.Vehicles.EnterVehicle(table.Guest, car.Id, 1));
        table.Run(2.5);
        Check.Equal(1, table.Count<RadioShared>(e => e.Player == table.Guest && e.Channel == "nachtstreek" && !e.Wish), "not heard after getting in");
        table.Client.Submit(new TuneRadioCommand(table.Guest, "gmusic"));
        table.Run(1);
        Check.Equal(1, table.Count<RadioShared>(e => e.Player == Host && e.Wish && e.Channel == "gmusic"), "wish of the passenger");
    }

    [Test]
    public static void ClubsOnlyDoWhatTheOtherSaysYesTo()
    {
        var table = new GuestActionTests.Table();
        var football = table.Game.Football;
        // the story gate is not what this test is about
        football.Locked = null;
        table.Client.Submit(new ProposeClubCommand(table.Guest, Host, ClubProposalKind.Friendly));
        table.Run(1);
        Check.Equal(1, table.Count<TogetherRefused>(e => e.Why == "together.club.no_other"), "proposal to somebody without a club");
        var club = football.Data.Clubs.First(c => c.Division is "talent" or "terp").Id;
        table.Game.Simulation.Enqueue(new BeginFootballCareer(Host, "tammo", club));
        table.Client.Submit(new BeginFootballCareer(table.Guest, "tessa", club));
        table.Run(1);
        var wallet = table.Game.Economy.Wallet;
        var before = wallet.Balance(table.Guest);
        table.Client.Submit(new ProposeClubCommand(table.Guest, Host, ClubProposalKind.Gift, 100));
        table.Run(1);
        var proposal = 1;
        Check.Equal(before, wallet.Balance(table.Guest), "paid before the yes");
        // only the one it is for can answer
        table.Client.Submit(new AnswerClubCommand(table.Guest, proposal, true));
        table.Run(0.5);
        Check.Equal(0, table.Count<ClubAnswered>(_ => true), "the proposer answered");
        var cash = football.Career(Host)!.ClubCash;
        table.Game.Simulation.Enqueue(new AnswerClubCommand(Host, proposal, true));
        table.Run(1);
        Check.Equal(before - 100, wallet.Balance(table.Guest), "giver");
        Check.Equal(cash + 100, football.Career(Host)!.ClubCash, "club cash");

        table.Client.Submit(new ProposeClubCommand(table.Guest, Host, ClubProposalKind.Friendly));
        table.Run(1);
        table.Game.Simulation.Enqueue(new AnswerClubCommand(Host, 2, true));
        table.Run(1);
        Check.Equal(1, table.Count<FriendlyPlayed>(e => e.Home == table.Guest && e.Away == Host && e.For is >= 0 and <= 6 && e.Against is >= 0 and <= 6), "friendly");
    }

    [Test]
    public static void TheEveningOverviewCountsFriendliesAndWinners()
    {
        var sim = new Simulation(seed: 1);
        var evening = new Gde.Linked.EveningSystem();
        sim.Add(evening);
        sim.Join(Host, "een");
        sim.Join(new PlayerId(2), "twee");
        Check.Equal(0, evening.Lines(k => k, a => a).Count, "an empty evening");
        // two players in one race: one time, one winner
        sim.Publish(new ActivityFinished(Host, "race", 10, 1, 1, 0, false));
        sim.Publish(new ActivityFinished(new PlayerId(2), "race", 12, 0, 2, 0, false));
        sim.Publish(new FriendlyPlayed(Host, new PlayerId(2), 2, 0));
        for (var i = 0; i < 3; i++) sim.Step();
        var lines = evening.Lines(k => k == "together.evening.time" ? "{0} min" : k == "together.evening.played" ? "{0}x{1}" : "{0}:{1}", a => a);
        Check.Equal("1 min|activity:racex1|friendlyx1|een:2", string.Join('|', lines), "overview");
    }

    [Test]
    public static void AStrongerClubWinsMoreOften()
    {
        int strong = 0, weak = 0;
        for (ulong seed = 0; seed < 200; seed++)
        {
            var (a, b) = TogetherSystem.Result(80, 30, seed);
            if (a > b) strong++;
            else if (b > a) weak++;
        }
        Check.That(strong > weak * 2, $"{strong} against {weak}");
    }
}

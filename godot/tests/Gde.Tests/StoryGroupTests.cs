using Gde.Core;
using Gde.Story;
using Gde.Vehicles;

namespace Gde.Tests;

/// <summary>Story groups: everything together, or everybody their own story. Nobody has more say than another.</summary>
public static class StoryGroupTests
{
    private static readonly PlayerId One = new(1), Two = new(2), Three = new(3);

    private sealed class Wallet : IWallet
    {
        public long Balance(PlayerId player) => 0;
        public void Earn(PlayerId player, long amount, TextKey reason, SimContext context) { }
        public bool TrySpend(PlayerId player, long amount, TextKey reason, SimContext context) => true;
    }

    private sealed class Facts : IStoryFacts
    {
        public bool Has(PlayerId player, string fact) => fact != "wanted";
    }

    private sealed class Game
    {
        public readonly Simulation Sim = new();
        public readonly StoryContent Content = StoryContent.Load(Path.Combine(Root(), "data-src", "story"));
        public readonly StorySystem Story;
        public readonly StoryGroups Groups;
        public readonly List<IEvent> Events = [];

        public Game(params PlayerId[] players)
        {
            Story = new StorySystem(Content, new Wallet(), new Facts());
            Groups = new StoryGroups(Story);
            Story.Together = Groups.Together;
            Sim.Add(Groups);
            Sim.Add(Story);
            foreach (var id in players) Sim.Join(id, "p" + id.Value);
            Step(2);
            Events.Clear();
        }

        private static string Root()
        {
            var dir = new DirectoryInfo(AppContext.BaseDirectory);
            while (dir is not null && !File.Exists(Path.Combine(dir.FullName, "Directory.Build.props"))) dir = dir.Parent;
            return dir!.FullName;
        }

        public void Step(int ticks = 1)
        {
            for (var i = 0; i < ticks; i++)
            {
                Sim.Step();
                Events.AddRange(Sim.LastEvents);
            }
        }

        public void Do(ICommand command)
        {
            Sim.Enqueue(command);
            Step(2);
        }

        public void SkipTo(PlayerId id, string step)
        {
            foreach (var s in Content.Steps.TakeWhile(s => s.Id != step)) Story.MarkDone(id, s.Id);
            Step();
        }

        public StoryRun Start(PlayerId id, string step)
        {
            var start = Content.Steps[Content.IndexOf(step)].Start!;
            Do(new MoveCommand(id, new WorldPos(start.X, start.Y), 0));
            Do(new StartMission(id, step));
            Check.That(Story.MissionOf(id)?.Step.Id == step, $"{step} did not start for {id.Value}");
            return Story.MissionOf(id)!;
        }

        public bool Invited(PlayerId id) => Events.OfType<MissionInvited>().Any(e => e.Player == id);

        public void Join(PlayerId from, PlayerId to, bool yes = true)
        {
            Do(new InviteToGroup(from, to));
            Do(new AnswerGroupInvite(to, from, yes));
        }
    }

    [Test]
    public static void EverybodyPlaysTogetherUntilTheyChooseTheirOwnStory()
    {
        var game = new Game(One, Two, Three);
        Check.That(game.Groups.Together(One, Two) && game.Groups.Together(One, Three), "newcomers play together");
        // whoever opened the session is a player like any other
        game.Do(new GoOwnStory(One));
        Check.That(game.Groups.Alone(One) && game.Groups.Together(Two, Three) && !game.Groups.Together(One, Two), "own story");
        // a newcomer joins the others, not the one who wanted to be alone
        game.Sim.Join(new PlayerId(4), "p4");
        game.Step(2);
        Check.That(game.Groups.Together(new PlayerId(4), Two), "newcomer in the first group");
    }

    [Test]
    public static void TwoGroupsPlayDifferentMissions()
    {
        var game = new Game(One, Two, Three);
        game.Do(new GoOwnStory(Three));
        game.SkipTo(One, "M01");
        game.SkipTo(Two, "M01");
        game.SkipTo(Three, "M02");
        var first = game.Start(One, "M01");
        Check.That(game.Invited(Two) && !game.Invited(Three), "only the own group is asked");
        var second = game.Start(Three, "M02");
        Check.That(first != second && game.Events.OfType<MissionInvited>().All(e => e.Player == Two), "the other group was asked");
        game.Do(new JoinMission(Three, first.Id, true));
        game.Do(new LeaveMission(Three));
        game.Do(new JoinMission(Three, first.Id, true));
        Check.That(!first.Members.Contains(Three), "stepped into the mission of another group");
        game.Do(new JoinMission(Two, first.Id, true));
        Check.Equal(2, first.Members.Count);
    }

    [Test]
    public static void WhoLeftARunningMissionMayComeBackToIt()
    {
        var game = new Game(One, Two);
        game.SkipTo(One, "M01");
        game.SkipTo(Two, "M01");
        var run = game.Start(One, "M01");
        game.Do(new JoinMission(Two, run.Id, true));
        game.Do(new GoOwnStory(Two));
        Check.That(game.Story.MissionOf(Two) is { } own && own != run, "no run of their own");
        // long after the moment in which a late yes counts
        game.Step((int)(StorySystem.JoinWindow / Simulation.TickSeconds) + 10);
        game.Join(One, Two);
        Check.That(game.Story.MissionOf(Two) == run && run.Members.Contains(Two), "left without a mission");
    }

    [Test]
    public static void SamenMetAsksAndNoAnswerIsNo()
    {
        var game = new Game(One, Two);
        game.Do(new GoOwnStory(Two));
        game.Do(new InviteToGroup(Two, One));
        Check.That(game.Events.OfType<GroupInvited>().Single() is { } asked && asked.Player == One && asked.From == Two, "not asked");
        game.Step((int)(StoryGroups.InviteSeconds / Simulation.TickSeconds) + 2);
        Check.That(!game.Groups.Together(One, Two) && game.Events.OfType<GroupAnswered>().Single() is { Accepted: false }, "silence is no");
        game.Do(new AnswerGroupInvite(One, Two, true));
        Check.That(!game.Groups.Together(One, Two), "an expired invite still works");
        game.Join(Two, One, yes: false);
        Check.That(!game.Groups.Together(One, Two), "no is no");
        // only who was asked can answer
        game.Do(new InviteToGroup(Two, One));
        game.Do(new AnswerGroupInvite(Two, Two, true));
        game.Do(new AnswerGroupInvite(One, Two, true));
        Check.That(game.Groups.Together(One, Two), "yes joins");
    }

    [Test]
    public static void JoiningAGroupOnAMissionJoinsTheMission()
    {
        var game = new Game(One, Two);
        game.Do(new GoOwnStory(Two));
        game.SkipTo(One, "M01");
        game.SkipTo(Two, "M01");
        var run = game.Start(One, "M01");
        game.Join(One, Two);
        Check.That(game.Story.MissionOf(Two) == run && game.Groups.Together(One, Two), "not on the mission");
    }

    [Test]
    public static void LeavingInTheMiddleOfAMissionGivesARunOfOnesOwn()
    {
        var game = new Game(One, Two);
        game.SkipTo(One, "M01");
        game.SkipTo(Two, "M01");
        var run = game.Start(One, "M01");
        game.Do(new JoinMission(Two, run.Id, true));
        game.Do(new GoOwnStory(Two));
        var own = game.Story.MissionOf(Two)!;
        Check.That(own != run && own.Step == run.Step && own.Stage == run.Stage, "no run of their own at the same place");
        Check.That(game.Story.MissionOf(One) == run && run.Members.Single() == One && own.Members.Single() == Two, "members");
        game.Do(new LeaveMission(Two));
        Check.That(game.Story.MissionOf(One) == run, "the others are not touched");
    }

    [Test]
    public static void ASecondMissionSplitsAGroupUntilItIsOver()
    {
        var game = new Game(One, Two);
        game.SkipTo(One, "M01");
        game.SkipTo(Two, "M02");
        game.Start(One, "M01");
        game.Start(Two, "M02"); // said no to the first by doing something else
        Check.That(!game.Groups.Together(One, Two), "two missions are two stories");
        game.Do(new LeaveMission(Two));
        game.Step(3);
        Check.That(game.Groups.Together(One, Two), "not back together");
    }

    [Test]
    public static void GroupsTravelWithTheSaveAndForgetWhoIsVotedOut()
    {
        var game = new Game(One, Two);
        game.Do(new GoOwnStory(Two));
        var saved = game.Sim.Save();
        var other = new Game();
        other.Sim.Load(saved);
        Check.That(other.Groups.GroupOf(One) != other.Groups.GroupOf(Two) && other.Groups.GroupOf(Two) != 0, "lost in the save");
        // away keeps the place
        game.Sim.Leave(Two);
        game.Step(2);
        Check.That(game.Groups.GroupOf(Two) != 0, "place lost while away");
        game.Groups.Forget(Two);
        Check.Equal(0, game.Groups.GroupOf(Two));
    }

    [Test]
    public static void HostAndGuestEachPlayTheirOwnStory()
    {
        var table = new GuestActionTests.Table();
        var (host, guest) = (new PlayerId(1), table.Guest);
        Check.That(table.Mine.Groups.Together(host, guest), "a session starts together");
        table.Client.Submit(new GoOwnStory(guest));
        table.Run(1.5);
        Check.That(!table.Game.Groups.Together(host, guest) && !table.Mine.Groups.Together(host, guest), "the guest does not see the split");
        // each at the first mission of their own: neither is asked along
        foreach (var id in new[] { host, guest })
            foreach (var step in table.Game.StoryContent.Steps.TakeWhile(s => s.Id != "M01")) table.Game.Story.MarkDone(id, step.Id);
        table.Run(1.5);
        var start = table.Game.StoryContent.Steps[table.Game.StoryContent.IndexOf("M01")].Start!;
        table.Walk(new WorldPos(start.X, start.Y));
        table.Client.Submit(new StartMission(guest, "M01"));
        table.Run(1);
        Check.That(table.Mine.Story.MissionOf(guest)?.Step.Id == "M01" && table.Game.Story.MissionOf(host) is null, "the guest's own mission");
        Check.That(table.Count<MissionInvited>(_ => true) == 0, "asked along by another group");
        // the guest asks, the host answers: no rights on either side
        table.Client.Submit(new LeaveMission(guest));
        table.Client.Submit(new InviteToGroup(guest, host));
        table.Run(1);
        table.Game.Simulation.Enqueue(new AnswerGroupInvite(host, guest, true));
        table.Run(1.5);
        Check.That(table.Game.Groups.Together(host, guest) && table.Mine.Groups.Together(host, guest), "not together again");
        Check.That(table.Heard<GroupAnswered>(a => a.Player == guest && a.Accepted), "the guest was not told");
    }

    [Test]
    public static void TheMissionVehicleOfAnotherGroupIsLeftAlone()
    {
        var table = new GuestActionTests.Table();
        var (host, guest) = (new PlayerId(1), table.Guest);
        table.Client.Submit(new GoOwnStory(guest));
        table.Run(1);
        foreach (var step in table.Game.StoryContent.Steps.TakeWhile(s => s.Id != "M01")) table.Game.Story.MarkDone(guest, step.Id);
        table.Run(1);
        var start = table.Game.StoryContent.Steps[table.Game.StoryContent.IndexOf("M01")].Start!;
        table.Walk(new WorldPos(start.X, start.Y));
        table.Client.Submit(new StartMission(guest, "M01"));
        table.Run(1);
        Vehicle? Brought() => table.Game.Vehicles.Vehicles.FirstOrDefault(v => table.Game.StoryWorld.IsMissionVehicle(v.Id));
        for (var i = 0; i < 4 && Brought() is null && table.Game.Story.MissionOf(guest) is { Current.Kind: StageKind.Scene } run; i++)
        {
            table.Client.Submit(new SceneFinished(guest, run.Playing[^1]));
            table.Run(1);
        }
        var car = Brought() ?? throw new Exception("the mission brought no vehicle");
        var player = table.Game.Simulation.Find(host)!;
        player.Position = car.Position;
        table.Game.Simulation.Enqueue(new EnterVehicle(host, car.Id));
        table.Run(0.3);
        Check.That(table.Game.Vehicles.VehicleOf(host) is null, "got into the vehicle of another group");
        table.Walk(car.Position);
        table.Client.Submit(new EnterVehicle(guest, car.Id));
        table.Run(0.5);
        Check.That(table.Game.Vehicles.VehicleOf(guest) == car, "the own group cannot get in");
    }
}

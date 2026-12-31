using Gde.Core;
using Gde.Places;
using Gde.Story;

namespace Gde.Tests;

/// <summary>The stuck net, the edge of the world, posts manned together and the ride to Drachten's layout.</summary>
public static class StoryExtrasTests
{
    private static readonly PlayerId One = new(1), Two = new(2);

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

    // seconds of keys down on one spot until the watch says something
    private static (StallAction, int) Stuck(StallWatch watch, double goal, bool canSkip, int limit = 600, bool trying = true)
    {
        for (var second = 1; second <= limit; second++)
            if (watch.Step(1, "M01:0", 0, 0, false, trying, goal, canSkip) is var action and not StallAction.None) return (action, second);
        return (StallAction.None, limit);
    }

    [Test]
    public static void SomebodyStuckGetsAHintThenAnOffer()
    {
        var watch = new StallWatch();
        Check.Equal((StallAction.Hint, 120), Stuck(watch, 400, false));
        Check.Equal((StallAction.Bring, 120), Stuck(watch, 400, false));
        watch = new StallWatch();
        Stuck(watch, double.PositiveInfinity, true);
        Check.Equal(StallAction.OfferSkip, Stuck(watch, double.PositiveInfinity, true).Item1);
    }

    [Test]
    public static void MovingWithoutGettingCloserStillCountsAsStuck()
    {
        var watch = new StallWatch();
        for (var second = 1; second < 120; second++)
            Check.Equal(StallAction.None, watch.Step(1, "M01:0", second % 2 * 50, 0, false, true, 400, false));
        Check.Equal(StallAction.Hint, watch.Step(1, "M01:0", 0, 0, false, true, 400, false));
        watch = new StallWatch();
        for (var second = 1; second < 600; second++)
            Check.Equal(StallAction.None, watch.Step(1, "M01:0", 0, 0, false, true, 8000 - second * 13, false));
    }

    [Test]
    public static void UnderWayFarFromTheGoalIsNotStuck()
    {
        var watch = new StallWatch();
        // riding away from a goal 1.5 km off, to a race say
        for (var second = 1; second < 600; second++)
            Check.Equal(StallAction.None, watch.Step(1, "M01:0", second * 4, 0, false, true, 1500 + second * 4, false));
    }

    [Test]
    public static void HandsOffNeverCountsAsStuck()
    {
        var watch = new StallWatch();
        Check.Equal(StallAction.None, Stuck(watch, 400, true, trying: false).Item1);
    }

    [Test]
    public static void ABorderWarnsAndThenTurnsBack()
    {
        // a border going north along x = 0, with the province on the right
        var edge = new WorldEdge([], [new EdgeLine([new(0, -1000), new(0, 1000)], "duitsland")]);
        Check.That(edge.At(100, 0, EdgeTravel.Land) is null, "inside is quiet");
        Check.That(edge.At(-100, 0, EdgeTravel.Land) is { Back: false }, "a warning just past the line");
        var rule = edge.At(-400, 0, EdgeTravel.Land)!.Value;
        Check.That(rule.Back && rule.Edge == "duitsland", "back past the buffer");
        Check.That(edge.At(edge.BackSpot(-400, 0, rule, EdgeTravel.Land).X, 0, EdgeTravel.Land) is null, "the spot back is quiet");
        Check.That(edge.At(-400, 0, EdgeTravel.Land, onBridge: true) is null, "not on a bridge");
        var watch = new EdgeWatch();
        Check.Equal(EdgeEvent.Scene, watch.Step(0.1, rule));
        var last = EdgeEvent.None;
        for (var i = 0; i < 60 && last == EdgeEvent.None; i++) last = watch.Step(0.1, rule);
        Check.Equal(EdgeEvent.Back, last);
    }

    [Test]
    public static void TheStandOfTheAirlinerAtEeldeCanBeWalkedTo()
    {
        // a border along y = 8000 with Drenthe on the far side of it, where Eelde lies
        var edge = new WorldEdge([], [new EdgeLine([new(-3000, 8000), new(3000, 8000)], "drenthe")]);
        Check.That(edge.At(650, 11221, EdgeTravel.Land) is null, "the berth of data-src/craft/craft.json");
        Check.That(edge.At(656.92, 11226.27, EdgeTravel.Land) is null, "its door");
        Check.That(edge.At(587, 11143, EdgeTravel.Land) is not null, "300 m beside the runway, past the apron");
        Check.That(edge.At(2500, 11500, EdgeTravel.Land) is not null, "away from the field the border still counts");
        Check.That(edge.At(2500, 10000, EdgeTravel.Land) is not null, "800 m past the end of the runway");
    }

    [Test]
    public static void TwoPlayersManTheirOwnPostsAtTheSameTime()
    {
        var content = StoryContent.Load(Path.Combine(Root(), "data-src", "story"));
        var step = content.Steps[content.IndexOf("M30")];
        var posts = Enumerable.Range(0, step.Stages.Length).Where(i => step.Stages[i] is { Posts: not null, Kind: StageKind.Hold }).ToArray();
        Check.Equal(3, posts.Length);
        var story = new StorySystem(content, new Wallet(), new Facts());
        var groups = new StoryGroups(story);
        story.Together = groups.Together;
        var sim = new Simulation();
        sim.Add(groups);
        sim.Add(story);
        sim.Join(One, "p1");
        sim.Join(Two, "p2");
        void Do(ICommand command)
        {
            sim.Enqueue(command);
            for (var i = 0; i < 2; i++) sim.Step();
        }
        foreach (var s in content.Steps.TakeWhile(s => s.Id != "M30"))
        {
            story.MarkDone(One, s.Id);
            story.MarkDone(Two, s.Id);
        }
        Do(new InviteToGroup(One, Two));
        Do(new AnswerGroupInvite(Two, One, true));
        Do(new MoveCommand(One, new WorldPos(step.Start!.X, step.Start.Y), 0));
        Do(new StartMission(One, "M30"));
        Do(new JoinMission(Two, story.MissionOf(One)!.Id, true));
        var run = story.MissionOf(One)!;
        Check.Equal(2, run.Members.Count);
        typeof(StoryRun).GetProperty("Stage")!.SetValue(run, step.Stages.ToList().FindIndex(s => s.Posts is not null));

        // the second and third post at once, in the other order than the list
        var second = step.Stages[posts[2]];
        Do(new MoveCommand(One, new WorldPos(second.At!.X, second.At.Y), 0));
        Do(new MoveCommand(Two, new WorldPos(step.Stages[posts[1]].At!.X, step.Stages[posts[1]].At!.Y), 0));
        for (var i = 0; i < second.Seconds / Simulation.TickSeconds + 5; i++) sim.Step();
        Check.Equal(1, StorySystem.OpenPosts(run).Count());
        Do(new MoveCommand(One, new WorldPos(step.Stages[posts[0]].At!.X, step.Stages[posts[0]].At!.Y), 0));
        for (var i = 0; i < 600 && run.Stage <= posts[2]; i++) sim.Step();
        Check.That(run.Stage > posts[2], "all three manned: on to the next stage");
    }

    [Test]
    public static void RideAndOffersAreKeptPerPlayer()
    {
        var ride = new DrachtenRide(null!, new Wallet(), _ => 0);
        ride.Adopt(Two, new System.Text.Json.Nodes.JsonObject { ["done"] = 1 });
        var again = new DrachtenRide(null!, new Wallet(), _ => 0);
        again.Load(System.Text.Json.Nodes.JsonNode.Parse(ride.Save().ToJsonString())!);
        Check.That(again.Done(Two) && !again.Done(One), "the ride done is per player");
    }

    [Test]
    public static void TheRideHasConesOnAlternatingHalves() => Check.Equal(19, DrachtenRide.Cones.Length);

    private static string Root()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null && !File.Exists(Path.Combine(dir.FullName, "Directory.Build.props"))) dir = dir.Parent;
        return dir!.FullName;
    }
}

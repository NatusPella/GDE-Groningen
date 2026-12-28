using Gde.Core;
using Gde.Story;

namespace Gde.Tests;

public static class SideStoryTests
{
    private static readonly PlayerId One = new(1);

    private static string Data() => StoryRealWorldTests.Data();

    private static Dictionary<string, string> Texts() => Directory.GetFiles(Path.Combine(Data(), "..", "text"), "story*.nl.json")
        .SelectMany(f => System.Text.Json.JsonSerializer.Deserialize<Dictionary<string, string>>(File.ReadAllText(f))!)
        .DistinctBy(t => t.Key).ToDictionary();

    [Test]
    public static void ThereAreThirtyNineSideMissionsAndTwelveOfThemFormTwoArcs()
    {
        var content = StoryContent.Load(Path.Combine(Data(), "story"));
        var sides = content.Steps.Where(s => s.Side).ToArray();
        var left = SideStories.Load(Data());
        Check.Equal(39, sides.Length);
        Check.Equal(39, left.All.Count);
        Check.Equal(12, left.All.Count(s => s.Arc is not null));
        Check.That(sides.All(s => left.Find(s.Id) is not null), "a side mission without a keepsake");
        var texts = Texts();
        Check.Equal("", string.Join("; ", content.Validate(texts).Take(5)));
        Check.Equal("", string.Join("; ", StoryWorldData.Load(Data()).Validate(content).Take(5)));
        foreach (var side in left.All)
            foreach (var key in new[] { side.Cost, side.Kind, side.Keepsake, side.Note, side.Twist, side.Heart, side.From, side.Message }.Concat(side.Barks))
                Check.That(texts.ContainsKey(key), "missing " + key);
    }

    [Test]
    public static void EveryCardOfTheCreditsHasItsText()
    {
        using var file = System.Text.Json.JsonDocument.Parse(File.ReadAllText(Path.Combine(Data(), "story", "ending.json")));
        var texts = Texts();
        var root = file.RootElement;
        var cards = new[] { "lookBack", "names", "closing" }.SelectMany(n => root.GetProperty(n).EnumerateArray()).Append(root.GetProperty("title")).ToArray();
        Check.That(cards.Length > 25, "too few cards");
        foreach (var card in cards)
            foreach (var part in card.EnumerateObject())
                if (part.Name != "seconds") Check.That(texts.ContainsKey(part.Value.GetString()!), "missing " + part.Value);
    }

    private sealed class Run
    {
        public readonly StoryPlaythroughTests.Game Game = new();
        public readonly List<IEvent> Events = [];
        public StorySystem Story => Game.Story.Story;

        public void Do(ICommand command)
        {
            Game.Sim.Enqueue(command);
            Step();
        }

        public void Step(int ticks = 1)
        {
            for (var i = 0; i < ticks; i++)
            {
                Game.Step(1);
                Events.AddRange(Game.Sim.LastEvents);
            }
        }

        public void Move(double x, double y) => Do(new MoveCommand(One, new WorldPos(x, y), 0));

        public void Start(StepDef step)
        {
            Move(step.Start!.X, step.Start.Y);
            Do(new StartMission(One, step.Id));
        }

        /// <summary>Plays the running side mission to the end through the same commands a player sends.</summary>
        public void Finish(string id)
        {
            for (var guard = 0; Story.MissionOf(One) is { } run && run.Step.Id == id; guard++)
            {
                Check.That(guard < 60, $"{id} does not finish at stage {run.Stage}");
                var stage = run.Current;
                switch (stage.Kind)
                {
                    case StageKind.Scene: Do(new SceneFinished(One, run.Playing[^1])); break;
                    case StageKind.Goto: Move(stage.At!.X, stage.At.Y); break;
                    case StageKind.Hold:
                        Move(stage.At!.X, stage.At.Y);
                        Step((int)(stage.Seconds / Simulation.TickSeconds) + 2);
                        break;
                    case StageKind.Choice: Do(new ChooseOption(One, 1)); break;
                    case StageKind.Signal:
                        var guide = new StoryGuide();
                        Check.That(Game.Story.World.Describe(One, Game.Sim.TickCount, guide) && guide.Meter is not null, $"{id} shows no meter");
                        Move(guide.Spots.Count > 0 ? guide.Spots[0].X : Spot(run).X, guide.Spots.Count > 0 ? guide.Spots[0].Y : Spot(run).Y);
                        Step(30);
                        Do(new StoryAct(One));
                        break;
                }
            }
            // what the last command set off is told a tick later
            Step(3);
        }

        private static (double X, double Y) Spot(StoryRun run)
        {
            var spot = StoryWorldData.Load(Data()).Tasks[$"{run.Step.Id}:{run.Stage}"].Spots[0];
            return (spot.X, spot.Y);
        }
    }

    [Test]
    public static void EverySideMissionCanBePlayedAndLeavesItsKeepsakeAndPay()
    {
        var run = new Run();
        var sides = run.Game.Story.Content.Steps.Where(s => s.Side).ToArray();
        foreach (var step in sides)
        {
            run.Events.Clear();
            run.Start(step);
            Check.That(run.Story.MissionOf(One)?.Step == step, $"{step.Id} did not start");
            run.Finish(step.Id);
            Check.That(run.Story.IsDone(One, step.Id), $"{step.Id} not done: " + string.Join(",", run.Events.OfType<MissionFailed>().Select(f => f.Reason?.Id)));
            Check.Equal(step.Reward, run.Events.OfType<StepCompleted>().Single(e => e.Step == step.Id).Reward, step.Id);
            var message = SideStories.Load(Data()).Find(step.Id)!.Message;
            Check.Equal(1, run.Events.OfType<StoryMessage>().Count(m => m.Text.Id == message), step.Id + " message");
            // done is done: standing there again starts nothing
            run.Do(new StartMission(One, step.Id));
            Check.That(run.Story.MissionOf(One) is null, $"{step.Id} started twice");
        }
        // the errands of the story line may have gone on by themselves, the line itself is never a side story
        Check.That(run.Story.CurrentStep(One) is { Side: false }, "the story line moved into the side stories");
    }

    [Test]
    public static void AnArcStoryWaitsForTheOneBefore()
    {
        var run = new Run();
        var content = run.Game.Story.Content;
        var second = content.Steps[content.IndexOf("wadklomp")];
        run.Start(second);
        Check.That(run.Story.MissionOf(One) is null, "opened too early");
        Check.That(run.Events.OfType<StoryNotice>().Any(n => n.Text.Id == "story.requires.done.wadfles"), "no reason given");
        run.Story.MarkDone(One, "wadfles");
        run.Start(second);
        Check.That(run.Story.MissionOf(One) is not null, "stays closed");
    }

    [Test]
    public static void SideMissionsAreFoundWhereTheyStartAndSurviveASave()
    {
        var run = new Run();
        var first = run.Game.Story.Content.Steps.First(s => s.Side);
        var at = new WorldPos(first.Start!.X, first.Start.Y);
        Check.Equal(first.Id, run.Story.SideAt(One, at)!.Id);
        run.Start(first);
        run.Finish(first.Id);
        Check.That(run.Story.SideAt(One, at)?.Id != first.Id, "offered again");
        var other = new Run();
        other.Story.Load(System.Text.Json.Nodes.JsonNode.Parse(run.Story.Save().ToJsonString())!);
        Check.That(other.Story.IsDone(One, first.Id), "lost");
    }

    [Test]
    public static void AFinishedFigureCallsLaterAndStaysUntilVisited()
    {
        var run = new Run();
        var followUps = run.Game.Story.FollowUps;
        var first = run.Game.Story.Content.Steps.First(s => s.Side);
        run.Start(first);
        run.Finish(first.Id);
        run.Move(first.Start!.X + 5000, first.Start.Y);
        run.Events.Clear();
        run.Step((int)(SideFollowUps.Delay / Simulation.TickSeconds) + 60);
        Check.That(followUps.IsCalled(One, first.Id), "no call");
        Check.Equal(1, run.Events.OfType<StoryMessage>().Count(m => m.Text == SideFollowUps.CallText(first.Id)));

        var loaded = new SideFollowUps(SideStories.Load(Data()), run.Game.Story.Content);
        loaded.Load(System.Text.Json.Nodes.JsonNode.Parse(followUps.Save()!.ToJsonString())!);
        Check.That(loaded.IsCalled(One, first.Id), "the call is lost in the save");

        run.Move(first.Start.X, first.Start.Y);
        run.Step(60);
        Check.That(followUps.IsVisited(One, first.Id), "not visited");
        Check.Equal(first.Id, followUps.VisitedBy(One).Single().Side);
        var texts = Texts();
        foreach (var side in SideStories.Load(Data()).All)
            Check.That(texts.ContainsKey(SideFollowUps.CallText(side.Id).Id) && texts.ContainsKey(SideFollowUps.VisitText(side.Id).Id), "no lines for " + side.Id);
    }
}

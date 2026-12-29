using Gde.Core;
using Gde.Story;

namespace Gde.Tests;

/// <summary>Skipping, the light help, Tammo and Tessa, and who and what stands around.</summary>
public static class StoryExtraTests
{
    private static readonly PlayerId One = new(1);

    // a game in which everything before the step is done and the player stands at its start
    [Test]
    public static void TheOpeningEndsInTheMorning()
    {
        var game = new StoryPlaythroughTests.Game();
        Check.That(Math.Abs(game.Clock.Hour - Gde.Environment.DayClock.StartHour) < 0.1, "before the opening");
        game.Sim.Enqueue(new SceneFinished(One, "C00.3"));
        game.Step(2);
        Check.That(game.Story.Story.IsDone(One, "M00"), "the opening is not done");
        Check.That(Math.Abs(game.Clock.Hour - 8) < 0.1, $"after the opening it is {game.Clock.Hour}");
    }

    private static StoryPlaythroughTests.Game At(string id)
    {
        var game = new StoryPlaythroughTests.Game();
        foreach (var step in game.Story.Content.Steps.TakeWhile(s => s.Id != id)) game.Story.Story.MarkDone(One, step.Id);
        var start = game.Story.Content.Steps[game.Story.Content.IndexOf(id)].Start;
        if (start is not null) game.Sim.Enqueue(new MoveCommand(One, new WorldPos(start.X, start.Y), 0));
        game.Step(2);
        return game;
    }

    private static void Begin(StoryPlaythroughTests.Game game, string id, bool help = false)
    {
        game.Sim.Enqueue(new StartMission(One, id, help));
        game.Step(2);
    }

    [Test]
    public static void AFailedMissionCanBeSkippedForHalfThePay()
    {
        var game = At("M07");
        var story = game.Story.Story;
        Check.That(!story.CanSkip(One), "nothing failed yet");
        Begin(game, "M07");
        game.Sim.Enqueue(new SceneFinished(One, story.MissionOf(One)!.Playing[^1]));
        game.Step(3);
        game.Sim.Publish(new StorySignal(One, "vehicle:wrecked"));
        game.Step(3);
        Check.That(story.MissionOf(One) is null, "failed");
        Check.That(story.CanSkip(One), "may skip after a failure");
        var before = game.Economy.Wallet.Balance(One);
        game.Sim.Enqueue(new SkipStoryStep(One));
        game.Step(2);
        Check.That(story.IsDone(One, "M07"), "done after the skip");
        var reward = game.Story.Content.Steps[game.Story.Content.IndexOf("M07")].Reward;
        Check.Equal((long)Math.Round(reward / 10.0, MidpointRounding.AwayFromZero) * 5, game.Economy.Wallet.Balance(One) - before, "half");
    }

    [Test]
    public static void TheLightHelpGivesMoreTime()
    {
        var content = StoryContent.Load(Path.Combine(StoryRealWorldTests.Data(), "story"));
        var id = content.Steps.First(s => s is { Kind: StepKind.Mission, TimeLimit: > 0, Requires.Length: 0 }).Id;
        var plain = At(id);
        Begin(plain, id);
        var helped = At(id);
        Begin(helped, id, help: true);
        var (a, b) = (plain.Story.Story.MissionOf(One)!, helped.Story.Story.MissionOf(One)!);
        Check.That(b.Help && b.TimeLeft > a.TimeLeft * 1.3, $"{a.TimeLeft} against {b.TimeLeft}");
    }

    [Test]
    public static void TryingAgainStartsWhereTheLastLegEnded()
    {
        var game = At("M09");
        var story = game.Story.Story;
        Begin(game, "M09");
        for (var i = 0; i < 4 && story.MissionOf(One)!.Current.Kind == StageKind.Scene; i++)
        {
            game.Sim.Enqueue(new SceneFinished(One, story.MissionOf(One)!.Playing[^1]));
            game.Step(3);
        }
        game.Sim.Publish(new StorySignal(One, "boarded:M09"));
        game.Step(3);
        var stages = story.MissionOf(One)!.Step.Stages;
        var first = stages[story.MissionOf(One)!.Stage].At!;
        // the stage asks for the tractor itself
        var tractor = game.Vehicles.Vehicles.Single(v => v.Spec.Id == "trekker");
        game.Sim.Enqueue(new MoveCommand(One, tractor.Position, 0));
        game.Sim.Enqueue(new Gde.Vehicles.EnterVehicle(One, tractor.Id, 0));
        game.Step(3);
        (tractor.X, tractor.Y) = (first.X, first.Y);
        game.Step(3);
        var at = story.MissionOf(One)!.Stage;
        game.Sim.Publish(new StorySignal(One, "vehicle:wrecked"));
        game.Step(3);
        Check.That(story.MissionOf(One) is null, "failed");
        (tractor.Speed, tractor.DriftX, tractor.DriftY) = (0, 0, 0);
        game.Sim.Enqueue(new Gde.Vehicles.ExitVehicle(One));
        game.Step(2);
        var start = game.Story.Content.Steps[game.Story.Content.IndexOf("M09")].Start!;
        game.Sim.Enqueue(new MoveCommand(One, new WorldPos(start.X, start.Y), 0));
        game.Step(2);
        Begin(game, "M09");
        Check.Equal(at, story.MissionOf(One)!.Stage, "same leg");
        Check.That(first.Contains(game.Sim.Find(One)!.Position), "carried to where the last leg ended");
    }

    [Test]
    public static void TammoAndTessaSwapAndTheStoryKeepsIt()
    {
        var game = At("M01");
        var story = game.Story.Story;
        game.Sim.Enqueue(new SwitchCharacter(One));
        game.Step(2);
        Check.That(story.IsTessa(One), "switched");
        var saved = story.Save().ToJsonString();
        var other = new StoryPlaythroughTests.Game().Story.Story;
        other.Load(System.Text.Json.Nodes.JsonNode.Parse(saved)!);
        Check.That(other.IsTessa(One), "kept");
    }

    [Test]
    public static void TheCastShowsWhoIsVisitedAndWhatIsChased()
    {
        var cast = new StoryCast();
        var content = StoryContent.Load(Path.Combine(StoryRealWorldTests.Data(), "story"));
        // every visit with a talking scene behind it puts somebody at the place
        var visited = 0;
        var game = new StoryPlaythroughTests.Game();
        foreach (var step in content.Steps)
        {
            if (step.Kind == StepKind.Activity && step.Stages is [{ Kind: StageKind.Goto }, { Kind: StageKind.Scene }, ..]
                && content.Scene(step.Stages[1].Scenes[0])!.Lines.Any(l => l.Channel == "stem" && l.Speaker is not ("speaker.tammo" or "speaker.tessa")))
            {
                foreach (var before in content.Steps.TakeWhile(s => s.Id != step.Id)) game.Story.Story.MarkDone(One, before.Id);
                if (step.Optional) game.Sim.Enqueue(new PickStoryStep(One, step.Id));
                game.Step(2);
                game.Story.World.Cast(One, content, cast);
                Check.That(cast.Figures.Count > 0, $"nobody at {step.Id}");
                if (++visited == 5) break;
            }
        }
        Check.Equal(5, visited, "visits checked");

        var chase = At("M07");
        Begin(chase, "M07");
        for (var i = 0; i < 3 && chase.Story.Story.MissionOf(One)!.Current.Kind == StageKind.Scene; i++)
        {
            chase.Sim.Enqueue(new SceneFinished(One, chase.Story.Story.MissionOf(One)!.Playing[^1]));
            chase.Step(3);
        }
        chase.Sim.Publish(new StorySignal(One, "boarded:M07", 1, null, null));
        chase.Step(3);
        chase.Story.World.Cast(One, content, cast);
        Check.That(cast.Mounts is [{ Model: "tankwagen" }], "the truck being chased");
    }
}

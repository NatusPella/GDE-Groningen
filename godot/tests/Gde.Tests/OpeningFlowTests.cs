using Gde.Core;
using Gde.Pedestrians;
using Gde.Story;
using Gde.Town;

namespace Gde.Tests;

/// <summary>The first quarter of a new story: what waits for what, for each player on their own.</summary>
public static class OpeningFlowTests
{
    private static readonly PlayerId One = new(1), Two = new(2);

    private static StoryPlaythroughTests.Game Game() => new();

    private static void Seconds(StoryPlaythroughTests.Game g, double seconds) => g.Step((int)(seconds / Simulation.TickSeconds) + 1);

    private static void Stand(StoryPlaythroughTests.Game g, PlayerId who, double x, double y) => g.Do(new MoveCommand(who, new WorldPos(x, y), 0), 2);

    private static string? Step(StoryPlaythroughTests.Game g, PlayerId who) => g.Story.Story.CurrentStep(who)?.Id;

    private static StageDef Stage(StoryPlaythroughTests.Game g, string step, int stage = 0) =>
        g.Story.Content.Steps[g.Story.Content.IndexOf(step)].Stages[stage];

    private static void SkipTo(StoryPlaythroughTests.Game g, PlayerId who, string step)
    {
        foreach (var s in g.Story.Content.Steps.TakeWhile(s => s.Id != step)) g.Story.Story.MarkDone(who, s.Id);
        g.Step(2);
    }

    [Test]
    public static void TheOpeningStepWaitsForTheFilms()
    {
        var g = Game();
        // the films take about 204 s and a creator may stand open a while
        Seconds(g, 500);
        Check.Equal("M00", Step(g, One)!, "the story moved on under the film:");
        g.Do(new SceneFinished(One, "C00.3"), 2);
        Check.Equal("h1x-flat", Step(g, One)!);
    }

    [Test]
    public static void TheOpeningIsFourScenesAndTheArrivalEndsIt()
    {
        var g = Game();
        Check.Equal("C00.1 C00.1b C00.2 C00.3", string.Join(' ', Stage(g, "M00").Scenes));
        foreach (var scene in new[] { "C00.1", "C00.1b", "C00.2" }) g.Do(new SceneFinished(One, scene), 2);
        Check.Equal("M00", Step(g, One)!, "the flight and the taxi are not the end:");
        g.Do(new SceneFinished(One, "C00.3"), 2);
        Check.Equal("h1x-flat", Step(g, One)!);
    }

    [Test]
    public static void AGameSavedInsideTheOpeningGoesOnWithIt()
    {
        var g = Game();
        g.Do(new SceneFinished(One, "C00.1"), 2);
        var loaded = new StorySystem(g.Story.Content, g.Economy.Wallet, null!);
        loaded.Load(System.Text.Json.Nodes.JsonNode.Parse(g.Story.Story.Save().ToJsonString())!);
        Check.Equal("M00", loaded.CurrentStep(One)!.Id);
        Check.Equal(StageKind.Scene, loaded.ActivityOf(One)!.Current.Kind);
    }

    [Test]
    public static void WhoJoinsAfterTheOpeningGetsTheGoalWithoutTheFilms()
    {
        var g = Game();
        g.Do(new SceneFinished(One, "C00.3"), 2);
        g.Sim.Join(Two, "gast");
        g.Step(2);
        Check.Equal("M00", Step(g, Two)!);
        Check.That(Gde.Ui.OpeningCreators.JoinsLate([g.Story.Story.IsDone(One, "M00")]), "the other one is past the opening");
        Check.That(!Gde.Ui.OpeningCreators.JoinsLate([false, false]), "from the waiting room everybody watches");
        foreach (var scene in Stage(g, "M00").Scenes) g.Do(new SceneFinished(Two, scene), 2);
        Check.Equal("h1x-flat", Step(g, Two)!);
        Check.Equal("h1x-flat", Step(g, One)!);
    }

    [Test]
    public static void SkippingTheOpeningStopsAtEverythingThereIsToDo()
    {
        var films = Gde.Cutscenes.CutsceneLibrary.Load(Path.Combine(RulesSource.Godot, "data-src", "cutscenes")).All
            .Where(f => f.Id.StartsWith("opening-", StringComparison.Ordinal)).OrderBy(f => f.Id, StringComparer.Ordinal).ToArray();
        var creators = new Gde.Ui.OpeningCreators(() => Gde.Ui.OpeningCreators.MomentsOf(films));
        creators.Start();
        // what a skip may not jump over: a creator still to come, or a film the player sits in
        string Stops() => string.Join(' ', films.Where(f => f.Interactive || creators.Waiting(f.Id) is not null).Select(f => f.Id));
        Check.Equal("opening-1 opening-3 opening-4", Stops());
        creators.Due(null, 0, true);
        creators.Due(null, 0, true);
        Check.Equal("opening-3", Stops());
        foreach (var film in films)
        {
            Check.That(film.Travels, $"{film.Id} does not load the world where it plays");
            Check.That(film.Lines.All(l => l.At + l.Dur <= film.Duration), $"{film.Id} ends before its lines do");
        }
        // mostly from the seats, with the things that are talked about and the car itself seen from outside (owner 31-12)
        var ride = films.Single(f => f.Interactive).Shots;
        var seats = ride.Count(s => s.Shot == "seat");
        Check.That(seats >= 10 && ride.Length - seats >= 6, $"the ride mixes the cab and the outside: {seats} of {ride.Length} from the seats");
    }

    [Test]
    public static void TheFirstDriveCanBeSkippedByItsDriverOnly()
    {
        var g = Game();
        var goal = Stage(g, "h1-vismarkt").At!;
        var car = g.Vehicles.Spawn("mug", goal.X + 900, goal.Y);
        Stand(g, One, goal.X + 900, goal.Y);
        g.Do(new Gde.Vehicles.EnterVehicle(One, car.Id), 2);
        SkipTo(g, One, "h1x-flat");
        g.Do(new Gde.Vehicles.SkipDrive(One), 2);
        Check.Equal(true, car.X > goal.X + 800, "skipped outside the first drive:");
        SkipTo(g, One, "h1-vismarkt");
        g.Do(new Gde.Vehicles.SkipDrive(Two), 2);
        Check.Equal(true, car.X > goal.X + 800, "a player who does not drive moved the car:");
        g.Do(new Gde.Vehicles.SkipDrive(One), 2);
        Check.Equal(true, Math.Abs(car.X - goal.X) < 5, "the car did not arrive:");
    }

    [Test]
    public static void TheFlatCountsOnceThePlayerHasBeenInside()
    {
        var g = Game();
        g.Sim.Join(Two, "gast");
        SkipTo(g, One, "h1x-flat");
        SkipTo(g, Two, "h1x-flat");
        var door = Stage(g, "h1x-flat").At!;
        Stand(g, One, door.X, door.Y);
        Stand(g, Two, door.X, door.Y);
        Seconds(g, 30);
        Check.Equal(0, g.Story.Story.ActivityOf(One)!.Stage, "standing at the door was enough:");
        // a guest walks in: only their own story goes on
        g.Do(new EnterOwnHome(Two), 2);
        Check.Equal(1, g.Story.Story.ActivityOf(Two)!.Stage);
        Check.Equal(0, g.Story.Story.ActivityOf(One)!.Stage);
        // a home screen opened from across town does not count
        Stand(g, One, door.X + 2000, door.Y);
        g.Do(new EnterOwnHome(One), 2);
        Check.Equal(0, g.Story.Story.ActivityOf(One)!.Stage);
    }

    [Test]
    public static void AnOldSaveInTheFlatStepStillPlays()
    {
        var g = Game();
        SkipTo(g, One, "h1x-flat");
        var old = g.Story.Story.Save().ToJsonString().Replace("\"stage\":0", "\"stage\":1");
        var loaded = new StorySystem(g.Story.Content, g.Economy.Wallet, null!);
        loaded.Load(System.Text.Json.Nodes.JsonNode.Parse(old)!);
        Check.Equal("h1x-flat", loaded.CurrentStep(One)!.Id);
        Check.Equal(StageKind.Scene, loaded.ActivityOf(One)!.Current.Kind);
        // the third stage of before (carrying the boxes in) is gone: such a save starts the step again
        loaded.Load(System.Text.Json.Nodes.JsonNode.Parse(old.Replace("\"stage\":1", "\"stage\":2"))!);
        Check.Equal("h1x-flat", loaded.CurrentStep(One)!.Id);
        Check.That(loaded.ActivityOf(One) is null, "a stage that is no more was restored");
    }

    [Test]
    public static void TheVismarktFilmWaitsUntilYouStandStillAtTheSign()
    {
        var g = Game();
        SkipTo(g, One, "h1-vismarkt");
        var goal = Stage(g, "h1-vismarkt");
        Check.That(goal.At!.Radius <= 20 && goal.Stop > 0, "the film starts from too far or while moving");
        Stand(g, One, goal.At.X + 100, goal.At.Y);
        Seconds(g, 3);
        Check.Equal(0, g.Story.Story.ActivityOf(One)!.Stage, "from 100 m:");
        Stand(g, One, goal.At.X, goal.At.Y);
        Seconds(g, 1.2);
        Check.Equal(1, g.Story.Story.ActivityOf(One)!.Stage);
    }

    private static void FinishScene(StoryPlaythroughTests.Game g, PlayerId who)
    {
        var run = g.Story.Story.ActivityOf(who)!;
        g.Do(new SceneFinished(who, run.Playing[^1]), 3);
    }

    [Test]
    public static void StepsAtOneSpotDoNotCompleteBackToBack()
    {
        var g = Game();
        SkipTo(g, One, "J1");
        var flat = Stage(g, "J1").At!;
        Stand(g, One, flat.X, flat.Y);
        Seconds(g, 1);
        FinishScene(g, One);
        Check.Equal("N2", Step(g, One)!);
        Seconds(g, 20);
        Check.Equal(0, g.Story.Story.ActivityOf(One)!.Stage, "N2 followed J1 at once:");
        Check.That(g.Story.Story.Pausing(One), "not said to be waiting");
        // a calm moment is enough
        Seconds(g, 30);
        Check.Equal(1, g.Story.Story.ActivityOf(One)!.Stage);
        FinishScene(g, One);
        // and so is leaving and coming back
        Stand(g, One, flat.X + 200, flat.Y);
        Stand(g, One, flat.X, flat.Y);
        Seconds(g, 0.2);
        Check.Equal(("W1", 1), (Step(g, One)!, g.Story.Story.ActivityOf(One)!.Stage));
    }

    [Test]
    public static void TheChatOfTheStuntAnswersToWhatThePlayerDoes()
    {
        var g = Game();
        var run = g.Reach("M01", 1);
        var step = run.Step;
        Check.That(!g.Cued.Any(c => c.Scene.StartsWith("M01.4", StringComparison.Ordinal)), "reactions before anything happened");
        var held = run.SecondsLeft!.Value;
        Seconds(g, 5);
        Check.Equal(held, run.SecondsLeft!.Value, "the clock ran before the first hit:");
        for (var i = 0; i < 30 * 120 && !g.Cued.Any(c => c.Scene == "M01.4:0-1"); i++) g.Tick(step);
        Check.That(g.Cued.Any(c => c == (One, "M01.4:0-1")), "no word about the first prop");
        var after = run.SecondsLeft!.Value;
        Seconds(g, 1);
        Check.That(run.SecondsLeft!.Value < after, "the clock still stands");
        g.Sim.Publish(new PedestrianRunOver(default, default, 1, 0, 5, false, true, One));
        g.Step(2);
        Check.Equal(1, g.Cued.Count(c => c.Scene == "M01.4:6-9"), "the person:");
        Check.Equal(1, g.Cued.Count(c => c.Scene == "M01.4:0-1"), "said twice:");
    }

    [Test]
    public static void TheClockStartsByItselfAfterTenSeconds()
    {
        var g = Game();
        var run = g.Reach("M01", 1);
        var held = run.SecondsLeft!.Value;
        Seconds(g, 13);
        Check.That(run.SecondsLeft!.Value < held, "the clock never started");
    }

    [Test]
    public static void TheOpeningDataSaysEachThingOnce()
    {
        var content = Game().Story.Content;
        var m01 = content.Steps[content.IndexOf("M01")];
        Check.That(!m01.Cues.Any(c => c.Scene == "O1"), "O1 is played by the bridge and by the step");
        Check.That(!m01.Stages[1].Cues.Contains("M01.4"), "the reactions play before anything happens");
        var root = new DirectoryInfo(AppContext.BaseDirectory);
        while (root is not null && !File.Exists(Path.Combine(root.FullName, "Directory.Build.props"))) root = root.Parent;
        var data = Path.Combine(root!.FullName, "data-src");
        var talk = TalkContent.Load(Path.Combine(data, "talk"));
        Check.Equal(0, talk.Missions["M01"].Intro.Length, "the film has just said it:");
        var bench = TownData.Load(data).Changes.First(c => c.Id == "bankje_flatplein");
        Check.Equal("M01", bench.Trigger.NaStap!);
    }
}

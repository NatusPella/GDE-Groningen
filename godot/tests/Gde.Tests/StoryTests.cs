using System.Text.Json;
using Gde.Core;
using Gde.Story;

namespace Gde.Tests;

public static class StoryTests
{
    private static readonly PlayerId One = new(1), Two = new(2);

    private sealed class Wallet : IWallet
    {
        public readonly Dictionary<PlayerId, long> Money = [];
        public readonly List<(PlayerId Player, long Amount, string Reason)> Log = [];
        public long Balance(PlayerId player) => Money.GetValueOrDefault(player);
        public void Earn(PlayerId player, long amount, TextKey reason, SimContext context)
        {
            Money[player] = Balance(player) + amount;
            Log.Add((player, amount, reason.Id));
        }
        public bool TrySpend(PlayerId player, long amount, TextKey reason, SimContext context)
        {
            if (Balance(player) < amount) return false;
            Money[player] = Balance(player) - amount;
            Log.Add((player, -amount, reason.Id));
            return true;
        }
    }

    private sealed class Facts : IStoryFacts
    {
        public readonly HashSet<PlayerId> Without = [];
        public bool Has(PlayerId player, string fact) => !Without.Contains(player);
    }

    private sealed class Game
    {
        public readonly StoryContent Content;
        public readonly Simulation Sim = new();
        public readonly StorySystem Story;
        public readonly Wallet Wallet = new();
        public readonly Facts Facts = new();
        public readonly List<IEvent> Events = [];

        public Game(StoryContent? content = null, params PlayerId[] players)
        {
            Content = content ?? Data();
            Sim.Add(Story = new StorySystem(Content, Wallet, Facts));
            foreach (var id in players) Sim.Join(id, "p" + id.Value);
            Step();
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
            Step();
        }

        public void Move(PlayerId id, double x, double y) => Do(new MoveCommand(id, new WorldPos(x, y), 0));

        public void Signal(PlayerId id, string signal, int amount = 1, string? subject = null, WorldPos? where = null)
        {
            Sim.Publish(new StorySignal(id, signal, amount, subject, where));
            Step();
        }

        public void SkipTo(PlayerId id, string step)
        {
            foreach (var s in Content.Steps.TakeWhile(s => s.Id != step)) Story.MarkDone(id, s.Id);
            Step();
        }

        public void Start(PlayerId id, string step)
        {
            var start = Content.Steps[Content.IndexOf(step)].Start!;
            Move(id, start.X, start.Y);
            Do(new StartMission(id, step));
            Check.That(Story.MissionOf(id) is not null, $"{step} did not start");
        }

        /// <summary>Does what the current stage asks, as this player.</summary>
        public void Play(PlayerId id, StoryRun run)
        {
            var stage = run.Current;
            var index = run.Stage;
            switch (stage.Kind)
            {
                case StageKind.Scene:
                    // everyone in the group has to see it
                    foreach (var member in run.Members.ToArray()) Do(new SceneFinished(member, stage.Scenes[^1]));
                    break;
                case StageKind.Goto: Move(id, stage.At!.X, stage.At.Y); break;
                case StageKind.Hold:
                    Move(id, stage.At!.X, stage.At.Y);
                    Step((int)(stage.Seconds / Simulation.TickSeconds) + 2);
                    break;
                case StageKind.Choice: Do(new ChooseOption(id, 0)); break;
                case StageKind.Route:
                    foreach (var p in stage.Points) Move(id, p.X, p.Y);
                    break;
                case StageKind.Signal:
                    var where = stage.At is { } a ? new WorldPos(a.X, a.Y) : (WorldPos?)null;
                    for (var n = 0; n < stage.Count && run.Stage == index; n++) Signal(id, stage.Signal!, 1, "s" + n, where);
                    break;
            }
        }

        public void Finish(PlayerId id, string step)
        {
            for (var guard = 0; !Story.IsDone(id, step); guard++)
            {
                Check.That(guard < 40, $"{step} does not finish");
                if (Story.MissionOf(id) is null && Story.ActivityOf(id) is null) Step(); // the next one opens a tick later
                var run = Story.MissionOf(id) is { } m && m.Step.Id == step ? m : Story.ActivityOf(id);
                Check.That(run?.Step.Id == step, $"{step} is not running");
                Play(id, run!);
            }
        }
    }

    private static string Root()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null && !File.Exists(Path.Combine(dir.FullName, "Directory.Build.props"))) dir = dir.Parent;
        return dir!.FullName;
    }

    private static StoryContent Data() => StoryContent.Load(Path.Combine(Root(), "data-src", "story"));

    private static Dictionary<string, string> Texts() =>
        JsonSerializer.Deserialize<Dictionary<string, string>>(File.ReadAllText(Path.Combine(Root(), "text", "story.nl.json")))!;

    [Test]
    public static void DataIsValid()
    {
        var content = Data();
        var errors = content.Validate(Texts());
        Check.That(errors.Count == 0, string.Join("; ", errors.Take(10)));
        Check.Equal("M00", content.Steps[0].Id);
        Check.Equal("M06", string.Join(",", content.Steps.Where(s => !s.Built).Select(s => s.Id)), "unconverted:");
    }

    [Test]
    public static void ValidatorFindsBrokenData()
    {
        var content = new StoryContent(
            [new StepDef { Id = "a", Kind = StepKind.Mission, Title = "t", MinReward = 5, Stages = [new StageDef { Kind = StageKind.Scene, Scenes = ["none"] }] }],
            []);
        var errors = string.Join("; ", content.Validate(new Dictionary<string, string>()));
        foreach (var expected in new[] { "missing text t", "mission without start", "reward out of range", "unknown scene none" })
            Check.That(errors.Contains(expected), $"not reported: {expected} in {errors}");
    }

    [Test]
    public static void EveryClipExists()
    {
        var game = Path.Combine(Root(), "..", "game");
        var lines = Data().Scenes.SelectMany(s => s.Lines).ToList();
        var missing = lines.Where(l => l.Clip is not null && !File.Exists(Path.Combine(game, l.Clip))).ToList();
        Check.That(missing.Count == 0, $"{missing.Count} clips missing, first {missing.FirstOrDefault()?.Clip}");
        Check.That(lines.Count(l => l.Clip is not null) > 500, "too few recorded lines");
    }

    [Test]
    public static void OneLineIsLinkedToItsRecording()
    {
        var line = Data().Scene("C00.1")!.Lines[0];
        Check.Equal("Rikus", Texts()[line.Speaker]);
        Check.That(line.Clip!.StartsWith("audio/voicelines/lines/"), line.Clip);
        Check.Equal("radio", line.Channel);
    }

    [Test]
    public static void ActOnePlaysThroughUpToTheMuseum()
    {
        var game = new Game(players: One);
        game.Wallet.Money[One] = 100;
        for (var guard = 0; game.Story.CurrentStep(One)!.Id != "M06"; guard++)
        {
            Check.That(guard < 100, "stuck");
            var step = game.Story.CurrentStep(One)!;
            Check.That(!step.Optional, "an optional step came up unasked");
            if (step.Kind == StepKind.Mission) game.Start(One, step.Id);
            game.Finish(One, step.Id);
        }
        Check.That(game.Story.IsDone(One, "M05") && game.Story.IsDone(One, "M04"), "missions not done");
        Check.That(game.Wallet.Log.Any(e => e is { Amount: -150 }), "no fee paid at the counter");
        Check.That(game.Events.OfType<SceneCued>().Any(e => e.Scene == "M01.6"), "no outro");
        Check.That(game.Events.OfType<SceneCued>().Any(e => e.Scene == "R1.1"), "no radio after M03");
        Check.That(game.Events.OfType<StoryMessage>().Any(), "no text messages");
    }

    [Test]
    public static void OptionalStepOnlyWhenPicked()
    {
        var game = new Game(players: One);
        var optional = game.Content.Steps.First(s => s.Optional);
        game.SkipTo(One, optional.Id);
        Check.That(game.Story.CurrentStep(One)!.Id != optional.Id, "optional step is in the main line");
        game.Do(new PickStoryStep(One, optional.Id));
        game.Step();
        Check.Equal(optional.Id, game.Story.ActivityOf(One)!.Step.Id);
        game.Finish(One, optional.Id);
        Check.That(!game.Story.CurrentStep(One)!.Optional, "back to the main line");
    }

    [Test]
    public static void ActivitiesAreOwnAndScenesDoNotBlock()
    {
        var game = new Game(players: [One, Two]);
        Check.Equal("M00", game.Story.ActivityOf(Two)!.Step.Id);
        game.Finish(One, "M00");
        Check.That(!game.Story.IsDone(Two, "M00"), "progress leaked to the other player");
        // nobody reports the scene: it moves on by itself
        var seconds = game.Content.Steps[0].Stages[0].Scenes.Sum(s => game.Content.Scene(s)!.Seconds);
        game.Step((int)((seconds + StorySystem.SceneGrace) * 30) + 2);
        Check.That(game.Story.IsDone(Two, "M00"), "scene blocked the story");
    }

    [Test]
    public static void GroupMissionPaysEveryMemberOnceWithBonus()
    {
        var game = new Game(players: [One, Two]);
        game.SkipTo(One, "M02");
        game.SkipTo(Two, "M02");
        game.Start(One, "M02");
        var invite = game.Events.OfType<MissionInvited>().Single(e => e.Player == Two);
        Check.That(!invite.Spoiler, "no spoiler");
        game.Do(new JoinMission(Two, invite.Mission, true));
        game.Finish(One, "M02");
        Check.That(game.Story.IsDone(Two, "M02"), "member got no progress");
        Check.Equal(600L, game.Wallet.Balance(One));
        Check.Equal(600L, game.Wallet.Balance(Two));

        // the one who is done can help the other again, and is not paid twice
        var other = new Game(players: [One, Two]);
        other.SkipTo(One, "M02");
        other.SkipTo(Two, "M02");
        other.Story.MarkDone(Two, "M02");
        other.Start(One, "M02");
        other.Do(new JoinMission(Two, other.Story.MissionOf(One)!.Id, true));
        other.Finish(One, "M02");
        Check.Equal(0L, other.Wallet.Balance(Two));
        Check.Equal(600L, other.Wallet.Balance(One));
    }

    [Test]
    public static void SpoilerInviteAndDeclineChangeNothing()
    {
        var game = new Game(players: [One, Two]);
        game.SkipTo(One, "M02");
        game.Start(One, "M02");
        var invite = game.Events.OfType<MissionInvited>().Single(e => e.Player == Two);
        Check.That(invite.Spoiler, "spoiler expected");
        game.Do(new JoinMission(Two, invite.Mission, false));
        game.Finish(One, "M02");
        Check.That(!game.Story.IsDone(Two, "M02"), "declined but got the step");
        Check.Equal(0L, game.Wallet.Balance(Two));
    }

    [Test]
    public static void NoLateJoinInTimedMissions()
    {
        var game = new Game(players: One);
        game.SkipTo(One, "M01");
        game.Start(One, "M01");
        game.Step((int)(StorySystem.JoinWindow * 30) + 1);
        game.Sim.Join(Two, "p2");
        game.Step(2);
        Check.That(!game.Events.OfType<MissionInvited>().Any(), "late invite for a timed mission");
        game.Do(new JoinMission(Two, game.Story.MissionOf(One)!.Id, true));
        Check.That(game.Story.MissionOf(Two) is null, "joined halfway");
    }

    [Test]
    public static void LateJoinInUntimedMissionUntilTheLastStage()
    {
        var game = new Game(players: One);
        game.SkipTo(One, "M02");
        game.Start(One, "M02");
        game.Step((int)(StorySystem.JoinWindow * 30) + 1);
        game.Sim.Join(Two, "p2");
        game.Step(2);
        var invite = game.Events.OfType<MissionInvited>().Single();
        var run = game.Story.MissionOf(One)!;
        while (run.Stage < run.Step.Stages.Length - 1) game.Play(One, run);
        game.Do(new JoinMission(Two, invite.Mission, true));
        Check.That(game.Story.MissionOf(Two) is null, "joined on the last stage");
    }

    [Test]
    public static void MissionSurvivesTheStarterLeaving()
    {
        var game = new Game(players: [One, Two]);
        game.SkipTo(One, "M02");
        game.SkipTo(Two, "M02");
        game.Start(One, "M02");
        game.Do(new JoinMission(Two, game.Story.MissionOf(One)!.Id, true));
        game.Sim.Leave(One);
        game.Step(2);
        Check.Equal(Two, game.Story.MissionOf(Two)!.Members.Single());
        game.Finish(Two, "M02");
        Check.That(!game.Story.IsDone(One, "M02"), "the one who left is not done");
        Check.Equal(400L, game.Wallet.Balance(Two));
    }

    [Test]
    public static void FailedMissionResumesAtTheCheckpoint()
    {
        var game = new Game(players: One);
        game.SkipTo(One, "M01");
        game.Start(One, "M01");
        game.Play(One, game.Story.MissionOf(One)!);
        game.Play(One, game.Story.MissionOf(One)!);
        game.Step(421 * 30);
        Check.That(game.Events.OfType<MissionFailed>().Any(), "no failure");
        Check.That(game.Story.MissionOf(One) is null, "still running");
        game.Start(One, "M01");
        var run = game.Story.MissionOf(One)!;
        Check.Equal(2, run.Stage);
        Check.That(run.TimeLeft >= StorySystem.ResumeSeconds - 1, "no time left after resume");
        game.Signal(One, "damage", 200);
        game.Finish(One, "M01");
        Check.Equal(100L, game.Wallet.Balance(One));
    }

    [Test]
    public static void RaceStartsOverAndNeedsABike()
    {
        var game = new Game(players: One);
        game.SkipTo(One, "M05");
        game.Facts.Without.Add(One);
        var start = game.Content.Steps[game.Content.IndexOf("M05")].Start!;
        game.Move(One, start.X, start.Y);
        game.Do(new StartMission(One, "M05"));
        Check.That(game.Story.MissionOf(One) is null, "started without a bike");
        game.Facts.Without.Clear();
        game.Start(One, "M05");
        game.Play(One, game.Story.MissionOf(One)!);
        game.Do(new LeaveMission(One));
        game.Start(One, "M05");
        Check.Equal(0, game.Story.MissionOf(One)!.Stage);
    }

    [Test]
    public static void SaveAndLoadKeepTheStory()
    {
        var game = new Game(players: One);
        game.SkipTo(One, "h1x-flat");
        game.SkipTo(Two, "M03");
        game.Sim.Join(Two, "p2");
        game.Step();
        game.Start(Two, "M03");
        for (var i = 0; i < 3; i++) game.Play(Two, game.Story.MissionOf(Two)!);
        var verken = game.Content.Steps.First(s => s.Stages is [{ Kind: StageKind.Signal, Distinct: true, At: not null }]);
        game.SkipTo(One, verken.Id);
        game.Do(new PickStoryStep(One, verken.Id));
        game.Step();
        var at = verken.Stages[0].At!;
        game.Signal(One, "landmark", 1, "molen", new WorldPos(at.X, at.Y));
        game.Signal(One, "landmark", 1, "molen", new WorldPos(at.X, at.Y));
        game.Signal(One, "landmark", 1, "ver", new WorldPos(at.X + 10000, at.Y));
        Check.Equal(1, game.Story.ActivityOf(One)!.Count);

        var save = game.Sim.Save().ToJsonString();
        var loaded = new Game();
        loaded.Sim.Load(System.Text.Json.Nodes.JsonNode.Parse(save)!.AsObject());
        loaded.Sim.Join(One, "p1");
        loaded.Sim.Join(Two, "p2");
        loaded.Step(2);
        Check.That(loaded.Story.IsDone(Two, "M02"), "progress lost");
        var activity = loaded.Story.ActivityOf(One)!;
        Check.Equal(verken.Id, activity.Step.Id);
        Check.Equal(1, activity.Count);
        loaded.Signal(One, "landmark", 1, "molen", new WorldPos(at.X, at.Y));
        Check.Equal(1, activity.Count, "seen list lost:");
        loaded.Start(Two, "M03");
        Check.Equal(3, loaded.Story.MissionOf(Two)!.Stage);
    }

    [Test]
    public static void TickingDoesNotAllocate()
    {
        var game = new Game(players: [One, Two]);
        game.SkipTo(One, "M01");
        game.SkipTo(Two, "M01");
        game.Start(One, "M01");
        game.Play(One, game.Story.MissionOf(One)!);
        game.Step(10);
        Check.Equal(0L, Check.Allocated(() => game.Sim.Step()));
    }
}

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
        public readonly HashSet<PlayerId> Wanted = [];
        public bool Has(PlayerId player, string fact) => fact == "wanted" ? Wanted.Contains(player) : !Without.Contains(player);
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

        public void Happen(IEvent happened)
        {
            Sim.Publish(happened);
            Step(2);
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
                    foreach (var member in run.Members.ToArray()) Do(new SceneFinished(member, run.Playing[^1]));
                    break;
                case StageKind.Goto:
                    Move(id, stage.At!.X, stage.At.Y);
                    // a breather: who stood at the goal already waits for it
                    Step((int)((stage.Stop + stage.Breather) / Simulation.TickSeconds) + 2);
                    break;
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
        Directory.GetFiles(Path.Combine(Root(), "text"), "story*.nl.json")
            .SelectMany(f => JsonSerializer.Deserialize<Dictionary<string, string>>(File.ReadAllText(f))!).ToDictionary();

    [Test]
    public static void AResprayInTheGarageCountsForTheMission()
    {
        var one = new PlayerId(1);
        var game = new Game(players: one);
        game.SkipTo(one, "M02");
        game.Start(one, "M02");
        var run = game.Story.MissionOf(one)!;
        for (var i = 0; i < 40 && run.Current.Signal != "garage:resprayed"; i++)
        {
            if (run.Current.Kind == StageKind.Signal) game.Signal(one, run.Current.Signal!, run.Current.Count);
            else game.Play(one, run);
        }
        var stage = run.Stage;
        game.Happen(new Gde.Economy.VehicleResprayed(one));
        Check.Equal(stage + 1, run.Stage, "the respray did not count");
    }

    // #1169: story mode has no clock, neither of a mission, a stage nor a window (missions.js stageLimit, missionwindow.js)
    [Test]
    public static void StoryModeHasNoTimeLimit()
    {
        var content = Data();
        var timed = content.Steps.Where(s => s.Kind == StepKind.Mission && (s.TimeLimit > 0 || s.Window is not null || s.Stages.Any(x => x.TimeLimit > 0))).ToList();
        Check.That(timed.Any(s => s.Id == "M05"), "M05 is timed");
        foreach (var step in timed)
        {
            var game = new Game(content, One);
            game.Story.Options = _ => Gde.Challenge.DifficultyOptions.Normal with { StoryMode = true };
            game.SkipTo(One, step.Id);
            game.Start(One, step.Id);
            var run = game.Story.MissionOf(One)!;
            var seconds = Math.Max(step.TimeLimit, Math.Max(step.Window?.Seconds + step.Window?.Extra ?? 0, step.Stages.Max(x => x.TimeLimit)));
            // stage by stage, far longer than its clock, as far as this rig can play it
            var reached = 0;
            while (game.Story.MissionOf(One) == run)
            {
                reached = run.Stage;
                Check.That(run.SecondsLeft is null, $"{step.Id} stage {reached} shows a clock");
                if (run.Current.Kind is not (StageKind.Scene or StageKind.Pay)) game.Step((int)((seconds + 5) / Simulation.TickSeconds));
                if (game.Story.MissionOf(One) != run) break;
                if (run.Stage == reached) game.Play(One, run);
                if (run.Stage == reached) break;
            }
            if (step.Window is { } covered) Check.That(reached >= covered.From, $"{step.Id} never reached its window");
            Check.That(!game.Events.OfType<MissionFailed>().Any(), $"{step.Id} ran out of time");
        }
    }

    [Test]
    public static void AGuestCanBeToldAboutARunWithoutClock()
    {
        var run = new Gde.Story.RunPicture(1, "M05", 1, 0, 0, double.PositiveInfinity, 0, false, 0, double.PositiveInfinity, 0, [1], [], [], null, 0, 0, 0, false, [], 0, 100, 0);
        var text = Gde.Linked.Multiplayer.StorySection.Write(new StoryPicture(run, null, null));
        Check.That(Gde.Linked.Multiplayer.StoryMirror.Read(text)?.Mission is { TimeLeft: double.PositiveInfinity }, text);
    }

    [Test]
    public static void DataIsValid()
    {
        var content = Data();
        var errors = content.Validate(Texts());
        Check.That(errors.Count == 0, string.Join("; ", errors.Take(10)));
        Check.Equal("M00", content.Steps[0].Id);
        Check.Equal("", string.Join(",", content.Steps.Where(s => !s.Built).Select(s => s.Id)), "unconverted:");
        Check.Equal(30, content.Steps.Count(s => s.Kind == StepKind.Mission && !s.Side), "missions:");
        Check.That(content.Steps.Zip(content.Steps.Skip(1)).All(p => p.First.Order < p.Second.Order), "steps out of order");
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
        // the radio in the taxi, after the trailer voice that lives outside the banks
        var line = Data().Scene("C00.2")!.Lines.Last(l => l.Channel == "radio");
        Check.Equal("Rikus", Texts()[line.Speaker]);
        Check.That(line.Clip!.StartsWith("audio/voicelines/lines/"), line.Clip);
        Check.Equal("radio", line.Channel);
    }

    /// <summary>Plays the whole main line as one player; returns the number of steps played.</summary>
    // the main line as 0.75 had it: the recipe and the heist late, five errands that are gone now
    private static readonly string[] Old075 = (
        "M00 h1x-flat h1-vismarkt M01 N1 J1 N2 W1 h2-scooters h2-bon M02 N3 N4 h2x-proefrit h2x-duif h2x-paddepoel " +
        "h2x-loket M03 h3-omroeper h3-bert h3-koos M05 h3-fiets N10 h3-kiezelweek h3-borrel h3-concierge h3-plantsoen h3-euroborg h3-oosterhaven h3x-pakketten h3x-bezorgdag " +
        "h3x-padel h3x-soep h3x-soepronde h3x-verkencentrum h3x-eierbal N8 T1 M09 h4x-wierde K1 h4-beheer T2 N6 N5 h4-aaltje h4x-melken " +
        "h4x-dijk h4x-bel h5-mand J3 h5d-joost h5-ypie h5d-melken h5-weer h5d-hooi M10 A1 h5-loonwerker h5-oogstfeest h5d-sleutel V1 h6-bord " +
        "h6-scheids V2 h6d-handschoen V3 h6x-training h6x-oefenduel h6-cafe N11 D1 D2 h7-wijziging d7x-rooster D3 h7x-spoor K2 Z1 " +
        "Z2 Z3 h8-rubberboot d8x-touwtje h8x-rondvaart M12 M15 L1 L2 dlx-windwijzer h9-pont h9-zandbank h9-reddingspost h9-wadgids h9-vogelhut h9y-veer " +
        "J4 N9 h10-lamp N12 d10x-koelkast J6 h10-euroborg h10-bestelling h10x-stand M07 M08 h11-mem h11-inschrijving h11y-plan d11x-eieren d11x-lijn " +
        "h11y-proef d11x-bak h11y-jury h11y-brief h12-hoving M04 h12y-bewaking h12d-joost h12-henk h12d-plattegrond h12d-rondes h12d-gereedschap h12y-omroep h12d-avond M06 h16-oudwoude " +
        "M11 M13 K3 M14 J2 W2 h13-bankje T3 M16 A2 M17 M18 J5 M19 h14-perron h14-kanaal " +
        "h14-terapel T4 M20 M21 F1 M22 d15x-pand h15-horloge h15-jas h15-brief d15x-tamtes F2 d15x-eerstebak d15x-proefdag d16x-route M23 " +
        "M24 M25 d16x-taxi d16x-hindrik M26 F3 F4 F5 h16-vrijdag h16-bankje E M27 M28 M29 T5 M30 " +
        "F6 ").Split(' ', StringSplitOptions.RemoveEmptyEntries);

    // a 0.75 save halfway: just before the errands (the hardest case), just after the heist, and in between
    [Test]
    public static void ASaveFrom075LosesNothingRepeatsNothingAndNeverSticks()
    {
        foreach (var cut in new[] { "M07", "h11y-meel", "M06", "M13" })
        {
            var done = Old075.TakeWhile(s => s != cut).ToArray();
            var old = OldSave((One, done, cut == "h11y-meel" ? "d11x-eieren" : null));
            var game = new Game();
            game.Sim.Load(old);
            game.Sim.Join(One, "p1");
            game.Step(2);
            Check.That(done.All(s => game.Story.IsDone(One, s)), $"{cut}: progress lost");
            game.Events.Clear();
            PlayRest(game, One);
            var again = game.Events.OfType<StepCompleted>().Where(e => done.Contains(e.Step)).Select(e => e.Step).ToArray();
            Check.That(again.Length == 0, $"{cut}: played again: {string.Join(' ', again)}");
            Check.That(game.Story.IsDone(One, "M26") && game.Story.IsDone(One, "F6"), $"{cut}: end not reached");
        }
    }

    // Samen spelen: one save, two players at different points; each goes on from their own
    [Test]
    public static void TwoPlayersFromOneOldSaveEachGoOnFromTheirOwnPoint()
    {
        var early = Old075.TakeWhile(s => s != "M09").ToArray();
        var late = Old075.TakeWhile(s => s != "M11").ToArray();
        var game = new Game();
        game.Sim.Load(OldSave((One, early, null), (Two, late, null)));
        game.Sim.Join(One, "p1");
        game.Sim.Join(Two, "p2");
        game.Step(2);
        Check.Equal("h12-hoving", game.Story.CurrentStep(One)!.Id);
        Check.Equal("M11", game.Story.CurrentStep(Two)!.Id);
        Check.That(late.All(s => game.Story.IsDone(Two, s)) && !game.Story.IsDone(One, "M09"), "progress mixed up");
        game.Events.Clear();
        PlayRest(game, Two);
        Check.Equal("h12-hoving", game.Story.CurrentStep(One)!.Id);
        PlayRest(game, One);
        var again = game.Events.OfType<StepCompleted>().Where(e => (e.Player == One ? early : late).Contains(e.Step)).Select(e => e.Step).ToArray();
        Check.That(again.Length == 0, "played again: " + string.Join(' ', again));
    }

    private static System.Text.Json.Nodes.JsonObject OldSave(params (PlayerId Id, string[] Done, string? Running)[] players)
    {
        var game = new Game(players: [.. players.Select(p => p.Id)]);
        var save = game.Sim.Save();
        var list = new System.Text.Json.Nodes.JsonArray();
        foreach (var (id, done, running) in players)
            list.Add(System.Text.Json.Nodes.JsonNode.Parse(JsonSerializer.Serialize(new
            {
                id = id.Value, done, checkpoints = new { },
                activity = running is null ? null : new { step = running, stage = 0, count = 0, held = 0, seen = Array.Empty<string>() },
            })));
        var story = Player(save)!.Parent!.Parent!.AsObject();
        story["players"] = list;
        return save;
    }

    private static void PlayRest(Game game, PlayerId id)
    {
        game.Wallet.Money[id] = 100;
        var played = 0;
        while (game.Story.CurrentStep(id) is { } step)
        {
            Check.That(++played <= game.Content.Steps.Length, $"stuck at {step.Id}");
            if (step.Kind == StepKind.Mission) game.Start(id, step.Id);
            game.Finish(id, step.Id);
        }
    }

    private static int PlayThrough(Game game)
    {
        game.Wallet.Money[One] = 100;
        var played = 0;
        while (game.Story.CurrentStep(One) is { } step)
        {
            Check.That(++played <= game.Content.Steps.Length, $"stuck at {step.Id}");
            Check.That(!step.Optional, "an optional step came up unasked");
            if (step.Kind == StepKind.Mission) game.Start(One, step.Id);
            game.Finish(One, step.Id);
        }
        return played;
    }

    [Test]
    public static void TheWholeStoryPlaysThroughToTheEnd()
    {
        var game = new Game(players: One);
        var played = PlayThrough(game);
        Check.Equal(game.Content.Steps.Count(s => !s.Optional), played);
        Check.That(game.Story.IsDone(One, "M26") && game.Story.IsDone(One, "E") && game.Story.IsDone(One, "F6"), "end not reached");
        Check.That(game.Wallet.Log.Any(e => e is { Amount: -150 }), "no fee paid at the counter");
        foreach (var scene in new[] { "M01.6", "R1.1", "M06.3:4-9", "M12.3:8-", "h16-oudwoude.2" })
            Check.That(game.Events.OfType<SceneCued>().Any(e => e.Scene == scene), $"{scene} not played");
        Check.That(game.Events.OfType<StoryMessage>().Any(), "no text messages");
    }

    [Test]
    public static void AMissingActDoesNotBlockTheRest()
    {
        var dir = Path.Combine(Root(), "data-src", "story");
        var acts = new[] { 6, 1, 3, 4, 5 }.Select(n => (
            File.ReadAllText(Path.Combine(dir, $"act{n}.json")),
            File.ReadAllText(Path.Combine(dir, $"dialogue.act{n}.json")))).ToArray();
        var game = new Game(StoryContent.Parse(acts), One);
        var errors = game.Content.Validate(Texts());
        Check.That(errors.Count == 0, string.Join("; ", errors.Take(10)));
        PlayThrough(game);
        Check.That(game.Story.IsDone(One, "F6"), "end not reached without act 2");
    }

    private static StoryRun PlayTo(Game game, string mission, Func<StageDef, bool> wanted)
    {
        game.SkipTo(One, mission);
        game.Start(One, mission);
        var run = game.Story.MissionOf(One)!;
        for (var guard = 0; !wanted(run.Current); guard++)
        {
            Check.That(guard < 40, $"{mission} has no such stage");
            game.Play(One, run);
        }
        return run;
    }

    [Test]
    public static void MuseumRunsTheChosenWayIn()
    {
        foreach (var (option, played, skipped) in new[] { (0, "sluip", "vermomd"), (1, "vermomd", "sluip") })
        {
            var game = new Game(players: One);
            var run = PlayTo(game, "M06", s => s.Kind == StageKind.Choice);
            game.Do(new ChooseOption(One, option));
            var seen = new List<string?>();
            while (game.Story.MissionOf(One) is not null)
            {
                seen.Add(run.Current.IfTag);
                game.Play(One, run);
            }
            Check.That(seen.Contains(played) && !seen.Contains(skipped), $"wrong way in for {played}");
        }
    }

    [Test]
    public static void MuseumCamerasComeBackAfterOneExtension()
    {
        var game = new Game(players: One);
        var run = PlayTo(game, "M06", s => s.Kind == StageKind.Choice);
        game.Do(new ChooseOption(One, 0));
        while (run.Stage <= run.Step.Window!.From) game.Play(One, run);
        game.Step(181 * 30);
        Check.That(game.Events.OfType<StoryNotice>().Any(), "no extension");
        Check.That(game.Story.MissionOf(One) is not null, "failed at once");
        game.Step(91 * 30);
        Check.Equal(run.Step.Window.Reason, game.Events.OfType<MissionFailed>().Single().Reason!.Value.Id);
        game.Start(One, "M06");
        Check.That(game.Story.MissionOf(One)!.HasTag("sluip"), "choice lost on resume");
    }

    [Test]
    public static void EscapeNeedsThePoliceGone()
    {
        var game = new Game(players: One);
        var run = PlayTo(game, "M06", s => s.NoFact is not null);
        Check.That(game.Events.OfType<StoryWanted>().Any(e => e.Stars == 2), "no police");
        game.Facts.Wanted.Add(One);
        game.Play(One, run);
        Check.That(!game.Story.IsDone(One, "M06"), "docked with the police behind");
        game.Facts.Wanted.Clear();
        game.Step();
        Check.That(game.Story.IsDone(One, "M06"), "did not finish");
    }

    [Test]
    public static void LostVehicleAndStageClockFailTheMission()
    {
        var game = new Game(players: One);
        PlayTo(game, "M14", s => s.Signal == "chase:M14");
        game.Signal(One, "vehicle:wrecked");
        game.Step();
        Check.That(game.Story.MissionOf(One) is null && game.Events.OfType<MissionFailed>().Any(), "wreck ignored");

        var other = new Game(players: One);
        var run = PlayTo(other, "M20", s => s.TimeLimit > 0);
        other.Step((int)(run.Current.TimeLimit * 30) + 2);
        Check.That(other.Story.MissionOf(One) is null, "stage clock ignored");
    }

    [Test]
    public static void ChoicesPickTheScenes()
    {
        var game = new Game(players: One);
        var run = PlayTo(game, "M23", s => s.Kind == StageKind.Choice);
        game.Do(new ChooseOption(One, 1));
        Check.Equal("M23.7", run.Playing.Single());

        var wrong = new Game(players: One);
        run = PlayTo(wrong, "M18", s => s.Kind == StageKind.Choice);
        foreach (var option in new[] { 0, 0, 1 }) wrong.Do(new ChooseOption(One, option));
        Check.That(run.HasTag("argwaan2"), "wrong answers not counted");
        Check.Equal("M18.7", run.Playing.Single());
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
        var first = game.Content.Steps[0].Stages[0];
        var seconds = Math.Max(first.Scenes.Sum(s => game.Content.Scene(s)!.Seconds), first.Patience);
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
    public static void LogicFixRetryGetsTheTimeOfTheStartOfTheStage()
    {
        var game = new Game(players: One);
        game.SkipTo(One, "M01");
        game.Start(One, "M01");
        game.Play(One, game.Story.MissionOf(One)!);
        game.Play(One, game.Story.MissionOf(One)!);
        var atStart = game.Story.MissionOf(One)!.TimeLeft;
        Check.That(atStart > StorySystem.ResumeSeconds + 30, "the test needs time to lose: " + atStart);
        game.Step(421 * 30);
        game.Start(One, "M01");
        var again = game.Story.MissionOf(One)!.TimeLeft;
        Check.That(again > atStart - 2, $"{again} instead of {atStart}");
    }

    [Test]
    public static void LogicFixArrestAndKnockOutFailTheMission()
    {
        foreach (var caught in new IEvent[] { new PlayerArrested(One, 2), new PlayerDowned(One, 0, false) })
        {
            var game = new Game(players: One);
            game.SkipTo(One, "M02");
            game.Start(One, "M02");
            game.Happen(new PlayerDowned(One, 0, true));
            Check.That(game.Story.MissionOf(One) is not null, "a fellow player downing you costs nothing");
            game.Happen(caught);
            Check.That(game.Story.MissionOf(One) is null, "still running after " + caught.GetType().Name);
            Check.That(game.Events.OfType<MissionFailed>().Any(f => f.Player == One), "no failure");
        }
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

    // #1597: the soup at Beppe's moved behind 'Even pinnen', and W1, N2 and J1 became one evening
    [Test]
    public static void TheFirstHourPlaysInItsNewOrder()
    {
        var ids = Data().Steps.OrderBy(s => s.Order).Take(20).Select(s => s.Id).ToArray();
        Check.Equal("M00 h1x-flat h1-vismarkt M01 h1x-bakkie h1x-bakkierit N1 h1x-kopieer J1 N2 W1 h2-scooters h2x-slalom h2-bon h2x-stempel h2x-route M02 N3 h1x-verken N4",
            string.Join(' ', ids));
    }

    [Test]
    public static void ASaveFromBeforeTheNewOrderLosesAndRepeatsNothing()
    {
        var game = new Game(players: One);
        // the old order: everything up to the soup, which was under way right after M01
        game.SkipTo(One, "h1x-bakkie");
        var save = game.Sim.Save();
        var player = Player(save) ?? throw new InvalidOperationException("the save has no player of the story");
        player["activity"] = System.Text.Json.Nodes.JsonNode.Parse("""{"step":"N3","stage":0,"count":0,"held":0,"seen":[]}""");
        var loaded = new Game();
        loaded.Sim.Load(save);
        loaded.Sim.Join(One, "p1");
        loaded.Step(2);
        Check.Equal("N1", loaded.Story.CurrentStep(One)!.Id);
        Check.That(loaded.Story.ActivityOf(One)?.Step.Id != "N3", "the soup still runs before its turn");
        Check.That(loaded.Story.IsDone(One, "M01"), "a step got lost");

        // a save that had the soup already does not get it again
        loaded.Story.MarkDone(One, "N3");
        foreach (var step in loaded.Content.Steps.OrderBy(s => s.Order).TakeWhile(s => s.Id != "M02")) loaded.Story.MarkDone(One, step.Id);
        loaded.Story.MarkDone(One, "M02");
        loaded.Step();
        Check.Equal("N4", loaded.Story.CurrentStep(One)!.Id);
    }

    // the first object in a save that lists the done steps of a player
    private static System.Text.Json.Nodes.JsonObject? Player(System.Text.Json.Nodes.JsonNode? node) => node switch
    {
        System.Text.Json.Nodes.JsonObject o when o.ContainsKey("done") => o,
        System.Text.Json.Nodes.JsonObject o => o.Select(p => Player(p.Value)).FirstOrDefault(p => p is not null),
        System.Text.Json.Nodes.JsonArray a => a.Select(Player).FirstOrDefault(p => p is not null),
        _ => null,
    };

    // #1597: Pittig pays a share of a mission on top, to that player only
    [Test]
    public static void PittigPaysItsOwnRewardOnTop()
    {
        var game = new Game(players: One);
        game.Story.BraveShare = player => player == One ? 0.2 : 0;
        game.SkipTo(One, "M02");
        game.Start(One, "M02");
        game.Finish(One, "M02");
        var brave = game.Wallet.Log.Where(l => l.Reason == "story.brave.reason").ToArray();
        Check.Equal(1, brave.Length);
        var mission = game.Wallet.Log.First(l => l.Reason == game.Content.Steps[game.Content.IndexOf("M02")].Title).Amount;
        Check.Equal((long)Math.Round(mission * 0.2, MidpointRounding.AwayFromZero), brave[0].Amount);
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

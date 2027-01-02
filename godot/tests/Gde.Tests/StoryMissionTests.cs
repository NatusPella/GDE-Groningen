using Gde.Core;
using Gde.Ui;
using Gde.Combat;
using Gde.Progress;
using Gde.Story;
using Gde.Vehicles;

namespace Gde.Tests;

/// <summary>The rules that make missions losable and judged: one test per loss reason, mechanic, condition, clock and medal.</summary>
public static class StoryMissionTests
{
    private static readonly PlayerId One = new(1), Two = new(2);

    private static StoryPlaythroughTests.Game Game() => new();

    private static Player Me(StoryPlaythroughTests.Game g) => g.Sim.Find(One)!;

    private static void Stand(StoryPlaythroughTests.Game g, double x, double y, int ticks = 1) => g.Do(new MoveCommand(One, new WorldPos(x, y), 0), ticks);

    private static bool Failed(StoryPlaythroughTests.Game g, string reason) => g.Failures.Any(f => f.EndsWith(reason, StringComparison.Ordinal));

    private static void Seconds(StoryPlaythroughTests.Game g, double seconds) => g.Step((int)(seconds / Simulation.TickSeconds) + 1);

    private static void Leave(StoryPlaythroughTests.Game g)
    {
        if (g.Vehicles.VehicleOf(One) is { } v) (v.Speed, v.DriftX, v.DriftY) = (0, 0, 0);
        g.Do(new ExitVehicle(One), 2);
    }

    private static Vehicle Ride(StoryPlaythroughTests.Game g, string model, double x, double y)
    {
        var v = g.Vehicles.Spawn(model, x, y);
        Stand(g, x, y);
        g.Do(new EnterVehicle(One, v.Id, 0), 2);
        return v;
    }

    // ---- conditions of a stage

    [Test]
    public static void GoingOnFootAndStandingStillAreAskedWhereTheGameAsksThem()
    {
        var g = Game();
        var run = g.Reach("M03", 1);
        var at = run.Current.At!;
        Check.Equal(StageMode.Foot, run.Current.Mode);
        Check.That(run.Current.Stop > 0, "M03 asks to stand still");
        var car = Ride(g, "mug", at.X, at.Y);
        Seconds(g, 3);
        Check.Equal(1, run.Stage, "arrived in a car");
        Leave(g);
        Stand(g, at.X, at.Y);
        Check.Equal(1, run.Stage, "no standing still was asked");
        Seconds(g, 1.2);
        Check.That(run.Stage > 1, "did not arrive on foot");
        g.Vehicles.Remove(car.Id);
    }

    [Test]
    public static void EveryConditionOfTheGameIsInTheData()
    {
        var content = Game().Story.Content;
        var stages = content.Steps.SelectMany(s => s.Stages).ToList();
        Check.That(stages.Count(s => s.Mode != StageMode.Any) >= 40, "modes lost: " + stages.Count(s => s.Mode != StageMode.Any));
        Check.That(stages.Count(s => s.Stop > 0) >= 4, "stops lost: " + stages.Count(s => s.Stop > 0));
        Check.Equal(9, stages.Count(s => s.Fireworks is not null), "fireworks");
        Check.Equal(3, stages.Count(s => s.Pursuer is not null), "pursuers");
    }

    // ---- reasons to lose

    [Test]
    public static void AFailureNothingReportsIsAnError()
    {
        var content = new StoryContent([new StepDef
        {
            Id = "x", Kind = StepKind.Mission, Title = "t", Fails = [new("race:lost", "r")],
            Stages = [new StageDef { Kind = StageKind.Goto, At = new(0, 0, 1), Fails = [new("light:x", "r")] }],
        }], []);
        var world = new StoryWorldData(new Dictionary<string, TaskDef>(), new Dictionary<string, PointDef[]>(), []);
        var errors = string.Join(";", world.Validate(content));
        Check.That(errors.Contains("race:lost") && errors.Contains("light:x"), errors);
    }

    [Test]
    public static void BreakingTooManyEggsFailsTheTrip()
    {
        var g = Game();
        g.Reach("M09", 2);
        var v = g.Vehicles.VehicleOf(One)!;
        for (var i = 0; i < 1200 && g.Failures.Count == 0; i++)
        {
            // stamping on the brakes over and over
            v.Speed = i % 2 == 0 ? 11 : 0;
            g.Step();
        }
        Check.That(Failed(g, "M09.fail3"), "eggs: " + string.Join(",", g.Failures));
    }

    [Test]
    public static void AStandingPlayerIsCaughtByThePursuer()
    {
        var g = Game();
        var run = g.Reach("M10", 2);
        Seconds(g, 20);
        Check.That(Failed(g, "stage2.fail0"), "caught: " + string.Join(",", g.Failures));
    }

    [Test]
    public static void ThePursuerStillCatchesInStoryMode()
    {
        var g = Game();
        g.Story.Story.Options = _ => Gde.Challenge.DifficultyOptions.Normal with { StoryMode = true };
        g.Reach("M10", 2);
        Seconds(g, 20);
        Check.That(Failed(g, "stage2.fail0"), "not caught: " + string.Join(",", g.Failures));
    }

    [Test]
    public static void ADrivingPlayerShakesThePursuerOff()
    {
        var g = Game();
        g.Reach("M10", 2);
        var v = g.Vehicles.VehicleOf(One)!;
        for (var i = 0; i < 30 * 60; i++)
        {
            v.Speed = 22;
            v.X += 22 * Simulation.TickSeconds;
            g.Step();
        }
        Check.Equal("", string.Join(",", g.Failures), "caught anyway");
    }

    [Test]
    public static void StandingInTheSearchlightIsSeenAndCrouchingIsSlower()
    {
        double Until(bool crouch)
        {
            var g = Game();
            var run = g.Reach("M11", 7);
            var light = run.Current.Light!;
            if (g.Vehicles.VehicleOf(One) is not null) Leave(g);
            var ticks = 0;
            var guide = new StoryGuide();
            for (; ticks < 30 * 60 && !Failed(g, "stage7.fail0"); ticks++)
            {
                g.Story.World.Describe(One, g.Sim.TickCount, guide);
                var a = guide.Movers.Where(m => m.Kind == MoverKind.Light).Select(m => m.Angle).DefaultIfEmpty(light.From).First();
                Stand(g, light.X + Math.Cos(a) * 100, light.Y + Math.Sin(a) * 100);
                if (crouch) g.Do(new SetCrouching(One, true), 0);
            }
            Check.That(Failed(g, "stage7.fail0"), "never seen");
            return ticks * Simulation.TickSeconds;
        }
        var (standing, crouched) = (Until(false), Until(true));
        Check.That(crouched > standing * 3, $"crouched {crouched:0.0}s, standing {standing:0.0}s");
    }

    [Test]
    public static void DrivingAwayFromTheColumnSplitsIt()
    {
        var g = Game();
        g.Reach("M23", 4);
        var v = g.Vehicles.VehicleOf(One)!;
        for (var i = 0; i < 30 * 120 && g.Failures.Count == 0; i++)
        {
            v.Speed = 30;
            v.X += 30 * Simulation.TickSeconds;
            g.Step();
        }
        Check.That(Failed(g, "stage4.fail0"), "split: " + string.Join(",", g.Failures));
    }

    [Test]
    public static void TheColumnArrivesTogether()
    {
        var g = Game();
        var run = g.Reach("M23", 4);
        var v = g.Vehicles.VehicleOf(One)!;
        var at = run.Current.At!;
        // jumping ahead leaves the column behind: arriving does not count yet
        (v.X, v.Y) = (at.X - 500, at.Y);
        g.Step(2);
        (v.X, v.Y, v.Speed) = (at.X, at.Y, 0);
        g.Step(5);
        Check.Equal(4, run.Stage, "arrived without the column");
    }

    [Test]
    public static void LogicFixAMissionVehicleWrittenOffBeforeAnybodyGotInFails()
    {
        var g = Game();
        var run = g.Reach("M01", 0);
        for (var i = 0; i < 30 * 120 && (run.Current.Kind == StageKind.Scene || !g.Vehicles.Vehicles.Any(v => v.Lent)); i++) g.Step();
        var vehicle = g.Vehicles.Vehicles.First(v => v.Lent);
        Check.That(vehicle.Driver is null, "nobody got in yet");
        vehicle.Wrecked = true;
        g.Step(5);
        Check.That(Failed(g, "M01.fail1"), string.Join(",", g.Failures));
    }

    [Test]
    public static void ThreeStudentsHomeFirstLosesTheRace()
    {
        var g = Game();
        var run = g.Reach("M05", 1);
        // more time than the clock gives, so only the race can end it
        for (var i = 0; i < 30 * 400 && g.Failures.Count == 0; i++)
        {
            typeof(StoryRun).GetProperty("TimeLeft")!.SetValue(run, 1000.0);
            g.Step();
        }
        Check.That(Failed(g, "M05.fail0"), string.Join(",", g.Failures));
    }

    // ---- mechanics

    [Test]
    public static void ShootingOrRammingTheTankerFlatStopsIt()
    {
        var g = Game();
        var run = g.Reach("M07", 2);
        g.Step(2);
        var task = g.World.Tasks["M07:2"];
        Leave(g);
        var tanker = g.Vehicles.Vehicles.Single(v => v.Spec.Id == "tankwagen");
        Stand(g, tanker.X - 30, tanker.Y);
        g.Step(30);
        Check.Equal(2, run.Stage);
        tanker.Health = 100 - task.Hits;
        g.Step(3);
        Check.Equal(3, run.Stage, "flat tyres did not stop it");
        Check.That(g.Vehicles.Find(tanker.Id) is not null, "the stopped tanker is the one to get into");
    }

    [Test]
    public static void TheTankerRunsOffAndEscapes()
    {
        var g = Game();
        g.Reach("M07", 2);
        g.Step(2);
        Leave(g);
        var tanker = g.Vehicles.Vehicles.Single(v => v.Spec.Id == "tankwagen");
        Stand(g, tanker.X - 30, tanker.Y);
        var from = (tanker.X, tanker.Y);
        Seconds(g, 40);
        Check.That(Math.Abs(tanker.X - from.X) + Math.Abs(tanker.Y - from.Y) > 100, "it did not flee");
        Check.That(Failed(g, "stage2.fail0"), "escaped: " + string.Join(",", g.Failures));
    }

    // M07: the tanker is 750 m from the start, further than the 380 m at which it is lost
    [Test]
    public static void TheParkedTankerWaitsForSomebodyOnTheWayToIt()
    {
        var g = Game();
        var run = g.Reach("M07", 2);
        g.Step(2);
        var tanker = g.Vehicles.Vehicles.Single(v => v.Spec.Id == "tankwagen");
        var car = g.Vehicles.VehicleOf(One)!;
        var (x, y) = (tanker.X, tanker.Y);
        for (var away = 750.0; away > 50 && g.Failures.Count == 0; away -= 9.5 / 30)
        {
            (car.X, car.Y, car.Speed) = (x - away, y, 0);
            g.Step();
        }
        Check.Equal("", string.Join(",", g.Failures));
        Check.Equal(2, run.Stage);
    }

    [Test]
    public static void ASteamTrainThatRunsThroughTheStationFails()
    {
        var g = Game();
        var run = g.Reach("M19", 2);
        var task = g.World.Tasks["M19:2"];
        Stand(g, task.Path[0].X, task.Path[0].Y);
        g.Do(new StoryAct(One), 2);
        for (var i = 0; i < 30 * 600 && g.Failures.Count == 0 && run.Stage == 2; i++) g.Do(new DriveCommand(One, Throttle: 1));
        Check.That(Failed(g, "stage2.fail0"), "overshoot: " + string.Join(",", g.Failures));
    }

    [Test]
    public static void ShellsCostHeldTime()
    {
        var g = Game();
        var run = g.Reach("M20", 2);
        var at = run.Current.At!;
        var (lost, held) = (false, 0.0);
        for (var i = 0; i < 30 * 120 && !lost && run.Stage == 2; i++)
        {
            Stand(g, at.X, at.Y);
            lost = run.Held < held - 1;
            held = run.Held;
        }
        Check.That(lost, "no shell ever cost time");
    }

    [Test]
    public static void GuardsAtTheEemshavenSendBackWhoIsSeen()
    {
        var g = Game();
        var run = g.Reach("M13", 3);
        var watch = new StoryGuide();
        g.Step();
        g.Story.World.Describe(One, g.Sim.TickCount, watch);
        var guard = watch.Movers.First(m => m.Kind == MoverKind.Watcher);
        var carried = false;
        for (var i = 0; i < 90 && !carried; i++)
        {
            watch.Movers.Clear();
            g.Story.World.Describe(One, g.Sim.TickCount, watch);
            var eye = watch.Movers.First(m => m.Kind == MoverKind.Watcher);
            Stand(g, eye.X + Math.Cos(eye.Angle) * 2, eye.Y + Math.Sin(eye.Angle) * 2);
            carried = g.Sim.LastEvents.Any(e => e is StoryCarried);
        }
        Check.That(carried, "never sent back by " + guard);
    }

    [Test]
    public static void FatbikesKnockAWalkerBack()
    {
        var g = Game();
        g.Reach("M08", 1);
        var lane = g.World.Tasks["M08:1"].Lane;
        var hit = false;
        for (var i = 0; i < 30 * 200 && !hit; i++)
        {
            var share = Math.Min(1, i / (30.0 * 60));
            var at = new WorldPos(lane[0].X + (lane[1].X - lane[0].X) * share, lane[0].Y + (lane[1].Y - lane[0].Y) * share);
            Stand(g, at.X, at.Y);
            hit = g.Sim.LastEvents.Any(e => e is StoryNotice n && n.Text.Id == "story.world.fatbike.hit");
        }
        Check.That(hit, "walked through every wave");
    }

    // ---- the clock and timing

    [Test]
    public static void ANightMissionPutsTheClockOnlyWhenEverybodyIsOnIt()
    {
        var alone = Game();
        alone.Reach("M13", 1);
        Check.Equal(23.5, Math.Round(alone.Clock.Hour, 1), "the night was not set");

        var two = Game();
        two.Sim.Join(Two, "gast");
        var hour = two.Clock.Hour;
        two.Reach("M13", 1);
        Check.That(Math.Abs(two.Clock.Hour - hour) < 2, $"somebody else's day was skipped: {two.Clock.Hour}");
    }

    [Test]
    public static void TimingRoundsScoreAndTheTagSaysHowWell()
    {
        string Play(int misses)
        {
            var g = Game();
            // the zones of the task itself, not the wider and slower ones of an easy setting
            g.Story.Story.Options = _ => new Gde.Challenge.DifficultyOptions { Qte = Gde.Challenge.QteMode.Normal };
            var run = g.Reach("M13", 2);
            var task = g.World.Tasks["M13:2"];
            Stand(g, task.Spots[0].X, task.Spots[0].Y);
            for (var round = 0; round < run.Current.Count && run.Stage == 2; round++)
            {
                Seconds(g, 1);
                var want = round >= misses;
                for (var i = 0; i < 600; i++)
                {
                    var meter = StoryWorld.Meter(task.Speeds[run.Count], g.Sim.TickCount);
                    if ((meter > task.ZoneFrom + 0.02 && meter < task.ZoneTo - 0.02) == want
                        && (want || meter < task.ZoneFrom - 0.1 || meter > task.ZoneTo + 0.1)) break;
                    g.Step();
                }
                g.Do(new StoryAct(One), 2);
            }
            Check.That(run.Stage > 2, "a miss held the stage up");
            return run.HasTag(task.TagGood!) ? "good" : run.HasTag(task.TagLow!) ? "low" : "none";
        }
        Check.Equal("good", Play(0));
        Check.Equal("low", Play(2));
    }

    // ---- what the player reads

    [Test]
    public static void InstructionsChoiceRepliesAndDoneTextsAreShown()
    {
        var content = Game().Story.Content;
        var stages = content.Steps.SelectMany(s => s.Stages).ToList();
        Check.That(stages.Count(s => s.Say is not null) >= 100, "say lines: " + stages.Count(s => s.Say is not null));
        Check.Equal(36, stages.Sum(s => s.Ticks.Length), "ticks");

        var model = new HudModel(One);
        model.On([
            new ChoiceMade(One, new TextKey("reply")),
            new StageStarted(One, "M02", 1, null, new TextKey("say"), new TextKey("goal")),
            new StepCompleted(One, "M02", 5, new TextKey("done")),
            new ChoiceMade(Two, new TextKey("not mine")),
        ], _ => 10);
        var seen = new List<string>();
        for (var i = 0; i < 400; i++)
        {
            if (model.Notices.Current is { } notice && seen.LastOrDefault() != notice.Text.Id) seen.Add(notice.Text.Id);
            model.Notices.Tick(0.5);
        }
        foreach (var expected in new[] { "reply", "say", "goal", "done", "ui.notice.step_done" })
            Check.That(seen.Contains(expected), $"{expected} not shown: {string.Join(",", seen)}");
        Check.That(!seen.Contains("not mine"), "another player's reply");
    }

    [Test]
    public static void AStageAndItsTicksAreAnnounced()
    {
        var g = Game();
        var run = g.Reach("M03", 2);
        var at = run.Current.At!;
        var lines = new List<string>();
        for (var i = 0; i < 30 * 8 && run.Stage == 2; i++)
        {
            Stand(g, at.X, at.Y);
            lines.AddRange(g.Sim.LastEvents.OfType<StoryNotice>().Select(n => n.Text.Id));
        }
        Check.Equal("story.M03.stage2.tick0,story.M03.stage2.tick1", string.Join(",", lines));
    }

    // ---- medals

    [Test]
    public static void AQuickCleanMissionGetsAMedalExtraAndOneBonus()
    {
        var g = Game();
        var results = new List<ResultRecorded>();
        var extras = new List<string>();
        var run = g.Reach("M08", 1);
        var paid = g.Economy.Wallet.Balance(One);
        var at = run.Current.At!;
        for (var i = 0; i < 5 && !g.Story.Story.IsDone(One, "M08"); i++)
        {
            Stand(g, at.X, at.Y);
            results.AddRange(g.Sim.LastEvents.OfType<ResultRecorded>());
            extras.AddRange(g.Sim.LastEvents.OfType<AchievementEarned>().Select(a => a.Id));
        }
        Check.Equal(("mission:7", 3, true), (results.Single().Record, results.Single().Medal, results.Single().LowerIsBetter));
        Check.That(extras.Contains("m7_extra"), "no extra goal: " + string.Join(",", extras));
        var step = g.Story.Content.Steps[g.Story.Content.IndexOf("M08")];
        Check.Equal(step.Reward + HazardRules.MedalBonus(step.Reward, 0, 3), g.Economy.Wallet.Balance(One) - paid);
        Check.That(g.Story.Story.Save().ToJsonString().Contains("\"medals\""), "the paid tier is not saved");
    }

    [Test]
    public static void SlowOrHurtGivesALesserMedal()
    {
        var medal = new MedalDef("mission:7", 110, 138, 0);
        int Tier(double time, double hurt, int stars)
        {
            HazardRules.MedalTime(time, hurt, stars, medal, out var tier);
            return tier;
        }
        Check.Equal(3, Tier(110, 25, 0));
        Check.Equal(2, Tier(111, 0, 0));
        Check.Equal(2, Tier(100, 26, 0));
        Check.Equal(2, Tier(100, 0, 1));
        Check.Equal(1, Tier(139, 0, 0));
        Check.Equal(1, Tier(100, 61, 0));
    }

    // ---- chasers, stacks and finales

    // a road east along y = 0 and a long way round north
    private static Gde.Police.RoadRouter Block()
    {
        var graph = new Gde.World.NavGraph();
        (double X, double Y)[] corners = [(0, 0), (0, 200), (200, 200), (200, 0)];
        for (var i = 0; i + 1 < corners.Length; i++)
        {
            var (a, b) = (new Gde.World.NavNode(corners[i].X, corners[i].Y), new Gde.World.NavNode(corners[i + 1].X, corners[i + 1].Y));
            graph.AddEdge(a, b, 200, 14, Gde.World.Access.Car);
            graph.AddEdge(b, a, 200, 14, Gde.World.Access.Car);
        }
        return new Gde.Police.RoadRouter(graph);
    }

    [Test]
    public static void AChaserTakesTheRoadAroundAShortCut()
    {
        var roads = Block();
        var chaser = new RoadChaser();
        chaser.Put(0, 0);
        var north = 0.0;
        for (var i = 0; i < 30 * 40; i++)
        {
            chaser.Step(roads, 200, 0, 20 * Simulation.TickSeconds, Simulation.TickSeconds);
            north = Math.Max(north, chaser.Y);
        }
        Check.That(north > 190, "it cut across: " + north);
        Check.That(Math.Abs(chaser.X - 200) < 1 && Math.Abs(chaser.Y) < 1, "it did not arrive");
    }

    [Test]
    public static void ContainersBlockTheSightOfAGuard()
    {
        var blocks = Game().World.Tasks["M13"].Blocks;
        var one = blocks[0];
        Check.That(HazardRules.Blocked(blocks, one.X, one.Y - 6, one.X, one.Y + 6), "seen through a container");
        Check.That(!HazardRules.Blocked(blocks, one.X - 40, one.Y, one.X - 30, one.Y), "nothing there");
    }

    [Test]
    public static void DifficultyScalesTheClockAndTheMeter()
    {
        var g = Game();
        g.Story.Story.DifficultyOf = _ => Difficulty.Ontspannen;
        var run = g.Reach("M08", 1);
        Check.That(run.TimeLeft > 200, "time " + run.TimeLeft);
        var (from, to) = TimingRules.Zone(0.4, 0.6, Difficulty.Standaard);
        Check.That(from < 0.4 && to > 0.6, "zone");
        Check.That(HazardRules.PursuerCruise(10, 20, 40, 60, Difficulty.Uitdagend) > HazardRules.PursuerCruise(10, 20, 40, 60, Difficulty.Ontspannen), "pace");
    }

    [Test]
    public static void TheHijackedTankerHasItsOwnInstructions()
    {
        var g = Game();
        var run = g.Reach("M07", 2);
        g.Step(2);
        Leave(g);
        var tanker = g.Vehicles.Vehicles.Single(v => v.Spec.Id == "tankwagen");
        Stand(g, tanker.X, tanker.Y);
        tanker.Speed = 0;
        g.Do(new EnterVehicle(One, tanker.Id, 0), 3);
        Check.That(run.HasTag("hijacked"), $"not hijacked: stage {run.Stage} driver {tanker.Driver} of {tanker.Id} {tanker.X:0},{tanker.Y:0} {g.Sim.Find(One)!.Position} {string.Join(",", g.Failures)}");
        Check.That(run.Stage > 2, "stage " + run.Stage);
    }

    [Test]
    public static void ALimoComesForTheColumnAndTheLongRoadIsCutShort()
    {
        var g = Game();
        var run = g.Reach("M23", 4);
        var goal = run.Current.At!;
        var v = g.Vehicles.VehicleOf(One)!;
        var guide = new StoryGuide();
        var limo = false;
        var jumped = 0.0;
        for (var i = 0; i < 30 * 90 && run.Stage == 4 && jumped == 0; i++)
        {
            var before = v.X;
            // drive east and west in turns: moving, without getting far
            v.Speed = 6;
            v.X += (i / 90 % 2 == 0 ? 6 : -6) * Simulation.TickSeconds;
            g.Step();
            g.Story.World.Describe(One, g.Sim.TickCount, guide);
            limo |= guide.Movers.Any(m => m.Kind == MoverKind.Limo);
            if (Math.Abs(v.X - before) > 100) jumped = Math.Sqrt(Math.Pow(v.X - goal.X, 2) + Math.Pow(v.Y - goal.Y, 2));
        }
        Check.That(limo, "no limo; " + string.Join(",", g.Failures));
        Check.That(Math.Abs(jumped - 1800) < 5, "skipped to " + jumped + "; " + string.Join(",", g.Failures));
    }

    [Test]
    public static void ThePigeonsStopTheLimoOfTheFinale()
    {
        var g = Game();
        g.Reach("M26", 5);
        g.Step(2);
        var limo = g.Vehicles.Vehicles.Single(v => v.Spec.Id == "trekkerlimo");
        limo.Health = 60;
        var guide = new StoryGuide();
        g.Step(3);
        g.Story.World.Describe(One, g.Sim.TickCount, guide);
        Check.That(guide.Movers.Any(m => m.Kind == MoverKind.Swarm), "no swarm");
        Check.Equal(5, g.Story.Story.MissionOf(One)!.Stage, "stopped before the pigeons");
        Seconds(g, 9);
        Check.That(g.Story.Story.MissionOf(One)!.Stage > 5, "still driving");
    }

    [Test]
    public static void DrinkingAlongMakesTipsyAndItWearsOff()
    {
        var g = Game();
        var run = g.Reach("M16", 1);
        var first = run.Current.Points[0];
        Stand(g, first.X, first.Y, 3);
        Check.That(g.Story.World.DrunkOf(One) >= 0.25, "sober: " + g.Story.World.DrunkOf(One));
        Check.Equal(0.0, g.Story.World.DrunkOf(Two), "somebody else drank");
        Seconds(g, 90);
        Check.That(g.Story.World.DrunkOf(One) == 0, "still drunk");
    }

}

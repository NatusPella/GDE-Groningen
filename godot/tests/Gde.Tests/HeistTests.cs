using Gde.Core;
using Gde.Story;

namespace Gde.Tests;

public static class HeistTests
{
    private static readonly PlayerId One = new(1), Two = new(2);

    private sealed class Rich : IWallet, IStoryFacts
    {
        public long Balance(PlayerId player) => 0;
        public void Earn(PlayerId player, long amount, TextKey reason, SimContext context) { }
        public bool TrySpend(PlayerId player, long amount, TextKey reason, SimContext context) => true;
        public bool Has(PlayerId player, string fact) => fact != "wanted";
    }

    private sealed class Night
    {
        public readonly Simulation Sim = new();
        public readonly StorySystem Story;
        public readonly HeistSystem Heist;
        public readonly List<IEvent> Events = [];

        public Night(params PlayerId[] players)
        {
            var content = StoryContent.Load(Path.Combine(DataRoot(), "data-src", "story"));
            var rich = new Rich();
            Sim.Add(Story = new StorySystem(content, rich, rich));
            Sim.Add(Heist = new HeistSystem(Story));
            foreach (var id in players) Sim.Join(id, "p" + id.Value);
            Step();
            foreach (var step in content.Steps)
            {
                if (step.Id == HeistPlan.Mission) break;
                foreach (var id in players) Story.MarkDone(id, step.Id);
            }
        }

        private static string DataRoot()
        {
            var dir = AppContext.BaseDirectory;
            while (!Directory.Exists(Path.Combine(dir, "data-src"))) dir = Path.GetDirectoryName(dir)!;
            return dir;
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

        public void Put(PlayerId id, double x, double y) => Sim.Find(id)!.Position = new WorldPos(x, y);
        public WorldPos At(PlayerId id) => Sim.Find(id)!.Position;

        /// <summary>One press (or turn of the dial) on an open panel of this player.</summary>
        public void Work(PlayerId id)
        {
            if (Heist.PanelOf(id) is not { Mine: true } panel || Sim.TickCount % 10 != 0) return;
            Sim.Enqueue(panel.Game == HeistGame.Dial && panel.Dial != HeistSystem.DialTarget(panel.Done) ? new ChooseOption(id, 1) : new StoryAct(id));
        }

        /// <summary>Starts the mission and plays on, the chosen way, until the stage begins.</summary>
        public StoryRun PlayTo(int stage, int option = 0)
        {
            var start = Story.CurrentStep(One)!.Start!;
            Put(One, start.X, start.Y);
            Do(new StartMission(One, HeistPlan.Mission));
            var run = Story.MissionOf(One)!;
            foreach (var invited in Events.OfType<MissionInvited>().ToArray()) Do(new JoinMission(invited.Player, invited.Mission, true));
            for (var i = 0; i < 4000 && run.Stage < stage; i++)
            {
                var s = run.Current;
                if (s.Kind == StageKind.Scene)
                    foreach (var id in run.Members) Sim.Enqueue(new SceneFinished(id, run.Playing[^1]));
                else if (s.Kind == StageKind.Choice) Sim.Enqueue(new ChooseOption(One, option));
                else if (s is { Kind: StageKind.Signal, At: null }) Sim.Publish(new StorySignal(One, s.Signal!));
                else if (s.At is { } area)
                {
                    foreach (var id in run.Members) Put(id, area.X, area.Y);
                    // a panel is solved by whoever holds the job
                    foreach (var id in run.Members) Work(id);
                }
                Step();
            }
            Step();
            Check.Equal(stage, run.Stage, "stage");
            return run;
        }
    }

    [Test]
    public static void TheDisguiseGoesOnAndComesOffAlsoAfterALoad()
    {
        var night = new Night(One);
        var run = night.PlayTo(HeistPlan.Pickpocket, option: 1);
        Check.That(run.HasTag("vermomd"), "the plan with the disguise");
        var dressed = night.Events.OfType<Gde.Wardrobe.StoryLookForced>().ToArray();
        Check.That(dressed.Length == 1 && dressed[0].Set == "schoonmaakpak", "overalls on, once");
        var saved = night.Heist.Save()!;
        var later = new Night(One);
        later.Heist.Load(saved);
        later.Step(2);
        Check.That(later.Events.OfType<Gde.Wardrobe.StoryLookForced>().Single().Set is null, "the run is gone, so they come off");
    }

    [Test]
    public static void SeenByAGuardSendsBackAndAfterThreeTimesTheyLookAway()
    {
        var night = new Night(One);
        night.PlayTo(HeistPlan.Pickpocket, option: 1);
        var watchers = new HeistWatcher[HeistPlan.MaxWatchers];
        for (var time = 0; time < HeistSystem.SpotsBeforeHelp; time++)
        {
            var carried = night.Events.OfType<StoryCarried>().Count();
            for (var i = 0; i < 90 && night.Events.OfType<StoryCarried>().Count() == carried; i++)
            {
                HeistPlan.Watchers(HeistPlan.Pickpocket, (night.Sim.TickCount + 1) / 30.0, -1, watchers);
                var g = watchers[0];
                night.Put(One, g.X + Math.Cos(g.Angle) * 1.2, g.Y + Math.Sin(g.Angle) * 1.2);
                night.Step();
            }
            Check.Equal(carried + 1, night.Events.OfType<StoryCarried>().Count(), "not sent back");
            Check.That(night.At(One).DistanceTo(new WorldPos(54.35, 764.56)) < 0.1, "wrong spot");
        }
        Check.That(night.Heist.LookingAway(One), "no help after three times");
    }

    [Test]
    public static void GuardsSweepPatrolAndGoToTheWindow()
    {
        var a = new HeistWatcher[HeistPlan.MaxWatchers];
        var b = new HeistWatcher[HeistPlan.MaxWatchers];
        Check.Equal(3, HeistPlan.Watchers(HeistPlan.Outside, 0, -1, a));
        Check.That(a[0].Camera && !a[2].Camera, "two cameras and a guard outside");
        for (var t = 0.0; t < 60; t += 1.0 / 30)
        {
            HeistPlan.Watchers(HeistPlan.Entrance, t, -1, a);
            HeistPlan.Watchers(HeistPlan.Entrance, t + 1.0 / 30, -1, b);
            Check.That(Math.Abs(a[0].X - b[0].X) + Math.Abs(a[0].Y - b[0].Y) < 0.1, $"the patrol jumps at {t:0.0}");
            HeistPlan.Watchers(HeistPlan.Entrance, t, 3, a);
            HeistPlan.Watchers(HeistPlan.Entrance, t + 1.0 / 30, 3, b);
            Check.That(Math.Abs(a[0].X - b[0].X) + Math.Abs(a[0].Y - b[0].Y) < 0.15, $"the walk to the window jumps at {t:0.0}");
        }
        HeistPlan.Watchers(HeistPlan.Entrance, 13, 3, a);
        Check.That(a[1].Y < 799, "the dozer is not at the window");
        Check.Equal(0L, Check.Allocated(() => HeistPlan.Watchers(HeistPlan.Zaal1, 12.3, -1, new Span<HeistWatcher>(b))));
    }

    [Test]
    public static void TheWindowTapWorksOnceInTheHall()
    {
        var night = new Night(One);
        night.PlayTo(HeistPlan.Entrance);
        night.Put(One, 79, 802);
        var guide = new StoryGuide();
        Check.That(night.Heist.Describe(One, night.At(One), guide) && guide.PressToAct, "no act button");
        night.Do(new StoryAct(One));
        Check.That(night.Heist.DistractedAt(One) >= 0, "no tap");
        Check.That(!night.Heist.Describe(One, night.At(One), guide), "offered twice");
    }

    [Test]
    public static void LasersSendBackAndGoOutAfterSixHits()
    {
        var night = new Night(One);
        night.PlayTo(HeistPlan.Lasers);
        var room = HeistPlan.Zaal3;
        var seen = 0;
        for (var i = 0; i < 4000 && seen < HeistSystem.LaserAllOff; i++)
        {
            // stand in the blinking row until it lights up
            var (x, y) = HeistPlan.At(room, 0, -4.0);
            night.Put(One, x, y);
            night.Step();
            if (night.At(One).DistanceTo(new WorldPos(x, y)) < 0.1) continue;
            seen++;
            Check.That(night.At(One).DistanceTo(new WorldPos(HeistPlan.LaserStart.X, HeistPlan.LaserStart.Y)) < 0.1, "wrong spot");
            if (night.Heist.RowDead(One, 0)) break;
        }
        Check.That(night.Heist.RowDead(One, 0), "the worst row stays on");
        for (var row = 0; row < HeistPlan.Rows.Length; row++)
        {
            var (x, y) = HeistPlan.At(room, 0, HeistPlan.Rows[row].C);
            if (!night.Heist.RowDead(One, row)) continue;
            night.Put(One, x, y);
            night.Step(120);
            Check.That(night.At(One).DistanceTo(new WorldPos(x, y)) < 0.1, "a dead row still bites");
        }
    }

    [Test]
    public static void TheCaseOpensOnlyWithTheRightNumbers()
    {
        var night = new Night(One);
        var run = night.PlayTo(HeistPlan.Crack);
        night.Put(One, run.Current.At!.X, run.Current.At.Y);
        night.Step(300);
        Check.Equal(HeistPlan.Crack, run.Stage, "open without the dial");
        night.Do(new StoryAct(One));
        Check.Equal(1, night.Heist.PanelOf(One)!.Value.Misses);
        foreach (var number in new[] { 19, 5, 3 })
        {
            while (night.Heist.PanelOf(One)!.Value.Dial != number) night.Do(new ChooseOption(One, 1));
            night.Step(15);
            night.Do(new StoryAct(One));
        }
        night.Step(3);
        Check.That(run.Stage > HeistPlan.Crack, "stays shut");
    }

    [Test]
    public static void WithTwoEveryJobHasOneHolder()
    {
        var night = new Night(One, Two);
        var run = night.PlayTo(HeistPlan.Fuse);
        Check.Equal(2, run.Members.Count, "the second one is not in");
        var spot = run.Current.At!;
        // two players: the second is the loper, the first holds the fuse box
        night.Put(One, spot.X + 50, spot.Y);
        night.Put(Two, spot.X, spot.Y);
        night.Step(150);
        Check.Equal(HeistPlan.Fuse, run.Stage, "the wrong one did the job");
        night.Put(One, spot.X, spot.Y);
        for (var i = 0; i < 300 && run.Stage == HeistPlan.Fuse; i++)
        {
            night.Work(One);
            night.Step();
        }
        Check.That(run.Stage > HeistPlan.Fuse, "the holder could not do the job");
        Check.That(night.Events.OfType<StoryNotice>().Any(n => n.Player == Two && n.Text.Id == "story.heist.role.kluis.other"), "nobody was told");
    }
}

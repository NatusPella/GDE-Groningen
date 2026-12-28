using System.Text.Json;
using Gde.Core;
using Gde.Economy;
using Gde.SideJobs;
using Gde.Story;

namespace Gde.Tests;

public static class SideJobTests
{
    private static readonly PlayerId One = new(1), Two = new(2);

    private static string Root()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null && !File.Exists(Path.Combine(dir.FullName, "Directory.Build.props"))) dir = dir.Parent;
        return dir?.FullName ?? throw new InvalidOperationException("godot root not found");
    }

    private static EconomyCatalog Catalog() => EconomyCatalog.Load(Path.Combine(Root(), "data-src", "economy"));
    private static SideJobData Data() => SideJobData.Load(Path.Combine(Root(), "data-src", "sidejobs"));

    private sealed class Streets : ISideJobWorld
    {
        public double Hour { get; set; } = 12;
        public bool Rigs;
        public double Heading, Speed;
        public bool HasRigs => Rigs;
        public bool TryRig(PlayerId player, out double heading, out double speed)
        {
            (heading, speed) = (Heading, Speed);
            return Rigs;
        }
    }

    [Test]
    public static void TheGoalBarShowsTheShiftInsteadOfTheStory()
    {
        var game = new Game();
        var screen = new Gde.Linked.SideJobs.SideJobController(game.Sim, game.Jobs, game.Economy.Jobs, Catalog(), One, k => k.Id);
        screen.Update(0.1);
        Check.That(screen.GoalText(default) is null && screen.GoalAt is null, "a goal without a shift");
        game.Start("fietsdepot");
        screen.Update(0.1);
        var goal = screen.GoalText(default);
        Check.That(goal is not null && goal.StartsWith(screen.NameOf("fietsdepot"), StringComparison.Ordinal), $"goal: {goal}");
        Check.Equal(screen.View.Marker, screen.GoalAt);
    }

    private sealed class Game
    {
        public readonly Simulation Sim = new(seed: 5);
        public readonly EconomyModule Economy;
        public readonly SideJobSystem Jobs;
        public readonly Streets World = new();
        public readonly List<IEvent> Events = [];
        public readonly SideJobView View = new();

        public Game(params PlayerId[] players)
        {
            var catalog = Catalog();
            Economy = EconomyModule.AddTo(Sim, catalog);
            Jobs = SideJobsModule.AddTo(Sim, Data(), World);
            foreach (var p in players.Length > 0 ? players : [One]) Sim.Join(p, "speler " + p.Value);
            Step(2);
        }

        public void Step(int ticks = 1)
        {
            for (var i = 0; i < ticks; i++)
            {
                Sim.Step();
                Events.AddRange(Sim.LastEvents);
            }
        }

        public void Move(PlayerId p, WorldPos to) => Sim.Enqueue(new MoveCommand(p, to, 0));
        public void Do(ICommand c, int ticks = 3) { Sim.Enqueue(c); Step(ticks); }
        public T? Last<T>() where T : class, IEvent => Events.OfType<T>().LastOrDefault();
        public int Count<T>() where T : IEvent => Events.OfType<T>().Count();

        public void Start(string job, PlayerId? player = null)
        {
            var p = player ?? One;
            Move(p, Jobs.Data.Jobs[job].Start);
            Do(new StartJobCommand(p, job));
        }

        /// <summary>A simple bot that plays the current round of the leader's job for one tick.</summary>
        public void Play(PlayerId p)
        {
            if (!Jobs.Describe(p, View)) return;
            var run = Jobs.RunOf(p)!;
            var c = Jobs.ContextOf(p)!;
            var at = Sim.Find(p)!.Position;
            void Go(WorldPos to) { if (to.DistanceTo(at) > 0.3) Move(p, to); }
            if (View.Goal == SideJobs.Texts.Wait) return;
            switch (run)
            {
                case FieldRun f when !f.Hauling && View.Job != "fruitplukken":
                {
                    var (from, to) = f.Row(View.Done);
                    var onRow = Math.Abs(at.Y - from.Y) < 0.1 && at.X >= Math.Min(from.X, to.X) - 0.1 && at.X <= Math.Max(from.X, to.X) + 0.1;
                    Move(p, onRow ? new WorldPos(at.X + Math.Sign(to.X - from.X) * 5 * Simulation.TickSeconds, at.Y) : from);
                    break;
                }
                case FieldRun f when !f.Hauling:
                    if (View.Marker is { } tree) { Go(tree); if (tree.DistanceTo(at) < 1) Sim.Enqueue(new SideJobAct(p)); }
                    break;
                case DeskRun d:
                    Go(d.Target);
                    if (d.Asking && View.Options.Count > 0) Sim.Enqueue(new SideJobAct(p, d.RightChoice));
                    break;
                case RhythmRun r:
                    Go(Jobs.Data.Jobs[View.Job].Start);
                    var middle = (r.From + r.To) / 2;
                    if (Math.Abs(r.Meter - middle) < 0.02) Sim.Enqueue(new SideJobAct(p));
                    break;
                case WeighRun w:
                    Go(Jobs.Data.Jobs[View.Job].Start);
                    if (w.Grams != w.Target) Sim.Enqueue(new SideJobAdjust(p, w.Target > w.Grams ? 1 : -1));
                    else Sim.Enqueue(new SideJobAct(p));
                    break;
                case FryerRun y:
                    Go(Jobs.Data.Jobs[View.Job].Start);
                    for (var i = 0; i < 5; i++)
                    {
                        if (y.Tray[i] >= y.Order[i]) continue;
                        var (frying, ready) = i == 4 ? (false, false) : y.Frying(i);
                        if (frying && !ready) continue;
                        Sim.Enqueue(new SideJobAct(p, i + 1));
                        break;
                    }
                    break;
                case RuleRun { Rules: BridgeRules b }:
                    Go(Jobs.Data.Jobs[View.Job].Start);
                    if (!b.Open && b.Boats > 0 && b.Cars < 2 || b.Open && b.Cars > 8) Sim.Enqueue(new SideJobAct(p));
                    break;
                case RuleRun { Rules: FairRules f }:
                    Go(Jobs.Data.Jobs[View.Job].Start);
                    if (f.Clock >= f.From + 0.2 && f.Clock < f.From + 0.3) Sim.Enqueue(new SideJobAct(p));
                    break;
                case RuleRun { Rules: BeachRules } r:
                    if (r.Target is { } swimmer) { Go(swimmer); if (swimmer.DistanceTo(at) < 1) Sim.Enqueue(new SideJobAct(p)); }
                    break;
                case WatchRun w:
                    var (low, high) = WatchRun.Band(100 - View.TimeLeft!.Value);
                    if (w.Volume != (low + high) / 2) Sim.Enqueue(new SideJobAdjust(p, (low + high) / 2 - w.Volume));
                    break;
                case MovingRun m:
                    if (m.Stage == MovingRun.Phase.Drive)
                    {
                        var left = m.New.DistanceTo(at);
                        var step = Math.Min(0.3, left);
                        if (left > 0.5) Move(p, new WorldPos(at.X + (m.New.X - at.X) / left * step, at.Y + (m.New.Y - at.Y) / left * step));
                    }
                    else if (View.Marker is { } door) { Go(door); if (door.DistanceTo(at) < 0.5) Sim.Enqueue(new SideJobAct(p)); }
                    break;
                case DepotRun:
                    if (View.Marker is { } bike) { Go(bike); if (bike.DistanceTo(at) < 0.5) Sim.Enqueue(new SideJobAct(p)); }
                    break;
                case PaperRun:
                    if (View.Marker is { } box) { Go(box); if (box.DistanceTo(at) < 0.5) Sim.Enqueue(new SideJobAct(p)); }
                    break;
                case TimetableRun:
                    if (View.Marker is { } halt) Go(halt);
                    if (View.Goal == SideJobs.Texts.BusOpen || View.Goal == SideJobs.Texts.BusClose) Sim.Enqueue(new SideJobAct(p));
                    break;
                default:
                    if (View.Marker is { } target) Go(target);
                    break;
            }
            _ = c;
        }

        public bool PlayUntilPaid(int ticks = 30 * 400)
        {
            var paid = Count<JobPaid>();
            var failed = Count<JobFailed>();
            for (var i = 0; i < ticks; i++)
            {
                Play(One);
                Step();
                if (Count<JobPaid>() > paid) return true;
                if (Count<JobFailed>() > failed) return false;
            }
            return false;
        }
    }

    [Test]
    public static void NobodyBoardsTheLineBusWhileTheDoorsAreShut()
    {
        var game = new Game();
        game.Start("lijn");
        game.Play(One);
        game.Step(30 * 12);
        Check.That(game.Jobs.Describe(One, game.View), "on shift");
        Check.Equal(SideJobs.Texts.BusOpen, game.View.Goal);
        Check.Equal(0, game.View.Done);
        Check.That(!game.Jobs.BusDoorsOpen(One), "open before the button");
        game.Do(new SideJobAct(One));
        Check.That(game.Jobs.BusDoorsOpen(One), "still shut");
        Check.Equal(SideJobs.Texts.BusBoarding, game.View.Goal is var _ && game.Jobs.Describe(One, game.View) ? game.View.Goal : default);
        game.Step(30 * 3);
        game.Jobs.Describe(One, game.View);
        Check.Equal(SideJobs.Texts.BusClose, game.View.Goal);
        game.Do(new SideJobAct(One));
        game.Step(30 * 40);
        game.Jobs.Describe(One, game.View);
        Check.Equal(1, game.View.Done, "the halt counts once the doors are shut");
    }

    [Test]
    public static void EveryEconomyJobHasRulesAndTexts()
    {
        var data = Data();
        var catalog = Catalog();
        Check.Equal("", string.Join(",", catalog.Jobs.Keys.Except(data.Jobs.Keys)), "without rules");
        Check.Equal("", string.Join(",", data.Jobs.Keys.Except(catalog.Jobs.Keys)), "unknown to the economy");
        var texts = JsonSerializer.Deserialize<Dictionary<string, string>>(File.ReadAllText(Path.Combine(Root(), "text", "sidejobs.nl.json")))!;
        Check.Equal("", string.Join(",", data.TextKeys().Where(k => !texts.ContainsKey(k)).Distinct().Take(10)), "missing texts");
    }

    [Test]
    public static void EveryJobCanBeWorkedAndPays()
    {
        var failures = new List<string>();
        foreach (var job in Data().Jobs.Values)
        {
            var game = new Game();
            if (job.Night) game.World.Hour = 23;
            game.Start(job.Id);
            if (!game.PlayUntilPaid()) failures.Add($"{job.Id}: {(game.Last<SideJobNotice>() is { } n ? n.Text.Id : "no payment")}");
            else
            {
                if (game.Last<StorySignal>() is null) game.Step(3);
                if (game.Last<StorySignal>()?.Signal != "sidejob:" + job.Id) failures.Add(job.Id + ": no story signal");
                if (job.Id != "boerderij" && game.Last<JobPaid>()!.Amount <= 0) failures.Add(job.Id + ": paid nothing");
            }
        }
        Check.Equal("", string.Join("; ", failures), "jobs");
    }

    [Test]
    public static void TheNextRoundStartsAndTheShiftEndsAfterItsTime()
    {
        var game = new Game();
        game.Start("loket");
        for (var i = 0; i < 30 * 400 && game.Count<JobEnded>() == 0; i++) { game.Play(One); game.Step(); }
        Check.That(game.Count<JobPaid>() > 3, "several rounds");
        Check.Equal(1, game.Count<SideJobShiftDone>(), "shift done once");
        Check.Equal(1, game.Count<JobEnded>(), "ended");
        Check.That(!game.Jobs.Describe(One, game.View), "no shift left");
    }

    [Test]
    public static void ASecondPlayerJoinsHelpsAndIsPaidToo()
    {
        var game = new Game(One, Two);
        game.Start("studiestaat");
        var invite = game.Last<JobInvited>()!;
        game.Do(new AnswerJobCommand(Two, invite.Shift, true));
        var desk = (DeskRun)game.Jobs.RunOf(Two)!;
        game.Move(One, desk.Target);
        game.Move(Two, desk.Target);
        game.Step(3);
        Check.That(game.Jobs.Describe(Two, game.View) && game.View.CanHelp && !game.View.Leader, "helper can help");
        game.Do(new SideJobHelp(One));
        Check.Equal(0, desk.Helped, "the leader does not help himself");
        game.Do(new SideJobHelp(Two));
        Check.Equal(1, desk.Helped, "helped");
        Check.That(game.PlayUntilPaid(), "paid");
        game.Step(3);
        Check.Equal(2, game.Events.OfType<JobPaid>().Select(p => p.Player).Distinct().Count(), "both paid");
    }

    [Test]
    public static void TwoAtADeskVoteAndTheStarterBreaksATie()
    {
        var game = new Game(One, Two);
        game.Start("studiestaat");
        game.Do(new AnswerJobCommand(Two, game.Last<JobInvited>()!.Shift, true));
        var desk = (DeskRun)game.Jobs.RunOf(One)!;
        game.Move(One, desk.Target);
        game.Move(Two, desk.Target);
        for (var i = 0; i < 30 * 20 && !desk.Asking; i++) game.Step();
        Check.That(desk.Asking, "asked");
        Check.That(game.Jobs.Describe(One, game.View), "described");
        var before = game.View.Done;
        game.Do(new SideJobAct(Two, desk.RightChoice));
        Check.That(game.Jobs.Describe(One, game.View) && game.View.Done == before, "one vote waits for the other");
        game.Do(new SideJobAct(One, desk.RightChoice));
        Check.That(game.Jobs.Describe(One, game.View) && game.View.Done == before + 1, "both voted");
    }

    [Test]
    public static void TheNextMemberTakesOverWhenTheStarterLeaves()
    {
        var game = new Game(One, Two);
        game.Start("taxi");
        game.Do(new AnswerJobCommand(Two, game.Last<JobInvited>()!.Shift, true));
        game.Sim.Leave(One);
        game.Step(3);
        Check.Equal(Two, game.Jobs.ContextOf(Two)!.Leader, "leader");
        var paid = false;
        for (var i = 0; i < 30 * 200 && !paid; i++) { game.Play(Two); game.Step(); paid = game.Count<JobPaid>() > 0; }
        Check.That(paid, "the shift goes on");
    }

    [Test]
    public static void WantedArrestAndClosedJobsEndOrRefuse()
    {
        var game = new Game();
        game.Start("bezorger");
        game.Sim.Publish(new WantedChanged(One, 2));
        game.Step(4);
        Check.Equal(1, game.Count<JobFailed>(), "wanted ends the shift");
        Check.That(game.Jobs.RunOf(One) is null, "gone");

        var day = new Game();
        day.Start("taxinacht");
        day.Step(3);
        Check.Equal(SideJobs.Texts.NightOnly, day.Last<SideJobRefused>()!.Why, "night only");
        Check.That(day.Jobs.RunOf(One) is null && day.Count<JobEnded>() == 1, "shift closed");
    }

    [Test]
    public static void OnceOnlyRoundsAndMilestonesAreSaved()
    {
        var game = new Game();
        game.Start("tjalke");
        Check.That(game.PlayUntilPaid(), "paid");
        game.Step(5);
        Check.Equal(1, game.Count<JobEnded>(), "once");
        var saved = game.Sim.Save();

        var later = new Game();
        later.Sim.Load(saved);
        Check.Equal(1, later.Jobs.Rounds(One, "tjalke"), "rounds restored");
        Check.Equal(SideJobs.Texts.OnlyOnce, later.Jobs.Closed(One, "tjalke")!.Value, "closed");

        var taxi = new Game();
        taxi.Start("taxi");
        for (var i = 0; i < 10; i++) Check.That(taxi.PlayUntilPaid(), "ride " + i + " " + taxi.Last<SideJobNotice>()?.Text.Id);
        taxi.Step(3);
        Check.That(taxi.Events.OfType<SharedReward>().Any(r => r.Amount == 30), "milestone of ten rides");
    }

    [Test]
    public static void ATrailerIsBackedUpToAndFoldsWhenPushedWrong()
    {
        var game = new Game();
        game.World.Rigs = true;
        game.Start("vracht");
        var run = (FreightRun)game.Jobs.RunOf(One)!;
        game.Step(2);
        var hitch = new WorldPos(run.Trailer.X + FreightRun.KingpinBack, run.Trailer.Y);
        game.Move(One, new WorldPos(run.Trailer.X + 6, run.Trailer.Y));
        game.Step(3);
        Check.Equal(FreightRun.Phase.Couple, run.Stage, "driving over it is not coupling");
        game.Move(One, hitch);
        game.Step(3);
        Check.Equal(FreightRun.Phase.Load, run.Stage, "backed under the trailer");
        game.Step(60 * 30);
        Check.Equal(FreightRun.Phase.Haul, run.Stage, "loaded");
        (game.World.Heading, game.World.Speed) = (0.3, -5);
        game.Step(60 * 8);
        Check.That(run.Jackknifed || game.Events.OfType<SideJobNotice>().Any(n => n.Text == SideJobs.Texts.Jackknife), "reversing with a bend folds it");
    }

    [Test]
    public static void TheWaitingTickDoesNotAllocate()
    {
        var game = new Game();
        game.Start("taxi");
        game.Step(30);
        game.Events.Clear();
        Check.Equal(0L, Check.Allocated(() => { for (var i = 0; i < 60; i++) game.Sim.Step(); }), "bytes");
    }
}

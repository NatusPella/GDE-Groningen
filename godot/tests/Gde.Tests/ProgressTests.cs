using System.Text.Json;
using System.Text.Json.Nodes;
using Gde.Activities;
using Gde.Core;
using Gde.Economy;
using Gde.Police;
using Gde.Progress;
using Gde.Saving;
using Gde.Story;

namespace Gde.Tests;

public static class ProgressTests
{
    private static readonly PlayerId One = new(1), Two = new(2);

    private static string Root()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null && !File.Exists(Path.Combine(dir.FullName, "Directory.Build.props"))) dir = dir.Parent;
        return dir?.FullName ?? throw new InvalidOperationException("godot root not found");
    }

    private static ProgressCatalog Catalog() => ProgressCatalog.Load(Path.Combine(Root(), "data-src", "progress"));

    private sealed class Surroundings : IProgressSurroundings
    {
        public string? Level;
        public string? AreaLevel(string area) => Level;
        public ProgressVehicle? Ride;
        public string? Neighbourhood;
        public ProgressVehicle? Vehicle(PlayerId player) => player == One ? Ride : null;
        public string? District(WorldPos position) => Neighbourhood;
    }

    private sealed class World
    {
        public readonly Simulation Sim = new(seed: 5);
        public readonly ProgressSystem Progress;
        public readonly Surroundings Around = new();
        public readonly List<IEvent> Events = [];
        public ImportedAchievements? Old;

        public World(params PlayerId[] players)
        {
            Progress = new ProgressSystem(Catalog(), null, Around, _ => Old);
            Sim.Add(Progress);
            foreach (var p in players) Sim.Join(p, "speler " + p.Value);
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

        public void Happen(params IEvent[] happened)
        {
            foreach (var e in happened) Sim.Publish(e);
            Step(3);
        }

        public void Walk(PlayerId p, double metres, int ticks)
        {
            for (var i = 0; i < ticks; i++)
            {
                var player = Sim.Find(p)!;
                player.Position = new WorldPos(player.Position.X + metres / ticks, 0);
                Step();
            }
        }
    }

    [Test]
    public static void DataMatchesTheJavaScriptGameAndHasTexts()
    {
        var catalog = Catalog();
        var text = JsonSerializer.Deserialize<Dictionary<string, string>>(File.ReadAllText(Path.Combine(Root(), "text", "progress.nl.json")))!;
        Check.Equal(269, catalog.Achievements.Count, "achievements");
        foreach (var a in catalog.Achievements)
            Check.That(text.ContainsKey(a.Title.Id) && text.ContainsKey(a.Description.Id), "no text for " + a.Id);
        Check.Equal("3,6,7", string.Join(",", catalog.LiveMedalMissions), "live medal missions");
        var feeds = catalog.Feeds;
        foreach (var sources in new[] { feeds.Fed, feeds.Waiting })
        {
            foreach (var id in sources.Ids) Check.That(catalog.Find(id) is not null, "unknown id " + id);
            foreach (var stat in sources.Stats) Check.That(catalog.ForStat(stat).Length > 0, "unused stat " + stat);
            foreach (var set in sources.Sets) Check.That(catalog.ForSet(set).Length > 0, "unused set " + set);
        }
        var activities = Path.Combine(Root(), "data-src", "activities");
        var known = JsonNode.Parse(File.ReadAllText(Path.Combine(activities, "activities.json")))!.AsArray().Select(a => a!["Id"]!.GetValue<string>()).ToList();
        foreach (var (id, feed) in feeds.Activities)
        {
            Check.That(known.Contains(id), "unknown activity " + id);
            var given = (feed.Done ?? []).Concat(feed.Gold ?? []).Concat(feed.First ?? []).Concat(feed.Win ?? [])
                .Concat(new[] { feed.Ace, feed.Clean, feed.Big?.Id, feed.Fast?.Id }.OfType<string>());
            foreach (var achievement in given) Check.That(feeds.Fed.Ids.Contains(achievement), "not listed as fed " + achievement);
        }
        foreach (var (id, table) in JsonNode.Parse(File.ReadAllText(Path.Combine(activities, "fish.json")))!["tables"]!.AsObject())
            Check.Equal(string.Join(",", table!.AsObject().Select(f => f.Key).Order(StringComparer.Ordinal)),
                string.Join(",", feeds.Fish.Waters["vis_" + id].Order(StringComparer.Ordinal)), "fish of " + id);
        var open = catalog.Achievements.Where(a => !a.Retired && !feeds.Fed.Covers(a) && !feeds.Waiting.Covers(a)).Select(a => a.Id).ToList();
        if (Environment.GetEnvironmentVariable("GDE_PROGRESS_LIST") is not null)
            Console.WriteLine($"fed {catalog.Achievements.Count(a => !a.Retired && feeds.Fed.Covers(a))}, waiting {catalog.Achievements.Count(feeds.Waiting.Covers)}, open {open.Count}: {string.Join(" ", open)}");
        Check.That(!open.Contains("rijden_25"), "coverage");
        Check.Equal(0, feeds.Waiting.Ids.Length + feeds.Waiting.Stats.Length + feeds.Waiting.Sets.Length + feeds.Waiting.Counts.Length, "nothing waits for a system any more");
    }

    [Test]
    public static void GoingDownFlawlessRoundsAndAreasUnlock()
    {
        var w = new World(One, Two);
        w.Happen(new PlayerDowned(One, 0, false));
        Check.That(w.Progress.IsUnlocked(One, "wasted") && !w.Progress.IsUnlocked(Two, "wasted"), "downed");
        var shift = 1;
        foreach (var (job, id) in Catalog().Feeds.FlawlessJobs)
        {
            w.Happen(new JobStarted(shift, One, job), new JobRoundCompleted(shift, 10, 0, true, 0, [One]));
            Check.That(w.Progress.IsUnlocked(One, id) && !w.Progress.IsUnlocked(Two, id), "flawless " + job);
            shift++;
        }
        foreach (var level in new[] { "buurt", "wijk", "woonplaats", "gemeente", "provincie" })
        {
            w.Around.Level = level;
            w.Happen(new AreaConquered(One, "gebied-" + level));
            Check.Equal(1.0, w.Progress.Stat(One, "gebied_" + level), level);
        }
    }

    [Test]
    public static void TravelCountsPerPlayerAndNotTeleports()
    {
        var w = new World(One, Two);
        w.Walk(One, 100, 100);
        Check.That(Math.Abs(w.Progress.Stat(One, "walked") - 100) < 0.01, "walked");
        Check.Equal(0.0, w.Progress.Stat(Two, "walked"));
        w.Sim.Find(One)!.Position = new WorldPos(90_000, 0);
        w.Step();
        Check.That(Math.Abs(w.Progress.Stat(One, "walked") - 100) < 0.01, "teleport counted");
        Check.That(w.Progress.Stat(Two, "multiplayerTime") > 3, "together");
    }

    [Test]
    public static void VehiclesGiveKindsSpeedAndTheBus()
    {
        var w = new World(One);
        w.Around.Ride = new ProgressVehicle("bus", 29, true, false);
        w.Walk(One, 20, 20);
        Check.That(w.Progress.IsUnlocked(One, "bus") && w.Progress.IsUnlocked(One, "snel_100") && !w.Progress.IsUnlocked(One, "snel_140"), "bus and speed");
        Check.Equal(1, w.Progress.Discovered(One, "vehicleTypes").Count);
        Check.That(w.Progress.Stat(One, "driven") > 15, "driven");
    }

    [Test]
    public static void EscapingFiveStarsIsNotAnArrest()
    {
        var w = new World(One, Two);
        w.Happen(new WantedChanged(One, 5, 0), new WantedChanged(Two, 5, 0));
        w.Happen(new WantedChanged(One, 0, 5), new WantedChanged(Two, 0, 5), new PlayerArrested(Two, 5, 0, default));
        Check.That(w.Progress.IsUnlocked(One, "ontsnapt_5") && w.Progress.IsUnlocked(One, "ster_5"), "escaped");
        Check.That(!w.Progress.IsUnlocked(Two, "ontsnapt_5") && w.Progress.IsUnlocked(Two, "opgepakt"), "arrested");
    }

    [Test]
    public static void JobsStoryAndShopsFeedTheirOwnPlayer()
    {
        var w = new World(One, Two);
        w.Happen(new JobStarted(7, One, "taxi"));
        for (var i = 0; i < 6; i++) w.Happen(new JobPaid(One, 7, 1000));
        w.Happen(new ItemBought(Two, "eierbal", 3), new StepCompleted(Two, "M05", 550), new ItemDiscovered(Two, "eierballen", "egg-1", 1, 30, 0));
        Check.That(w.Progress.IsUnlocked(One, "sj_eerste") && w.Progress.IsUnlocked(One, "sj_taxi") && w.Progress.IsUnlocked(One, "sj_geld"), "job");
        Check.That(!w.Progress.IsUnlocked(Two, "sj_eerste") && w.Progress.IsUnlocked(Two, "koop_1") && !w.Progress.IsUnlocked(One, "koop_1"), "shop");
        Check.That(w.Progress.IsUnlocked(Two, "m3_klaar") && w.Progress.IsUnlocked(Two, "eierbal_1"), "story");
        Check.Equal(1, w.Events.OfType<AchievementUnlocked>().Count(e => e is { Id: "sj_taxi" }), "once");
    }

    [Test]
    public static void ActivitiesFeedRunsMedalsAndTheFishBook()
    {
        var w = new World(One, Two);
        w.Happen(new ActivityFinished(One, "kartbaan", 200, 0, 0, 0, false));
        Check.That(!w.Progress.IsUnlocked(One, "kart_klaar"), "failed run");
        w.Happen(new ActivityFinished(One, "kartbaan", 120, 0, 1, 80, true), new ActivityStarted(One, "klimtoren"),
            new ActivityCue(One, "klimtoren", "fall", 4), new ActivityCue(One, "discgolf", "hole", 1));
        w.Happen(new ActivityFinished(One, "klimtoren", 40, 2, 0, 15, true));
        Check.That(w.Progress.IsUnlocked(One, "kart_goud") && w.Progress.IsUnlocked(One, "discgolf_ace"), "win and ace");
        Check.That(w.Progress.IsUnlocked(One, "klim_klaar") && !w.Progress.IsUnlocked(One, "klim_foutloos"), "fell");
        Check.Equal(1.0, w.Progress.Stat(One, "kartRaces"));

        var water = Catalog().Feeds.Fish.Waters["vis_sloot"];
        w.Happen(water.Select(f => (IEvent)new ActivityCue(Two, "hengelen", "catch:" + f, 1)).ToArray());
        w.Happen(new AnimalPetted(Two, new EntityId(9), 5));
        Check.That(w.Progress.IsUnlocked(Two, "vis_sloot") && !w.Progress.IsUnlocked(Two, "vis_alles") && !w.Progress.IsUnlocked(One, "vis_sloot"), "fish");
        Check.Equal(1.0, w.Progress.Stat(Two, "aaien"));
    }

    [Test]
    public static void MedalsRecordsGoalsAndMilestones()
    {
        var w = new World(One);
        foreach (var n in new[] { 3, 6, 7 }) w.Happen(new ResultRecorded(One, "mission:" + n, 100, 3, true));
        w.Happen(new ResultRecorded(One, "mission:3", 120, 1, true));
        Check.Equal(new ProgressRecord(100, 3, 2), w.Progress.Result(One, "mission:3")!);
        foreach (var id in new[] { "alle_missies", "alle_zilver", "alle_goud" }) Check.That(w.Progress.IsUnlocked(One, id), id);
        Check.That(!w.Progress.IsUnlocked(One, "alle_uitdagend"), "uitdagend");
        foreach (var n in new[] { 3, 6, 7 }) w.Happen(new ResultRecorded(One, "mission:" + n, 90, 1, true, "uitdagend"));
        Check.That(w.Progress.IsUnlocked(One, "alle_uitdagend"), "uitdagend");

        var animals = Enumerable.Range(0, 20).Select(i => (IEvent)new UniqueFound(One, "dierenboek", "d" + i)).ToArray();
        w.Happen(animals);
        w.Happen(animals);
        Check.That(w.Progress.IsUnlocked(One, "dierenboek"), "set goal");
        w.Happen(Catalog().Achievements.Where(a => a.Category == "duif").Select(a => (IEvent)new AchievementEarned(One, a.Id)).ToArray());
        Check.Equal(2, w.Events.OfType<MilestoneReached>().Count(m => m.Category == "duif"), "half and full");
        var before = w.Progress.Unseen(One);
        w.Sim.Enqueue(new MarkAchievementsSeenCommand(One));
        w.Step();
        Check.That(before > 0 && w.Progress.Unseen(One) == 0, "seen");
    }

    [Test]
    public static void SurvivesSaveLoadAndLeaving()
    {
        var w = new World(One, Two);
        w.Happen(new UniqueFound(One, "trains", "sprinter"), new ResultRecorded(One, "padel", 11, 2, false), new StatRecorded(Two, "kisses", 5));
        w.Sim.Leave(Two);
        w.Step(2);
        var text = w.Sim.Save().ToJsonString();

        var loaded = new World();
        loaded.Sim.Load(JsonNode.Parse(text)!.AsObject());
        Check.Equal(1, loaded.Progress.Discovered(One, "trains").Count);
        Check.Equal(new ProgressRecord(11, 2, 1), loaded.Progress.Result(One, "padel")!);
        Check.That(loaded.Progress.IsUnlocked(Two, "kusje_1"), "unlocked after load");
        Check.Equal(w.Progress.Save().ToJsonString(), loaded.Progress.Save().ToJsonString());
    }

    [Test]
    public static void TakesOverTheJavaScriptProgress()
    {
        var w = new World(One);
        w.Old = new ImportedAchievements(
            new Dictionary<string, long> { ["m1_klaar"] = 5, ["nonsense"] = 1 },
            new Dictionary<string, double> { ["driven"] = 30_000 },
            new Dictionary<string, IReadOnlyList<string>> { ["kapsels"] = ["a"] },
            new Dictionary<string, ImportedRecord> { ["2"] = new(200, 3, 1) },
            new Dictionary<string, ImportedRecord>());
        w.Happen(new GameImported(One));
        Check.That(w.Progress.IsUnlocked(One, "m1_klaar") && w.Progress.IsUnlocked(One, "rijden_25") && w.Progress.IsUnlocked(One, "kapsel_nieuw"), "imported");
        Check.Equal(3, w.Progress.Result(One, "mission:3")!.Medal);
        Check.That(!w.Progress.IsUnlocked(One, "nonsense") && w.Progress.Overview(One).Any(a => a.Definition.Id == "m1_klaar"), "retired but earned");
    }

    [Test]
    public static void TickDoesNotAllocate()
    {
        var w = new World(One, Two);
        w.Around.Ride = new ProgressVehicle("auto", 10, true, true);
        w.Around.Neighbourhood = "Paddepoel";
        w.Walk(One, 100, 200);
        var context = new SimContext(w.Sim);
        var player = w.Sim.Find(One)!;
        Check.Equal(0L, Check.Allocated(() =>
        {
            for (var i = 0; i < 200; i++)
            {
                player.Position = new WorldPos(player.Position.X + 0.3, 0);
                w.Progress.Tick(context);
            }
        }));
    }
}

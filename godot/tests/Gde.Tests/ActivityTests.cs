using System.Text.Json;
using Gde.Activities;
using Gde.Core;

namespace Gde.Tests;

/// <summary>Shared setup for the activity tests: data from data-src, a wallet and a session.</summary>
internal sealed class ActivityBed
{
    public sealed class Wallet : IWallet
    {
        private readonly Dictionary<PlayerId, long> _money = [];
        public long Balance(PlayerId player) => _money.GetValueOrDefault(player);
        public void Earn(PlayerId player, long amount, TextKey reason, SimContext context) => _money[player] = Balance(player) + amount;
        public void Give(PlayerId player, long amount) => _money[player] = Balance(player) + amount;

        public bool TrySpend(PlayerId player, long amount, TextKey reason, SimContext context)
        {
            if (Balance(player) < amount) return false;
            _money[player] = Balance(player) - amount;
            return true;
        }
    }

    public sealed class World : IActivityWorld
    {
        public int Day { get; set; } = 1;
        public double Hour { get; set; } = 12;
        public double Depth { get; set; }
        public bool Water { get; set; }
        public bool IsWater(double x, double y) => Water;
        public bool StoryDone { get; set; } = true;
        public bool StoryCompleted(PlayerId player) => StoryDone;
        public AircraftState? Plane { get; set; }
        public AircraftState? Aircraft(PlayerId player) => Plane;
        public double WaterDepth(double x, double y) => Depth;
    }

    public static readonly PlayerId One = new(1), Two = new(2);
    public readonly Simulation Sim = new(seed: 11);
    public readonly Wallet Money = new();
    public readonly World Surroundings = new();
    public readonly ActivitySystem System;
    public readonly List<IEvent> Events = [];

    public ActivityBed(int players = 1, ActivityData? data = null)
    {
        System = new ActivitySystem(data ?? Data(), Money, Surroundings);
        Sim.Add(System);
        for (var i = 1; i <= players; i++) Sim.Join(new PlayerId(i), "p" + i);
        Step();
    }

    public static string Root()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null && !File.Exists(Path.Combine(dir.FullName, "Directory.Build.props"))) dir = dir.Parent;
        return dir!.FullName;
    }

    /// <summary>Data with the played sports replaced by the generic outcome rules.</summary>
    public static ActivityData Outcomes() => Data(json => json.Replace("\"Rules\": \"skate\"", "\"Rules\": \"outcome\"").Replace("\"Rules\": \"bumper\"", "\"Rules\": \"outcome\"")
        .Replace("\"Rules\": \"lesson\"", "\"Rules\": \"outcome\"").Replace("\"Payout\": \"NewSteps\", \"Prizes\": [0, 25, 40, 60]", "\"Payout\": \"FirstMedal\", \"Prizes\": [0, 25, 40, 60]"));

    public static ActivityData Data(Func<string, string>? change = null)
    {
        var dir = Path.Combine(Root(), "data-src", "activities");
        string Read(string name) => File.ReadAllText(Path.Combine(dir, name));
        var activities = Read("activities.json");
        return new ActivityData(change?.Invoke(activities) ?? activities, Read("courses.json"), Read("fish.json"), Read("collections.json"))
        {
            Lessons = JsonSerializer.Deserialize<Lesson[]>(Read("lessons.json"), new JsonSerializerOptions { PropertyNameCaseInsensitive = true })!,
            Football = Gde.Football.FootballData.Load(Path.Combine(Root(), "data-src", "football")),
            Banter = new ActivityBanter(Read("banter.json")),
            Midget = JsonSerializer.Deserialize<Dictionary<string, MidgetLane[]>>(Read("midget.json"), new JsonSerializerOptions { PropertyNameCaseInsensitive = true })!,
            DiveSpots = JsonSerializer.Deserialize<Spot[]>(Read("divespots.json"), new JsonSerializerOptions { PropertyNameCaseInsensitive = true })!,
        };
    }

    public void Step(int ticks = 1)
    {
        for (var i = 0; i < ticks; i++)
        {
            Sim.Step();
            Events.AddRange(Sim.LastEvents);
        }
    }

    public void Send(ICommand command)
    {
        Sim.Enqueue(command);
        Step();
    }

    public void Move(PlayerId player, double x, double y, double heading = 0) => Send(new MoveCommand(player, new WorldPos(x, y), heading));

    public void GoTo(PlayerId player, string activity)
    {
        var d = System.Data.Find(activity)!;
        if (!double.IsNaN(d.X)) Move(player, d.X, d.Y);
    }

    public T Run<T>(PlayerId player) where T : ActivityRun => (T)System.RunOf(player)!;

    public ActivityFinished? Finished(PlayerId player) => Events.OfType<ActivityFinished>().LastOrDefault(e => e.Player == player);

    public void Outcome(PlayerId player, string activity, double value, int medal = -1, bool final = true)
    {
        Sim.Publish(new ActivityOutcome(player, activity, value, medal, final));
        Step(2);
    }

    public void Play(PlayerId player, string activity, int option = 0)
    {
        GoTo(player, activity);
        Send(new StartActivity(player, activity, Option: option));
        Check.That(System.RunOf(player) is not null, $"{activity} did not start: " + Events.OfType<ActivityRefused>().LastOrDefault()?.Reason.Id);
    }
}

public static class ActivityRegistryTests
{
    [Test]
    public static void EveryActivityHasRulesAndText()
    {
        var data = ActivityBed.Data();
        var text = JsonSerializer.Deserialize<Dictionary<string, string>>(File.ReadAllText(Path.Combine(ActivityBed.Root(), "text", "activities.nl.json")))!;
        Check.That(data.All.Count >= 29, "activities missing");
        foreach (var a in data.All)
        {
            Check.That(RuleBook.Knows(a.Rules), "unknown rules " + a.Rules);
            Check.That(text.ContainsKey(a.Title.Id) && text.ContainsKey(a.Goal.Id), "no text for " + a.Id);
            Check.That(a.Route is null || data.Courses.Routes.ContainsKey(a.Route), "no route for " + a.Id);
        }
        foreach (var (set, collection) in data.Collections)
            foreach (var item in collection.Items)
                Check.That(text.ContainsKey($"activities.item.{set}.{item.Id}"), $"no text for {set}/{item.Id}");
        foreach (var (water, table) in data.Fish.Tables)
            foreach (var id in table.Keys)
                Check.That(data.Fish.Species.Any(s => s.Id == id), $"unknown fish {id} in {water}");
    }

    [Test]
    public static void EveryActivityStartsAndTicks()
    {
        foreach (var a in ActivityBed.Data().All)
        {
            if (a.RequiresGold is not null) continue;
            var bed = new ActivityBed();
            bed.Money.Give(ActivityBed.One, 100);
            bed.Surroundings.Water = true;
            bed.Play(ActivityBed.One, a.Id);
            bed.Step(60);
            bed.Send(new QuitActivity(ActivityBed.One));
            Check.That(!bed.System.IsBusy(ActivityBed.One), a.Id + " did not stop");
        }
    }
}

public static class ActivitySharedTests
{
    private static readonly PlayerId One = ActivityBed.One, Two = ActivityBed.Two;

    [Test]
    public static void RefusesTooFarBusyAndWithoutMoney()
    {
        var bed = new ActivityBed(data: ActivityBed.Outcomes());
        bed.Send(new StartActivity(One, "carbid"));
        Check.Equal("activities.refused.too_far", bed.Events.OfType<ActivityRefused>().Last().Reason.Id);
        bed.Send(new StartActivity(One, "kermis"));
        Check.Equal("activities.refused.no_money", bed.Events.OfType<ActivityRefused>().Last().Reason.Id);
        bed.Money.Give(One, 10);
        bed.Send(new StartActivity(One, "kermis"));
        Check.Equal(7L, bed.Money.Balance(One));
        bed.Send(new StartActivity(One, "zwembad"));
        Check.Equal("activities.refused.busy", bed.Events.OfType<ActivityRefused>().Last().Reason.Id);
        bed.Outcome(One, "kermis", 170, 3);
        Check.Equal(32L, bed.Money.Balance(One));
        Check.Equal(3, bed.System.Record(One, "kermis")!.Medal);
    }

    [Test]
    public static void SecondLayerNeedsGold()
    {
        var bed = new ActivityBed();
        bed.GoTo(One, "discgolf");
        bed.Send(new StartActivity(One, "discgolf-achttien"));
        Check.Equal("activities.refused.needs_gold", bed.Events.OfType<ActivityRefused>().Last().Reason.Id);
    }

    [Test]
    public static void InviteYesAndNo()
    {
        var bed = new ActivityBed(players: 3);
        bed.Send(new StartActivity(One, "penalty"));
        Check.Equal(2, bed.Events.OfType<ActivityInvited>().Count());
        Check.That(bed.System.RunOf(One) is null, "started before the answers");
        bed.Send(new AnswerInvite(Two, true));
        bed.Send(new AnswerInvite(new PlayerId(3), false));
        Check.That(bed.System.RunOf(One) is not null && bed.System.RunOf(Two) is not null, "not started");
        Check.That(!bed.System.IsBusy(new PlayerId(3)), "declined player still seated");
    }

    [Test]
    public static void UnansweredInviteExpiresAndStarterMayLeave()
    {
        var bed = new ActivityBed(players: 2);
        bed.Send(new StartActivity(One, "penalty"));
        bed.Step(301);
        Check.That(bed.System.RunOf(One) is not null && !bed.System.IsBusy(Two), "lobby did not expire");

        var other = new ActivityBed(players: 2);
        other.Send(new StartActivity(One, "penalty"));
        other.Send(new AnswerInvite(Two, true));
        other.Sim.Leave(One);
        other.Step(2);
        Check.That(other.System.RunOf(Two) is not null && !other.System.IsBusy(One), "the other player lost the game");
    }

    [Test]
    public static void ContestPaysPerPlace()
    {
        var bed = new ActivityBed(players: 2, data: ActivityBed.Outcomes());
        bed.Send(new StartActivity(One, "skatepark"));
        bed.Send(new AnswerInvite(Two, true));
        bed.Outcome(One, "skatepark", 900);
        Check.That(bed.Finished(One) is null, "finished before everyone was done");
        bed.Outcome(Two, "skatepark", 4000);
        Check.Equal(2, bed.Finished(One)!.Place);
        Check.Equal(1, bed.Finished(Two)!.Place);
        Check.Equal(60L, bed.Money.Balance(One));
        Check.Equal(100L, bed.Money.Balance(Two));
        Check.Equal(2, bed.Finished(Two)!.Medal);
    }

    [Test]
    public static void LeaverDoesNotBlockTheContest()
    {
        var bed = new ActivityBed(players: 2, data: ActivityBed.Outcomes());
        bed.Send(new StartActivity(One, "skatepark"));
        bed.Send(new AnswerInvite(Two, true));
        bed.Sim.Leave(Two);
        bed.Step(2);
        bed.Outcome(One, "skatepark", 1500);
        Check.Equal(0, bed.Finished(One)!.Place);
        Check.Equal(10L, bed.Money.Balance(One));
    }

    [Test]
    public static void LessonPaysOnlyTheFirstMedalAndDriftPaysNewSteps()
    {
        var bed = new ActivityBed(data: ActivityBed.Outcomes());
        for (var i = 0; i < 2; i++)
        {
            bed.Play(One, "vliegschool", option: 4);
            bed.Outcome(One, "vliegschool", 1, medal: 2);
        }
        Check.Equal(40L, bed.Money.Balance(One));
        Check.Equal(2, bed.System.Record(One, "vliegschool", option: 4)!.Runs);

        // circles around the roundabout with the nose pointing inwards
        var zone = bed.System.Data.Find("drift-oost")!;
        bed.Play(One, "drift-oost");
        for (var t = 0; t < 2800 && bed.System.RunOf(One) is not null; t++)
        {
            var a = t * Simulation.TickSeconds * 0.5;
            bed.Move(One, zone.X + 30 * Math.Cos(a), zone.Y + 30 * Math.Sin(a), a + Math.PI / 2 + 0.6);
        }
        var done = bed.Finished(One)!;
        Check.That(done.Medal == 3, $"drift medal {done.Medal} with {done.Score}");
        Check.Equal(40L + 410, bed.Money.Balance(One));
    }

    [Test]
    public static void PadelCountsGamesWithAGoldenPoint()
    {
        var score = new PadelScore();
        for (var i = 0; i < 3; i++) { score.Point(0); score.Point(1); }
        score.Point(0);
        Check.Equal(1, score.Games[0]);
        for (var i = 0; i < 12; i++) score.Point(0);
        Check.Equal(0, score.Winner!.Value);
    }

    [Test]
    public static void TheBestDriftRunComesBackAsAGhostAndIsSaved()
    {
        var bed = new ActivityBed();
        var zone = bed.System.Data.Find("drift-oost")!;
        void Drive()
        {
            bed.Play(One, "drift-oost");
            for (var t = 0; t < 2800 && bed.System.RunOf(One) is not null; t++)
            {
                var a = t * Simulation.TickSeconds * 0.5;
                bed.Move(One, zone.X + 30 * Math.Cos(a), zone.Y + 30 * Math.Sin(a), a + Math.PI / 2 + 0.6);
            }
        }
        Drive();
        Check.That(!bed.System.Ghost(One, out _, out _, out _), "a ghost without a run");
        bed.Play(One, "drift-oost");
        bed.Step(90);
        Check.That(bed.System.Ghost(One, out var x, out var y, out _), "no ghost on the second run");
        var away = Math.Sqrt((x - zone.X) * (x - zone.X) + (y - zone.Y) * (y - zone.Y));
        Check.That(Math.Abs(away - 30) < 1, $"the ghost drives elsewhere: {away}");
        var copy = new ActivityBed();
        copy.Sim.Load(bed.Sim.Save());
        Check.Equal(bed.System.Save()["ghosts"]!.ToJsonString(), copy.System.Save()["ghosts"]!.ToJsonString(), "the ghost is lost on load");
    }

    [Test]
    public static void SaveAndLoadKeepRecordsFindsAndQuota()
    {
        var bed = new ActivityBed(data: ActivityBed.Outcomes());
        bed.Play(One, "kartbaan");
        bed.Send(new QuitActivity(One));
        bed.Play(One, "skatepark");
        bed.Outcome(One, "skatepark", 7000);
        bed.Move(One, 105.79, -710.1);
        bed.Step(20);
        var copy = new ActivityBed(data: ActivityBed.Outcomes());
        copy.Sim.Load(bed.Sim.Save());
        Check.Equal(3, copy.System.Record(One, "skatepark")!.Medal);
        Check.Equal(7000.0, copy.System.Record(One, "skatepark")!.Best);
        Check.That(copy.System.HasFound(One, "geheimen", "eendjes"), "find lost");
        Check.That(copy.System.Record(Two, "skatepark") is null, "record is per player");
    }

    [Test]
    public static void CollectionsPayOncePerPlayer()
    {
        var bed = new ActivityBed(players: 2);
        bed.Move(One, 105.79, -710.1);
        bed.Step(60);
        Check.Equal(25L, bed.Money.Balance(One));
        Check.Equal((1, 8), bed.System.Progress(One, "geheimen"));
        bed.Move(Two, 105.79, -710.1);
        bed.Step(20);
        Check.Equal(25L, bed.Money.Balance(Two));
        bed.Move(One, -1917.64, -2032.32);
        bed.Step(20);
        Check.That(!bed.System.HasFound(One, "geheimen", "ufo"), "ufo only at night");
        bed.Surroundings.Hour = 23;
        bed.Step(20);
        Check.That(bed.System.HasFound(One, "geheimen", "ufo"), "no ufo at night");
    }

    [Test]
    public static void DivingFindsTheWreckAndBreathRunsOut()
    {
        var bed = new ActivityBed();
        bed.Surroundings.Depth = 8;
        var wreck = bed.System.Data.Collections["wrakvondsten"].Items[0];
        bed.Move(One, wreck.X!.Value, wreck.Y!.Value);
        bed.Step(30);
        Check.That(!bed.System.HasFound(One, "wrakvondsten", wreck.Id), "found from the surface");
        bed.Play(One, "duiken");
        bed.Send(new ActivityControls(One, 0, 0, Buttons.Down));
        bed.Step(120);
        Check.That(bed.System.HasFound(One, "wrakvondsten", wreck.Id), "wreck not found");
        bed.Step(30 * 30);
        Check.That(bed.Events.OfType<ActivityCue>().Any(c => c.Cue == "breathless"), "never out of breath");
    }

    [Test]
    public static void PettingHasReachAndPause()
    {
        var bed = new ActivityBed();
        var dog = new EntityId(9);
        bed.Send(new PetAnimal(One, dog, new WorldPos(5, 0)));
        bed.Send(new PetAnimal(One, dog, new WorldPos(1, 0)));
        bed.Send(new PetAnimal(One, dog, new WorldPos(1, 0)));
        bed.Step();
        Check.Equal(1, bed.Events.OfType<AnimalPetted>().Count());
    }

    [Test]
    public static void TickDoesNotAllocate()
    {
        var bed = new ActivityBed(players: 2);
        bed.Send(new StartActivity(One, "zwembad"));
        bed.Send(new AnswerInvite(Two, true));
        Check.That(bed.System.RunOf(Two) is not null, "not running");
        bed.Step(30);
        var bytes = Check.Allocated(() => { for (var i = 0; i < 300; i++) bed.Sim.Step(); });
        Check.Equal(0L, bytes, "activity tick");
    }
}

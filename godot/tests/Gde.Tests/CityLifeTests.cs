using System.Text.Json;
using Gde.CityLife;
using Gde.Core;
using Gde.Linked;

namespace Gde.Tests;

public static class CityLifeTests
{
    private static readonly PlayerId One = new(1), Two = new(2);

    private static string Data => Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "../../../../../data-src/citylife"));
    private static CityLifeData Load() => CityLifeData.Load(Data);

    private sealed class Wallet : IWallet
    {
        public readonly Dictionary<PlayerId, long> Money = [];
        public long Balance(PlayerId player) => Money.GetValueOrDefault(player);
        public void Earn(PlayerId player, long amount, TextKey reason, SimContext context) => Money[player] = Balance(player) + amount;
        public bool TrySpend(PlayerId player, long amount, TextKey reason, SimContext context)
        {
            if (Balance(player) < amount) return false;
            Money[player] = Balance(player) - amount;
            return true;
        }
    }

    private sealed class Facts : IVillageFacts
    {
        public readonly HashSet<PlayerId> Wanted = [];
        bool IVillageFacts.Wanted(PlayerId player) => Wanted.Contains(player);
    }

    private sealed class Game
    {
        public readonly Core.Simulation Sim = new(5);
        public readonly Wallet Wallet = new();
        public readonly Facts Facts = new();
        public readonly CityLifeData Data = Load();
        public readonly VillageSystem Villages;
        public readonly List<IEvent> Events = [];

        public Game()
        {
            Villages = new VillageSystem(Data, Wallet, null, Facts);
            Sim.Add(Villages);
            Sim.Join(One, "een");
            Sim.Join(Two, "twee");
            Wallet.Money[One] = Wallet.Money[Two] = 100;
            Run(2);
        }

        public void Run(int steps = 1)
        {
            for (var i = 0; i < steps; i++)
            {
                Sim.Step();
                Events.AddRange(Sim.LastEvents);
            }
        }

        public void Do(ICommand command)
        {
            Sim.Enqueue(command);
            Run(2);
        }

        public void Stand(PlayerId player, string village, bool special) => Do(new MoveCommand(player, Data.UseSpot(village, special), 0));

        public string With(OutingKind kind, bool special = true) =>
            Data.Villages.First(v => (special ? v.Special : v.Amenity).Kind == kind).Name;
    }

    [Test]
    public static void EveryTextOfTheDataExists()
    {
        using var texts = JsonDocument.Parse(File.ReadAllText(Path.Combine(Data, "../../text/citylife.nl.json")));
        var known = texts.RootElement.EnumerateObject().Select(p => p.Name).ToHashSet();
        var data = Load();
        var keys = data.Villages.SelectMany(v => new[] { v.Special, v.Amenity }.SelectMany(o => new[] { o.Name, o.Label ?? o.Name }.Concat(o.Lines.Values))
                .Append(v.Teaser).Append(v.Event!.Name))
            .Concat(data.Quiz.SelectMany(q => q.Answers.Append(q.Question)))
            .Concat(data.Stock.Values.SelectMany(s => s.SelectMany(i => new[] { i.Name, i.Desc })));
        foreach (var key in keys) Check.That(known.Contains(key.Id), "no text " + key.Id);
        Check.Equal(8, data.Villages.Length);
        Check.Equal(8, data.Spots.Count);
    }

    [Test]
    public static void OpeningHoursRunPastMidnight()
    {
        Check.That(OpeningHours.Open("winkel", null, 12) && !OpeningHours.Open("winkel", null, 22), "shop");
        Check.That(OpeningHours.Open("horeca", "kroeg", 2) && !OpeningHours.Open("horeca", "kroeg", 4), "kroeg");
        Check.That(OpeningHours.Open("publiek", "politie", 3), "police is always open");
        Check.That(OpeningHours.Open("onbekend", null, 3), "unknown is open");
        Check.Equal("03:00", OpeningHours.Clock(27));
    }

    [Test]
    public static void NightlifeFollowsTheWeek()
    {
        // 6 is Saturday, 2 is Tuesday; after midnight belongs to the evening before
        Check.That(Nightlife.MusicLevel(23, 6) > 0.9, "saturday night");
        Check.That(Nightlife.MusicLevel(23, 2) < Nightlife.MusicLevel(23, 6), "weekday is calmer");
        Check.That(Nightlife.Open(VenueKind.Cafe, 2.5, 0) && !Nightlife.Open(VenueKind.Cafe, 2.5, 3), "late on saturday only");
        Check.Equal(0.0, Nightlife.MusicLevel(14, 6));
        Check.That(Nightlife.Crowd(VenueKind.Snack, 3.2, 0) > 0.8, "queue after closing time");
        Check.That(Nightlife.Crowd(VenueKind.Church, 10, 0) > Nightlife.Crowd(VenueKind.Church, 14, 3), "sunday service");
        Check.That(Nightlife.Crowd(VenueKind.Cafe, 23, 6, 1) < Nightlife.Crowd(VenueKind.Cafe, 23, 6), "rain");
        for (var roll = 0.0; roll < 1; roll += 0.1) Check.That(Nightlife.GroupSize(1, roll) is >= 2 and <= 5, "group size");
    }

    [Test]
    public static void EveryPlayerDoesTheirOwnOutings()
    {
        var game = new Game();
        var village = game.With(OutingKind.Bell);
        game.Stand(One, village, true);
        game.Do(new UseVillageCommand(One, village));
        Check.That(game.Events.OfType<OutingDone>().Single().Player == One, "not done");
        Check.That(game.Villages.SetsOf(One).Outings.Contains(village) && !game.Villages.SetsOf(Two).Outings.Contains(village), "shared progress");
        game.Do(new UseVillageCommand(Two, village));
        Check.That(!game.Villages.SetsOf(Two).Outings.Contains(village), "done from far away");
        game.Stand(Two, village, true);
        game.Facts.Wanted.Add(Two);
        game.Do(new UseVillageCommand(Two, village));
        Check.That(!game.Villages.SetsOf(Two).Outings.Contains(village), "done while wanted");
    }

    [Test]
    public static void TheEggPaysOncePerPlayer()
    {
        var game = new Game();
        var (village, spots) = game.Data.Spots.First();
        game.Do(new MoveCommand(One, spots.Egg, 0));
        game.Run(30);
        game.Do(new MoveCommand(Two, spots.Egg, 0));
        game.Run(30);
        Check.Equal(100 + VillageSystem.EggPay, (int)game.Wallet.Balance(One));
        Check.Equal(100 + VillageSystem.EggPay, (int)game.Wallet.Balance(Two));
        Check.Equal(2, game.Events.OfType<EggFound>().Count(e => e.Village == village));
    }

    [Test]
    public static void TheQuizPaysTheFirstTimeOnly()
    {
        var game = new Game();
        var village = game.With(OutingKind.Quiz);
        game.Stand(One, village, true);
        for (var round = 0; round < 2; round++)
        {
            game.Do(new UseVillageCommand(One, village));
            for (var i = 0; i < VillageSystem.Questions; i++)
            {
                var asked = game.Events.OfType<QuizAsked>().Last();
                game.Do(new QuizAnswerCommand(One, Array.IndexOf(asked.Order, 0)));
            }
        }
        Check.Equal(100 + 3 * VillageSystem.RightPay + VillageSystem.AllPay, (int)game.Wallet.Balance(One));
        Check.Equal(2, game.Events.OfType<QuizEnded>().Count());
    }

    [Test]
    public static void TheLessonCannotBeReportedAtOnce()
    {
        var game = new Game();
        var village = game.With(OutingKind.Tennis);
        game.Stand(One, village, true);
        game.Do(new UseVillageCommand(One, village));
        Check.Equal(100 - VillageSystem.TennisPrice, (int)game.Wallet.Balance(One));
        game.Do(new TennisDoneCommand(One, 6));
        Check.That(!game.Events.OfType<TennisEnded>().Any(), "too soon");
        game.Run(300);
        game.Do(new TennisDoneCommand(One, 99));
        Check.Equal(TennisLesson.Balls, game.Events.OfType<TennisEnded>().Single().Hits);

        var lesson = new TennisLesson();
        for (var i = 0; i < 2000 && !lesson.Done; i++)
        {
            lesson.Tick(1.0 / 60);
            if (lesson.Progress is > 0.86 and < 0.9) lesson.Swung(lesson.Lob);
        }
        Check.Equal(TennisLesson.Balls, lesson.Hits);
    }

    [Test]
    public static void BuyingCostsMoneyAndNeedsTheCounter()
    {
        var game = new Game();
        var village = game.With(OutingKind.Cafe, false);
        var item = game.Data.Stock["cafe"][0];
        game.Do(new BuyVillageCommand(One, village, item.Id));
        Check.Equal(100, (int)game.Wallet.Balance(One));
        game.Stand(One, village, false);
        game.Do(new BuyVillageCommand(One, village, item.Id));
        Check.Equal(100 - item.Price, (int)game.Wallet.Balance(One));
    }

    [Test]
    public static void SeenEventsAreSavedPerPlayer()
    {
        var game = new Game();
        var saved = game.Villages.Save();
        saved["seen"]!.AsObject()["1"] = new System.Text.Json.Nodes.JsonArray("rv-veendag");
        game.Villages.Load(saved);
        Check.That(game.Villages.SetsOf(One).Seen.Contains("rv-veendag") && game.Villages.SetsOf(Two).Seen.Count == 0, "load");
        Check.Equal(saved.ToJsonString(), game.Villages.Save().ToJsonString());
    }

    [Test]
    public static void ThePassportCountsAndDropsAMissedEvent()
    {
        var data = Load();
        var village = data.Villages[0];
        var before = Passport.Stand(village, PassportSets.Empty, 1);
        Check.Equal(4, before.Total);
        var after = Passport.Stand(village, PassportSets.Empty, village.Event!.Day + 1);
        Check.That(after.Missed && after.Total == 3, "missed event still counts");
        var all = data.Villages.Select(v => v.Name).Take(7).ToHashSet();
        var hints = Passport.Hints(data, PassportSets.Empty with { Eggs = all }, 1).ToArray();
        Check.That(hints is [{ Kind: NearlyKind.Eggs, Done: 7, Total: 8 }], "near miss");
    }

    private sealed class Night : Gde.Interiors.IInteriorSurroundings
    {
        public Gde.Interiors.InteriorPlan? Plan(long building) => null;
        public int Stars(PlayerId player) => 0;
        public bool HasLoadedGun(PlayerId player) => false;
        public double Hour => 3;
        public int Day => 1;
        public bool Closed(PlayerId player, Gde.Interiors.InteriorPlan plan) => !OpeningHours.Open(plan.Kind, plan.Variant, Hour);
    }

    [Test]
    public static void AClosedShopIsShutAndNeverABurglary()
    {
        var shop = new Gde.Interiors.InteriorPlanner(InteriorSupport.Content).Plan(InteriorSupport.Box(1, 7, 11))! with { Kind = "winkel", Variant = null };
        var system = new Gde.Interiors.InteriorSystem(InteriorSupport.Content, new InteriorSupport.Wallet(), new Night());
        Check.That(!system.DoorOpen(One, shop), "open at three at night");
        Check.That(!system.CanBurgle(One, shop), "a closed shop is not a home");
    }

    private static GameSession Open()
    {
        var session = new GameSession(Check.World(), Path.GetFullPath(Path.Combine(Data, "..")), Path.GetTempPath());
        session.Simulation.Join(One, "een").Position = new WorldPos(100, 100);
        session.Simulation.Join(Two, "twee").Position = new WorldPos(120, 100);
        return session;
    }

    [Test]
    public static void BothPlayersGetTheEggInTheWholeGame()
    {
        var session = Open();
        var egg = session.CityLifeData.Spots["Haren"].Egg;
        var money = session.Economy.Wallet.Balance(Two);
        session.Simulation.Enqueue(new MoveCommand(One, egg, 0));
        session.Simulation.Enqueue(new MoveCommand(Two, egg, 0));
        for (var i = 0; i < 20; i++) session.Step();
        Check.Equal(money + VillageSystem.EggPay, session.Economy.Wallet.Balance(Two));
        Check.That(session.Progress.Discovered(One, VillageSystem.Eggs).Contains("Haren"), "not in the progress");
        Check.That(session.Progress.Discovered(Two, VillageSystem.Eggs).Contains("Haren"), "not in the progress of the second");
    }

    [Test]
    public static void AllVillageSpotsCanBeStoodOn()
    {
        var world = Check.World();
        var data = Load();
        foreach (var village in data.Villages)
        foreach (var at in new[] { data.UseSpot(village.Name, true), data.UseSpot(village.Name, false), data.Spots[village.Name].Egg })
        {
            var terrain = Gde.Terrain.TerrainWorld.Open(world);
            var (i, j) = Gde.Terrain.TerrainWorld.TileOf(at.X, at.Y);
            for (var di = -1; di <= 1; di++)
            for (var dj = -1; dj <= 1; dj++)
                if (terrain.Read(i + di, j + dj) is { } tile) terrain.Add(tile);
            Check.That(!terrain.InBuilding(at.X, at.Y) && !terrain.IsWater(at.X, at.Y), $"spot in the wall or the water at {village.Name}");
        }
    }

    [Test]
    public static void ThereAreCafesInTheCity()
    {
        var session = Open();
        var venues = new List<Venue>();
        for (var x = -400; x <= 400 && venues.Count == 0; x += 100) session.VenuesNear(x, 0, venues);
        Check.That(venues.Count > 0, "no venue near the centre");
    }
}

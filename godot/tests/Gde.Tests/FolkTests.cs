using System.Text.Json;
using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Economy;
using Gde.Environment;
using Gde.Folk;
using Gde.Shipping;
using Gde.Traffic;
using Gde.Transit;
using Gde.Wildlife;

namespace Gde.Tests;

public static class FolkTests
{
    private static readonly PlayerId One = new(1), Two = new(2);

    private sealed class Clock : IClock
    {
        public int Day { get; set; } = 6;
        public double DaySeconds { get; set; } = 780;
        public double Hour { get; set; } = 13;
    }

    private sealed class Wallet : IWallet
    {
        public long Money = 3;
        public long Balance(PlayerId player) => Money;
        public void Earn(PlayerId player, long amount, TextKey reason, SimContext context) => Money += amount;
        public bool TrySpend(PlayerId player, long amount, TextKey reason, SimContext context)
        {
            if (amount > Money) return false;
            Money -= amount;
            return true;
        }
    }

    [Test]
    public static void TravellersAndTheWalkThroughATrainAreTheSameEverywhere()
    {
        foreach (var set in (int[])[0, 1, 2])
        {
            var train = TrainInterior.Train(set);
            for (var c = 0; c < train.Length; c++)
            {
                var a = TrainInterior.Passengers(train[c], 41, 1);
                Check.That(a.SequenceEqual(TrainInterior.Passengers(train[c], 41, 1)), "not the same");
                foreach (var p in a.Where(p => !p.Seated)) Check.That(TrainInterior.CanStand(train[c], p.X, p.Z), $"set {set} car {c}: in a seat");
            }
            // from the last car all the way to the front
            var car = train.Length - 1;
            double x = 0, z = 0;
            for (var i = 0; i < 2000 && car > 0; i++) (car, x, z) = TrainInterior.Walk(train, car, x, z, 0.1, 0);
            Check.Equal(0, car, $"set {set}: stuck in a car at {x:0.0}");
        }
    }

    [Test]
    public static void PartiesAreForTheWeekendAndTheSameForEverybody()
    {
        Check.Equal(0, StagParties.Count(2, 2, 20), "a party on a Tuesday");
        Check.That(StagParties.Count(5, 5, 20) >= 1, "no party on Friday night");
        Span<PartyMember> a = stackalloc PartyMember[5], b = stackalloc PartyMember[5];
        var size = StagParties.Members(5, 700, 0, a);
        StagParties.Members(5, 700, 0, b);
        Check.That(size >= 4 && a[0].Bride && a[..size].SequenceEqual(b[..size]), "not the same group");
        var allocated = Check.Allocated(() =>
        {
            Span<PartyMember> m = stackalloc PartyMember[5];
            StagParties.Members(5, 700, 0, m);
        });
        Check.Equal(0L, allocated, "allocates");
    }

    [Test]
    public static void ThePaperCostsMoneyForWhoeverStandsThereAndIsKept()
    {
        var (clock, wallet) = (new Clock(), new Wallet());
        var sim = new Simulation();
        var folk = new StreetFolkSystem(clock, wallet);
        sim.Add(folk);
        var out_ = new Gde.Folk.Folk[StreetFolk.Count];
        StreetFolk.At(clock.Day, clock.Hour, clock.DaySeconds, out_);
        var seller = out_[0];
        Check.Equal(FolkKind.Seller, seller.Kind, "no seller at one o'clock");
        sim.Join(One, "een").Position = new WorldPos(seller.X + 1, seller.Y);
        sim.Join(Two, "twee").Position = new WorldPos(seller.X + 90, seller.Y);
        sim.Enqueue(new BuyPaperCommand(One));
        sim.Enqueue(new BuyPaperCommand(Two));
        sim.Step();
        Check.Equal(1, folk.Of(One).Papers, "bought");
        Check.Equal(0, folk.Of(Two).Papers, "bought from far away");
        Check.Equal(1L, wallet.Money, "price");
        sim.Enqueue(new BuyPaperCommand(One));
        sim.Step();
        Check.That(sim.LastEvents.OfType<FolkSaid>().Single().Line.Id == "folk.paper.broke", "no refusal");
        var copy = new StreetFolkSystem(clock, wallet);
        copy.Load(JsonNode.Parse(folk.Save()!.ToJsonString())!);
        Check.Equal(1, copy.Of(One).Papers, "saved");
    }

    [Test]
    public static void AnEntryWaitsForPeaceAndPlaysOncePerPlayer()
    {
        var busy = true;
        var parades = new ParadeSystem(id => new ParadeArea(id, new TextKey("places.name.1"), "Centrum", 0, 0), (_, _) => { }, _ => busy);
        var sim = new Simulation();
        sim.Add(parades);
        sim.Join(One, "een");
        sim.Join(Two, "twee");
        var context = new List<IEvent>();
        void Run(double seconds)
        {
            for (var t = 0.0; t < seconds; t += Simulation.TickSeconds)
            {
                sim.Step();
                context.AddRange(sim.LastEvents);
            }
        }
        parades.On(new AreaConquered(One, "wk:1"), null!);
        Run(10);
        Check.That(!context.OfType<ParadeStarted>().Any(), "while busy");
        busy = false;
        Run(ParadeSystem.Calm + 1);
        var film = context.OfType<ParadeStarted>().Single();
        Check.That(film.Player == One && film.Stops.Length == 3 && film.Lines.Length == 3, "scene");
        parades.On(new AreaConquered(One, "wk:1"), null!);
        Run(ParadeSystem.Between + 5);
        Check.Equal(1, context.OfType<ParadeStarted>().Count(), "twice");
        var copy = new ParadeSystem(_ => null, (_, _) => { }, _ => false);
        copy.Load(JsonNode.Parse(parades.Save()!.ToJsonString())!);
        Check.That(copy.Seen(One, "wk:1") && !copy.Seen(Two, "wk:1"), "saved");
        var line = JsonSerializer.Serialize(film, new JsonSerializerOptions { IncludeFields = true });
        Check.That(line.Contains("folk.parade.centrum.0"), "serialised");
    }

    [Test]
    public static void TheLaunchRunsFromTheSlipIntoTheWater()
    {
        Check.Equal(LaunchPhase.Waiting, Shipyard.At(0).Phase);
        Check.Equal(LaunchPhase.Sliding, Shipyard.At(Shipyard.Wait + 1).Phase);
        Check.Equal(LaunchPhase.Falling, Shipyard.At(Shipyard.AtEdge + 0.5).Phase);
        var still = Shipyard.At(Shipyard.Calm + 5);
        Check.That(still.Phase == LaunchPhase.Floating && Math.Abs(still.Q - Shipyard.EndQ) < 1 && Math.Abs(still.Roll) < 0.02, "not at rest");
        var (x, y) = Shipyard.ToWorld(0, 20);
        var (along, inland) = Shipyard.ToYard(x, y);
        Check.That(Math.Abs(along) < 0.01 && Math.Abs(inland - 20) < 0.01, "frame");
        var strongest = Enumerable.Range(0, 80).Max(i => Shipyard.Push(x, y, Shipyard.Splash + i * 0.1));
        Check.That(strongest is > 2 and <= 12, $"wave {strongest}");
        Check.Equal(0.0, Shipyard.Push(x, y, 0), "a wave before the launch");
    }

    [Test]
    public static void SeaShipsSailTheNetworkByTheClock()
    {
        var ships = SeaShips.Parse("""
            {"nodes":[[0,0],[6000,0]],"edges":[[0,1,6000,"v",0,[30000,10000]]],
             "hubs":{"west":0,"oost":1}}
            """, """[["west","oost"]]""");
        Check.Equal(1, ships.Lanes);
        Span<SeaShip> a = stackalloc SeaShip[8], b = stackalloc SeaShip[8];
        var count = ships.Near(3, 100, 3000, 500, 20_000, a);
        Check.That(count > 0, "no ships");
        ships.Near(3, 100, 3000, 500, 20_000, b);
        Check.That(a[..count].SequenceEqual(b[..count]), "not the same");
        ships.Near(3, 101, 3000, 500, 20_000, b);
        Check.That(Math.Abs(a[0].X - b[0].X) is > 1 and < 10, "does not sail");
    }

    [Test]
    public static void DriversAnswerWhatIsDoneToThem()
    {
        var car = new VehicleView(7, VehicleKind.Car, new WorldPos(0, 0), 0, 12, false, 0);
        Check.Equal(ReactKind.CutIn, ReactRules.Classify(car, 8, 0, 0, 5, 2, 0.9));
        Check.Equal(ReactKind.WrongWay, ReactRules.Classify(car, 20, 0, Math.PI, 10, 2, 0.9));
        Check.Equal(ReactKind.Close, ReactRules.Classify(car, 0, 2.2, 0, 25, 2, 0.9));
        Check.That(ReactRules.Classify(car, 60, 0, 0, 5, 2, 0.9) is null && ReactRules.Classify(car, -10, 0, 0, 5, 2, 0.9) is null, "out of sight");
        for (var id = 0L; id < 10; id++)
            if (ReactRules.React(ReactKind.WrongWay, id, 0.5) is { } r) Check.That(r.Swerve > 0 && r.Line < ReactRules.Lines, "keeps going");
    }

    [Test]
    public static void MeadowBirdsKeepToTheMeadowForTheDay()
    {
        List<Bird> a = [], b = [];
        MeadowBirds.Around(4, 0, 0, 200, (x, _) => x > 0, a);
        MeadowBirds.Around(4, 0, 0, 200, (x, _) => x > 0, b);
        Check.That(a.Count > 0 && a.SequenceEqual(b) && a.All(bird => bird.X > 0), $"{a.Count} birds");
        MeadowBirds.Around(4, 0, 0, 200, (_, _) => false, a);
        Check.Equal(0, a.Count);
    }

    [Test]
    public static void EveryLineOfTheFolkHasItsText()
    {
        var text = File.ReadAllText(Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "../../../../../text/folk.nl.json")));
        var keys = JsonSerializer.Deserialize<Dictionary<string, string>>(text)!;
        void Has(string key) => Check.That(keys.ContainsKey(key), key);
        for (var i = 0; i < StreetFolkSystem.Headlines; i++) Has($"folk.paper.headline.{i}");
        for (var i = 0; i < StreetFolkSystem.Thanks; i++) Has($"folk.coin.thanks.{i}");
        for (var i = 0; i < StreetFolkSystem.Tales; i++) Has($"folk.bernhard.{i}");
        foreach (var kind in Enum.GetNames<ReactKind>())
            for (var i = 0; i < (int)ReactRules.Lines; i++) Has($"folk.driver.{kind.ToLowerInvariant()}.{i}");
        foreach (var id in (string[])["centrum", "oudzuid", "oudoost", "nieuwnoord", "other"])
        {
            Has($"folk.parade.{id}.title");
            for (var i = 0; i < 3; i++) Has($"folk.parade.{id}.{i}");
        }
    }

    [Test]
    public static void NobodyOfTheStreetStandsInAHouse()
    {
        var game = new Gde.Linked.GameSession(Check.World(), Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "../../../../../data-src")), Path.GetTempPath());
        var terrain = game.World.Terrain!;
        Span<PartyMember> members = stackalloc PartyMember[5];
        Span<Gde.Folk.Folk> folk = stackalloc Gde.Folk.Folk[StreetFolk.Count];
        var inside = new HashSet<string>();
        void Stands(string who, double x, double y)
        {
            if (terrain.InBuilding(x, y)) inside.Add($"{who} {x:0},{y:0}");
        }
        for (var day = 5; day <= 7; day++)
            for (var t = 0.0; t < 180; t += 2)
            {
                for (var party = 0; party < StagParties.Most; party++)
                {
                    var size = StagParties.Members(day, t, party, members);
                    for (var i = 0; i < size; i++) Stands("party", members[i].X, members[i].Y);
                }
                var count = StreetFolk.At(day, 13, t, folk);
                for (var i = 0; i < count; i++) Stands(folk[i].Kind.ToString(), folk[i].X, folk[i].Y);
            }
        Check.Equal("", string.Join("; ", inside.Take(8)));
    }
}

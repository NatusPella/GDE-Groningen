using Gde.Atlas;
using Gde.Core;
using Gde.Linked.Craft;
using Gde.Linked.Phone;
using Gde.Net;
using Gde.Story;
using Gde.Transit;

namespace Gde.Tests;

public static class TransportTests
{
    private sealed class Wallet(long start) : IWallet
    {
        public long Money = start;
        public long Balance(PlayerId player) => Money;
        public void Earn(PlayerId player, long amount, TextKey reason, SimContext context) => Money += amount;
        public bool TrySpend(PlayerId player, long amount, TextKey reason, SimContext context)
        {
            if (amount > Money) return false;
            Money -= amount;
            return true;
        }
    }

    private static readonly PlayerId Me = new(1);

    [Test]
    public static void TravelOffersWhatGoesThere()
    {
        var line = new ServiceLine("l", "4", new Route([(0, 0), (5000, 0)]), [0, 2500, 5000]);
        var options = TravelOptions.Find(new WorldPos(0, 100), new WorldPos(5000, 100), [(0, 0), (5000, 0)], [line]);
        Check.Equal("Train,Bus,Taxi", string.Join(",", options.Select(o => o.Mode)));
        Check.Equal(3L, options[1].Price);
        Check.Equal("4", options[1].Line);
        var near = TravelOptions.Find(default, new WorldPos(200, 0), [], [line]);
        Check.That(near.Count == 1 && near[0].Blocked is not null, "too close for a taxi");
    }

    [Test]
    public static void ARideIsPaidAndTellsHowItWent()
    {
        var sim = new Simulation();
        var wallet = new Wallet(100);
        double passed = 0;
        var map = new MapSystem
        {
            Wallet = wallet, PassTime = s => passed += s,
            Rides = (a, b) => TravelOptions.Find(a, b, [], []),
        };
        sim.Add(new VoteSystem());
        sim.Add(map);
        sim.Join(Me, "a").Position = new WorldPos(100, 100);
        sim.Enqueue(new SetWaypoint(Me, 4000, 100));
        sim.Step();
        sim.Enqueue(new ProposeGroupVoteCommand(Me, MapSystem.With(MapSystem.TravelToWaypointTopic, RideMode.Taxi)));
        sim.Step();
        sim.Step();
        var player = sim.Find(Me)!;
        Check.That(Math.Abs(player.Position.X - 4000) < 1, "arrived");
        Check.That(wallet.Money < 100 && passed > 0, "paid and the clock moved");
    }

    [Test]
    public static void TheTaxiCostsAndComesAfterAWhile()
    {
        var sim = new Simulation();
        var wallet = new Wallet(100);
        var services = new PhoneServices(wallet, _ => null) { RankDistance = _ => 110 };
        sim.Add(services);
        sim.Join(Me, "a");
        sim.Enqueue(new CallTaxi(Me));
        sim.Step();
        Check.Equal(100 - PhoneServices.Fare(110), wallet.Money);
        var arrived = false;
        for (var i = 0; i < 12 / Simulation.TickSeconds && !arrived; i++)
        {
            sim.Step();
            arrived = sim.LastEvents.Any(e => e is TaxiArrived);
        }
        Check.That(arrived && services.TaxiIn(Me) is null, "taxi");
    }

    [Test]
    public static void TheWatchRoundPaysPerSpot()
    {
        var sim = new Simulation();
        var wallet = new Wallet(0);
        var services = new PhoneServices(wallet, _ => null);
        sim.Add(services);
        sim.Join(Me, "a");
        sim.Enqueue(new WatchRound(Me, true));
        var seen = 0;
        for (var i = 0; i < 40 && seen < PhoneServices.Spots; i++)
        {
            sim.Step();
            foreach (var spot in sim.LastEvents.OfType<WatchSpot>())
            {
                seen++;
                sim.Find(Me)!.Position = new WorldPos(spot.X, spot.Y);
                var copy = new PhoneServices(wallet, _ => null);
                copy.Load(services.Save());
                Check.Equal(services.RoundAt(Me), copy.RoundAt(Me), "save");
            }
        }
        sim.Step();
        Check.Equal(PhoneServices.Spots * PhoneServices.SpotPay, wallet.Money);
    }

    [Test]
    public static void StoryTextsLandOnThePhone()
    {
        var sim = new Simulation();
        var phone = new PhoneSystem { Lead = _ => (new TextKey("speaker.tessa"), new TextKey("story.M01.lead")) };
        sim.Add(phone);
        sim.Join(Me, "a");
        sim.Publish(new StoryMessage(Me, new TextKey("speaker.tammo"), new TextKey("story.M03.app0")));
        sim.Publish(new StepCompleted(Me, "M00", 0));
        sim.Step();
        sim.Step();
        Check.Equal(2, phone.Messages(Me).Count);
        Check.Equal(2, phone.Unread(Me));
    }

    [Test]
    public static void TheGliderIsWinchedUpAndComesDown()
    {
        var sim = new Simulation();
        var wallet = new Wallet(0);
        var glider = new GliderSystem(0, 0, (_, _) => 0, wallet);
        sim.Add(glider);
        sim.Join(Me, "a").Position = new WorldPos(0, 0);
        sim.Enqueue(new BoardGlider(Me));
        for (var i = 0; i < 30 / Simulation.TickSeconds; i++) sim.Step();
        Check.That(glider.Of(Me) is { Towing: false, Altitude: > 300 }, "released high up");
        for (var i = 0; i < 1200 / Simulation.TickSeconds && glider.Of(Me) is not null; i++) sim.Step();
        Check.That(glider.Of(Me) is null, "landed");
        Check.Equal(40L, wallet.Money, "a long calm flight pays");
    }

    [Test]
    public static void APigeonStaysNearHomeAndScores()
    {
        var sim = new Simulation();
        var pigeons = new PigeonSystem { Hits = (_, _) => true };
        sim.Add(pigeons);
        sim.Join(Me, "a").Position = new WorldPos(PigeonSystem.Spots[0].X, PigeonSystem.Spots[0].Y);
        sim.Enqueue(new PigeonMode(Me, true));
        sim.Enqueue(new PigeonControl(Me, 0, 0, true));
        sim.Step();
        Check.Equal(10, pigeons.Of(Me)!.Score);
        for (var i = 0; i < 200 / Simulation.TickSeconds; i++) sim.Step();
        var bird = pigeons.Of(Me)!;
        Check.That(Math.Sqrt(Math.Pow(bird.X - bird.HomeX, 2) + Math.Pow(bird.Y - bird.HomeY, 2)) <= 601, "stays near");
    }

    [Test]
    public static void TheTowerEndsAfterTenRequestsAndPaysGoodCalls()
    {
        var sim = new Simulation();
        var wallet = new Wallet(0);
        var atc = new AtcSystem(0, 0, wallet);
        sim.Add(atc);
        sim.Join(Me, "a");
        sim.Enqueue(new AtcStart(Me, true));
        sim.Step();
        var answers = 0;
        while (atc.Of(Me) is { } shift && answers < 100)
        {
            sim.Enqueue(new AtcAnswer(Me, shift.Busy <= 0));
            sim.Step();
            answers++;
        }
        Check.Equal(AtcSystem.Requests, answers);
        Check.Equal(AtcSystem.Requests * AtcSystem.Pay, wallet.Money);
    }

    // the calls of the story, scene by scene: each line that comes over the phone has its recording
    [Test]
    public static void EveryStoryPhoneLineHasItsRecording()
    {
        var root = new DirectoryInfo(AppContext.BaseDirectory);
        while (root is not null && !Directory.Exists(Path.Combine(root.FullName, "data-src", "story"))) root = root.Parent;
        Check.That(root is not null, "data-src not found");
        var game = Path.Combine(root!.Parent!.FullName, "game");
        var missing = StoryContent.Load(Path.Combine(root.FullName, "data-src", "story")).Scenes
            .SelectMany(s => s.Lines.Where(l => l.Channel == "telefoon").Select(l => (s.Id, l.Clip)))
            .Where(l => l.Clip is null || !File.Exists(Path.Combine(game, l.Clip)))
            .ToList();
        Check.That(missing.Count == 0, "no recording: " + string.Join(", ", missing.Take(10)));
    }
}

using System.Text.Json;
using Gde.Core;
using Gde.Pedestrians;
using Gde.World;

namespace Gde.Tests;

public static class LifeTests
{
    private static readonly LifeContent Content = LifeContent.Load(Path.Combine(RulesSource.Godot, "data-src", "life"));

    private sealed class Wallet : IWallet
    {
        public long Total;
        public long Balance(PlayerId player) => Total;
        public void Earn(PlayerId player, long amount, TextKey reason, SimContext context) => Total += amount;
        public bool TrySpend(PlayerId player, long amount, TextKey reason, SimContext context) => false;
    }

    private static NavGraph Grid(double ox, double oy, int size = 14)
    {
        var graph = new NavGraph();
        void Both(NavNode a, NavNode b)
        {
            graph.AddEdge(a, b, 40, 8, Access.Foot);
            graph.AddEdge(b, a, 40, 8, Access.Foot);
        }
        for (var x = 0; x < size; x++)
        for (var y = 0; y < size; y++)
        {
            var a = new NavNode(ox + x * 40, oy + y * 40);
            if (x + 1 < size) Both(a, new NavNode(a.X + 40, a.Y));
            if (y + 1 < size) Both(a, new NavNode(a.X, a.Y + 40));
        }
        return graph;
    }

    private static ResidentPlaces Places(double ox, double oy)
    {
        WorldPos[] Line(double y) => [.. Enumerable.Range(0, 8).Select(i => new WorldPos(ox + 30 + i * 60, oy + y))];
        return new ResidentPlaces(Line(40), Line(360), Line(240), Line(200), Line(500), Line(420), Line(300));
    }

    private sealed record Street(Simulation Sim, PedestrianSystem Peds, PedestrianEnvironment Env, Acquaintances Known, PedestrianView[] Buffer)
    {
        public void Run(double seconds)
        {
            for (var i = 0; i < seconds * 30; i++) Sim.Step();
        }

        public PedestrianView[] Views() => Buffer.AsSpan(0, Peds.CopyTo(Buffer, Sim.TickCount)).ToArray();

        public void Move(int player, double x, double y) => Sim.Enqueue(new MoveCommand(new PlayerId(player), new WorldPos(x, y), 0));
    }

    private static Street Make(double x, double y, ulong seed = 5, int players = 1)
    {
        var sim = new Simulation(seed);
        var env = new PedestrianEnvironment();
        var known = new Acquaintances(Content);
        var peds = new PedestrianSystem(new WalkNetwork(Grid(x - 280, y - 280)), env, new PedestrianConfig { BaseCrowd = 120 });
        peds.Use(Content, Places(x - 280, y - 280), known);
        sim.Add(known);
        sim.Add(peds);
        var street = new Street(sim, peds, env, known, new PedestrianView[512]);
        for (var p = 1; p <= players; p++)
        {
            sim.Join(new PlayerId(p), $"speler{p}");
            street.Move(p, x, y);
        }
        return street;
    }

    [Test]
    public static void ContentIsComplete()
    {
        Check.Equal(72, Content.People.Length, "residents");
        Check.Equal(7, Content.Archetypes.Length, "trades");
        Check.That(Content.Talk.Length > 150, "overheard talk");
        Check.Equal(25, Content.Encounters.Length, "encounters");
        Check.Equal(32, Content.Finds.Length, "finds");
        Check.Equal(DayEvents.All.Length, DayEvents.All.Count(e => Content.Events.ContainsKey(e.Id) && Content.Places.ContainsKey(e.Place)), "events with lines and place");
        var texts = JsonSerializer.Deserialize<Dictionary<string, string>>(File.ReadAllText(Path.Combine(RulesSource.Godot, "text", "living.nl.json")))!;
        foreach (var (key, line) in JsonSerializer.Deserialize<Dictionary<string, string>>(File.ReadAllText(Path.Combine(RulesSource.Godot, "text", "acquaintances.nl.json")))!)
            texts[key] = line;
        var missing = Content.TextKeys().Where(k => !texts.ContainsKey(k.Id)).ToArray();
        Check.Equal(0, missing.Length, "missing texts " + string.Join(", ", missing.Take(3)));
    }

    [Test]
    public static void PassersByTalkPerRegionAndWeather()
    {
        var w = Make(5300, 5300);
        w.Env.Sky = SkyKind.Rain;
        var heard = new HashSet<string>();
        for (var i = 0; i < 600; i++)
        {
            w.Run(0.5);
            foreach (var v in w.Views())
                if (v.Line?.Id is { } id && id.StartsWith("living.talk.")) heard.Add(id);
        }
        Check.That(heard.Count >= 2, $"conversations heard: {heard.Count}");
        var allowed = Content.Talk.Where(t => t.Area == "stad" && (t.Wet is null || t.Wet == "regen")).SelectMany(t => t.Lines.Select(l => l.Text.Id)).ToHashSet();
        var wrong = heard.Where(h => !allowed.Contains(h)).ToArray();
        Check.Equal(0, wrong.Length, "talk of another region or weather: " + string.Join(", ", wrong.Take(3)));
    }

    [Test]
    public static void ResidentsKeepTheirDayAndAreTheSameForEveryone()
    {
        var places = Places(0, 0);
        var a = Resident.Roster(Content, places);
        var b = Resident.Roster(Content, places);
        Check.Equal(72, a.Length);
        for (var r = 0; r < a.Length; r++)
        for (var day = 0; day < 7; day++)
        {
            var blocks = a[r].Schedule(day);
            Check.That(blocks.SequenceEqual(b[r].Schedule(day)), "same roster on every machine");
            Check.Equal(6.0, blocks[0].From);
            Check.Equal(30.0, blocks[^1].To);
            for (var i = 1; i < blocks.Length; i++) Check.That(Math.Abs(blocks[i].From - blocks[i - 1].To) < 0.02, "no gap in the day");
        }
        Check.That(a.Any(r => r.Schedule(2).Any(x => x.Use == PlaceUse.Work)), "somebody works");
        Check.Equal(PlaceUse.Home, a.First(r => r.Trade.Id == "kantoor").At(3, 3).Use, "asleep at night");
    }

    [Test]
    public static void ResidentsAreKnownPerPlayerAfterAFewDays()
    {
        var w = Make(5300, 5300, players: 2);
        w.Run(20);
        var met = new List<ResidentMet>();
        var lines = new List<string>();
        var (one, two) = (new PlayerId(1), new PlayerId(2));
        foreach (var day in new[] { 1, 2, 3, 4 })
        {
            w.Env.Day = day;
            // the same resident every day, as far as the test is concerned
            for (var attempt = 0; attempt < 400 && met.Count(m => m.Player == one) < day; attempt++)
            {
                var all = w.Views().Where(v => v.Line is null).ToArray();
                var near = all[attempt % all.Length];
                // both in one tick: the greeting comes before anybody remarks on the arrival
                w.Move(1, near.X + 1, near.Y);
                w.Sim.Enqueue(new GreetCommand(one));
                w.Sim.Step();
                met.AddRange(w.Sim.LastEvents.OfType<ResidentMet>());
                w.Run(0.5);
            }
        }
        Check.That(met.Count > 0, $"a resident answered by name, about {w.Peds.ResidentsAbout} of {w.Peds.Residents.Count}");
        var resident = met[0].Resident;
        var counter = $"resident:{resident}";
        for (var day = 10; day < 13; day++) w.Known.Note(one, counter, day);
        Check.That(w.Known.Met(one, counter) >= Acquaintances.Familiar, "familiar after three days");
        Check.Equal(0, w.Known.Met(two, counter), "the other player is a stranger");
        var before = w.Known.Met(one, counter);
        w.Known.Note(one, counter, 12);
        Check.Equal(before, w.Known.Met(one, counter), "once a day");

        var copy = new Acquaintances(Content);
        copy.Load(w.Known.Save());
        Check.Equal(before, copy.Met(one, counter), "saved");
        Check.That(copy.Clerk(one, counter, 0, 80, 0) is { Id: var id } && id.StartsWith("living.clerk.regular") || before >= Acquaintances.Friend, "a regular at the counter");
        Check.That(copy.Clerk(two, counter, 0, 80, 0) is null, "no special line for a stranger");
        Check.That(copy.Clerk(two, counter, 2, 80, 0)!.Value.Id.StartsWith("living.clerk.wanted"), "wanted");
    }

    [Test]
    public static void AResidentWhoKnowsAGuestSaysTheirName()
    {
        var w = Make(5300, 5300, players: 2);
        w.Env.Second = true;
        w.Run(20);
        var (host, guest) = (new PlayerId(1), new PlayerId(2));
        for (var r = 0; r < w.Peds.Residents.Count; r++)
        for (var day = 1; day <= 20; day++)
            w.Known.Note(guest, $"resident:{r}", day);
        w.Env.Day = 30;
        var heard = new List<string>();
        for (var attempt = 0; attempt < 600 && heard.Count == 0; attempt++)
        {
            var all = w.Views().Where(v => v.Line is null).ToArray();
            var near = all[attempt % all.Length];
            w.Move(2, near.X + 1, near.Y);
            w.Sim.Enqueue(new GreetCommand(guest));
            w.Sim.Step();
            var met = w.Sim.LastEvents.OfType<ResidentMet>().Any(m => m.Player == guest);
            if (met) heard.AddRange(w.Views().Where(v => v.Line?.Id.StartsWith("acq.") == true).Select(v => v.Line!.Value.Id));
            w.Run(0.5);
        }
        Check.That(heard.Count > 0, "a friend answered");
        Check.That(heard.All(id => id.StartsWith("acq.greet.friend") || id.StartsWith("acq.group.friend") || id.StartsWith("acq.react.")),
            "as a friend: " + string.Join(", ", heard));
        Check.That(heard.All(id => !id.EndsWith(".tammo")), "this player is Tessa: " + string.Join(", ", heard));
        Check.That(Enumerable.Range(0, w.Peds.Residents.Count).All(r => w.Known.Met(host, $"resident:{r}") < 3), "the host stays a stranger");
    }

    [Test]
    public static void DayEventsAreOnByDayAndHour()
    {
        var market = DayEvents.All.First(e => e.Id == "markt");
        var tuesday = Enumerable.Range(1, 7).First(d => Rhythm.WeekdayOfDay(d) == 2);
        Check.Equal(18, DayEvents.Count(market, tuesday, 12, 0));
        Check.Equal(9, DayEvents.Count(market, tuesday, 12, 1), "half in the rain");
        Check.Equal(0, DayEvents.Count(market, tuesday + 1, 12, 0), "no market on Wednesday");
        foreach (var e in DayEvents.All)
            Check.That(Enumerable.Range(1, 30).Any(d => Enumerable.Range(0, 24).Any(h => DayEvents.Count(e, d, h + 0.2, 0) > 0)), $"{e.Id} happens");
    }

    [Test]
    public static void TheMarketFillsAndSpeaks()
    {
        var (x, y) = Content.Places["vismarkt"];
        var w = Make(x, y);
        w.Env.Day = Enumerable.Range(1, 7).First(d => Rhythm.WeekdayOfDay(d) == 2);
        w.Env.Hour = 12;
        var heard = false;
        for (var i = 0; i < 200 && !heard; i++)
        {
            w.Run(0.5);
            heard = w.Views().Any(v => v.Line?.Id.StartsWith("living.event.markt.") == true);
        }
        Check.That(heard, "somebody at the market says something");
        w.Env.Hour = 19;
        w.Run(5);
        Check.That(!w.Views().Any(v => v.Role == Role.Vignette && v.Pose == Pose.HandOver && Math.Abs(v.X - x) < 25 && Math.Abs(v.Y - y) < 25), "market packed up");
    }

    [Test]
    public static void OnlookersComeCheerAndGo()
    {
        var w = Make(5300, 5300);
        w.Run(2);
        var centre = new WorldPos(5300, 5300);
        w.Sim.Publish(new CrowdRequested("race", centre, 10, 24));
        w.Sim.Publish(new CrowdRequested("race", centre, 10, 24));
        w.Run(0.2);
        PedestrianView[] Ring() => [.. w.Views().Where(v => v.Role == Role.Vignette)];
        Check.Equal(24, Ring().Length, "one crowd of 24");
        w.Sim.Publish(new CrowdCheered("race"));
        w.Run(0.2);
        Check.That(Ring().All(v => v.Pose is Pose.Clap or Pose.HandsUp), "cheering");
        w.Sim.Publish(new CrowdDismissed("race"));
        w.Run(0.2);
        Check.Equal(0, Ring().Length, "gone");
    }

    [Test]
    public static void FindsAndEncountersArePerPlayer()
    {
        var sim = new Simulation(3);
        var wallet = new Wallet();
        var life = new RegionLifeSystem(Content, (_, _) => "hogeland", wallet);
        sim.Add(life);
        var (one, two) = (new PlayerId(1), new PlayerId(2));
        sim.Join(one, "een");
        sim.Join(two, "twee");
        var find = Content.Finds[0];
        sim.Enqueue(new MoveCommand(one, new WorldPos(find.X, find.Y), 0));
        var events = new List<IEvent>();
        void Run(int ticks, Func<int, WorldPos>? walk = null)
        {
            for (var i = 0; i < ticks; i++)
            {
                if (walk is not null) sim.Enqueue(new MoveCommand(one, walk(i), 0));
                sim.Step();
                events.AddRange(sim.LastEvents);
            }
        }
        Run(60);
        Check.Equal(1, events.OfType<RegionFound>().Count(f => f.Player == one), "found once");
        Check.Equal(0, events.OfType<RegionFound>().Count(f => f.Player == two));
        Run(30 * 400, i => new WorldPos(100000 + i * 0.1, 0));
        var met = events.OfType<EncounterMet>().ToArray();
        Check.That(met.Length > 0 && met.All(m => m.Player == one), "encounters only for who is under way");
        var allowed = Content.Encounters.Where(e => e.Region is null or "hogeland").Select(e => e.Id).ToHashSet();
        Check.That(met.All(m => allowed.Contains(m.Encounter)), "of this region");

        var copy = new RegionLifeSystem(Content, (_, _) => null, wallet);
        copy.Load(life.Save());
        Check.That(copy.Found(one).SequenceEqual([find.Id]), "saved");
    }

    [Test]
    public static void TheLivingStreetDoesNotAllocate()
    {
        var w = Make(5300, 5300);
        w.Run(60);
        var bytes = Check.Allocated(() =>
        {
            for (var i = 0; i < 1800; i++) w.Sim.Step();
        });
        Check.Equal(0L, bytes, "allocated");
    }
}

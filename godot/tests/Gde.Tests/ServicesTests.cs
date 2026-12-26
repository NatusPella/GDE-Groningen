using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Services;
using Gde.Traffic;

namespace Gde.Tests;

public static class ServicesTests
{
    private sealed class World : IServiceSurroundings
    {
        public int Day { get; set; } = 1;
        public double Hour { get; set; } = 14;
        public bool Sirens, Spots, Water, IsSwimming, IsBusy;
        public bool SirenVehicle(PlayerId player) => Sirens;
        public bool InWater(double x, double y) => Water;
        public bool Swimming(PlayerId player) => IsSwimming;
        public bool Busy(PlayerId player) => IsBusy;

        public bool TryFindSpot(SpotKind kind, WorldPos near, DeterministicRandom random, out WorldPos spot, out double angle)
        {
            (spot, angle) = (near with { X = near.X + 50 }, 0);
            return Spots;
        }
    }

    private static readonly PlayerId A = new(1), B = new(2);

    private static string Root()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null && !Directory.Exists(Path.Combine(dir.FullName, "data-src"))) dir = dir.Parent;
        return dir!.FullName;
    }

    private static ServiceCatalog Catalog() => ServiceCatalog.Load(Path.Combine(Root(), "data-src", "services"));

    private static Simulation Sim(ISystem system, ulong seed = 1, params WorldPos[] players)
    {
        var sim = new Simulation(seed);
        sim.Add(system);
        for (var i = 0; i < players.Length; i++) sim.Join(new PlayerId(i + 1), "p").Position = players[i];
        return sim;
    }

    private static List<IEvent> Run(Simulation sim, double seconds)
    {
        var events = new List<IEvent>();
        for (var i = 0; i < seconds * 30; i++)
        {
            sim.Step();
            events.AddRange(sim.LastEvents);
        }
        return events;
    }

    private static int CountKeys(IEnumerable<TextKey> keys, JsonObject texts)
    {
        var n = 0;
        foreach (var key in keys)
        {
            Check.That(texts.ContainsKey(key.Id), $"no text for {key.Id}");
            n++;
        }
        return n;
    }

    [Test]
    public static void EveryTextKeyHasDutchText()
    {
        var catalog = Catalog();
        var texts = JsonNode.Parse(File.ReadAllText(Path.Combine(Root(), "text", "services.nl.json")))!.AsObject();
        Check.Equal(13, catalog.Events.Count);
        Check.That(catalog.Scenes.Count >= 44, "scenes missing");
        CountKeys(catalog.Events.SelectMany(e => new[] { e.Name, e.Body, e.Place, e.Kind.Name }), texts);
        CountKeys(catalog.Tasks.SelectMany(t => t.Careers.Select(t.Line).Append(t.Name)), texts);
        CountKeys(catalog.Scenes.SelectMany(s => s.Roles.SelectMany(r => r.Lines).Append(s.Name)), texts);
        CountKeys(Enum.GetValues<SiteKind>().Select(EmergencyRules.SiteText), texts);
    }

    [Test]
    public static void AgendaRulesMatchTheJavaScript()
    {
        var catalog = Catalog();
        var market = catalog.Events.First(e => e.Id == "ev-markt-winsum");
        Check.That(AgendaRules.IsActive(market, market.From, 8), "open at 8");
        Check.That(!AgendaRules.IsActive(market, market.From, 16), "closed at 16");
        Check.Equal(0.0, AgendaRules.TrafficFactor(catalog, market.Where, market.From, 10));
        Check.Equal(1.0, AgendaRules.TrafficFactor(catalog, market.Where, market.From, 17));
        Check.Equal("services.date.today", AgendaRules.DateLabel(market, market.From, 7).Id);
        Check.Equal("08:00 - 16:00", AgendaRules.TimeLabel(market));
        Check.Equal(36, EventLayout.CrowdCount(market));
        Check.Equal(16, EventLayout.Props(market).Length);
        Check.Equal(EventLayout.Props(market)[3], EventLayout.Props(market)[3]);
        Check.Equal(1.15, AgendaRules.PayFactor(catalog, "landbouw", 7));
        Check.Equal(1.0, AgendaRules.PayFactor(catalog, "taxi", 1));
    }

    [Test]
    public static void AgendaClosesRoadsAndRemembersVisitsPerPlayer()
    {
        var catalog = Catalog();
        var market = catalog.Events.First(e => e.Id == "ev-markt-winsum");
        var world = new World { Day = market.From, Hour = 10 };
        var agenda = new AgendaSystem(catalog, world);
        var sim = Sim(agenda, 1, market.Where, default);
        var events = Run(sim, 4);
        Check.Equal(1, events.OfType<RoadClosureChanged>().Count(c => c.Closed));
        Check.Equal(A, events.OfType<CityEventVisited>().Single().Player);
        Check.That(agenda.Seen(A, market.Id) && !agenda.Seen(B, market.Id), "seen is per player");

        var loaded = new AgendaSystem(catalog, world);
        var copy = Sim(loaded);
        copy.Load(JsonNode.Parse(sim.Save().ToJsonString())!.AsObject());
        Check.That(loaded.Seen(A, market.Id), "seen survives a save");
        world.Hour = 17;
        Check.Equal(1, Run(copy, 2).OfType<RoadClosureChanged>().Count(c => !c.Closed), "road opens again after loading");
    }

    [Test]
    public static void AmbulanceLeavesItsPostArrivesAndReturns()
    {
        var emergency = new EmergencySystem(new World(), bases: [new(ServiceKind.Ambulance, default, 1)]) { RandomCalls = false };
        var sim = Sim(emergency, 1, new WorldPos(0, 0));
        sim.Publish(new IncidentReported(ServiceKind.Ambulance, new WorldPos(300, 0), new TextKey("services.call.medical")));
        Run(sim, 0.2);
        Check.That(emergency.Units[0].Siren, "siren on");
        var events = Run(sim, 25);
        Check.That(events.OfType<EmergencyCallEnded>().Single().Arrived, "arrived");
        Run(sim, 40);
        Check.Equal(UnitState.Waiting, emergency.Units[0].State);
        Check.Equal(1, emergency.Units.Length);
    }

    [Test]
    public static void RandomCallsComeToEveryPlayerAndAreDeterministic()
    {
        (List<EmergencyCallStarted>, EmergencySystem) Play()
        {
            var emergency = new EmergencySystem(new World());
            var sim = Sim(emergency, 7, new WorldPos(0, 0), new WorldPos(20000, 0));
            return (Run(sim, 400).OfType<EmergencyCallStarted>().ToList(), emergency);
        }
        var (first, _) = Play();
        Check.That(first.Any(c => c.Where.X < 5000) && first.Any(c => c.Where.X > 15000), "both players get calls");
        Check.That(Play().Item1.SequenceEqual(first), "not deterministic");
    }

    [Test]
    public static void ArrivalAndExpiryRules()
    {
        Check.That(EmergencyRules.Arrived(20, 0, 20), "close");
        Check.That(EmergencyRules.Arrived(70, 3, 70), "stuck near");
        Check.That(EmergencyRules.Arrived(60, 0, 50), "driving away again");
        Check.That(!EmergencyRules.Arrived(100, 10, 100), "far");
        Check.That(!EmergencyRules.Expired(130, 120, 200, 0), "grace");
        Check.That(EmergencyRules.Expired(130, 120, 200, 9), "stuck");
        var behind = new Siren(new WorldPos(-30, 0), 0, 15);
        Check.Equal(YieldKind.Aside, EmergencyRules.Yield(default, 0, [behind]));
        Check.Equal(YieldKind.Stop, EmergencyRules.Yield(default, 0, [behind with { Position = new WorldPos(-6, 0) }]));
        Check.Equal(YieldKind.None, EmergencyRules.Yield(default, 0, [behind with { Speed = 0 }]));
    }

    [Test]
    public static void SirenBelongsToTheDriver()
    {
        var world = new World { Sirens = true };
        var emergency = new EmergencySystem(world) { RandomCalls = false };
        var sim = Sim(emergency, 1, default, default);
        sim.Enqueue(new ToggleSirenCommand(A));
        Run(sim, 0.1);
        Check.That(emergency.SirenIsOn(A) && !emergency.SirenIsOn(B), "only the driver");
        Span<Siren> buffer = stackalloc Siren[8];
        Check.Equal(1, emergency.CopySirens(sim.Players, buffer));
        world.Sirens = false;
        Run(sim, 0.1);
        Check.That(!emergency.SirenIsOn(A), "off when out of the vehicle");
    }

    [Test]
    public static void QuakeRunsWaitsForAFreePlayerAndSurvivesASave()
    {
        var world = new World { IsBusy = true };
        var incidents = new IncidentSystem(Catalog(), world);
        var sim = Sim(incidents, 3, default(WorldPos));
        Check.Equal(0, Run(sim, 700).OfType<QuakeStarted>().Count(), "busy");
        world.IsBusy = false;
        var events = new List<IEvent>();
        while (!incidents.Quake.Active) events.AddRange(Run(sim, 1));
        var loaded = new IncidentSystem(Catalog(), world);
        var copy = Sim(loaded);
        copy.Load(JsonNode.Parse(sim.Save().ToJsonString())!.AsObject());
        Check.Equal(incidents.Quake, loaded.Quake);
        events.AddRange(Run(sim, 10));
        Check.Equal(1, events.OfType<QuakeNews>().Count());
        Check.That(!incidents.Quake.Active, "over");
    }

    [Test]
    public static void AlgaeFireworksAndTourists()
    {
        var day = Enumerable.Range(1, 40).First(IncidentRules.AlgaeDay);
        var world = new World { Day = day, Water = true, IsSwimming = true };
        var incidents = new IncidentSystem(Catalog(), world, [new Lake(5, 0, 0, 400, 400, 160000)]);
        var sim = Sim(incidents, 1, default, new WorldPos(9000, 0));
        sim.Find(A)!.Position = new WorldPos(9000, 0);
        sim.Step();
        var patch = incidents.Patches[0];
        sim.Find(A)!.Position = new WorldPos(patch.X, patch.Y);
        var events = Run(sim, 5);
        Check.Equal(A, events.OfType<AlgaeSwimWarning>().Single().Player);
        Check.Equal(A, events.OfType<AlgaeNews>().Single().Player);
        Check.Equal(40.0, incidents.AlgaeAt(new WorldPos(patch.X, patch.Y)).Hurt(40.5, 10));

        (world.Day, world.Hour) = (Gde.Environment.Calendar.OntzetDay, 22.5);
        Check.Equal(0.5, incidents.Fireworks.Progress);
        (world.Day, world.Hour) = (30, 12);
        Check.Equal(IncidentRules.TouristMax, incidents.TouristTarget(Gde.Services.Places.GroteMarkt));
        Check.Equal(0, incidents.TouristTarget(new WorldPos(9000, 0)));
    }

    [Test]
    public static void StreetScenesAppearSpeakAndVanish()
    {
        var world = new World { Spots = true };
        var streets = new StreetSceneSystem(Catalog(), world);
        var sim = Sim(streets, 11, default(WorldPos));
        var events = new List<IEvent>();
        for (var i = 0; i < 3600 && streets.Scenes.Length == 0; i++) events.AddRange(Run(sim, 1));
        Check.Equal(1, streets.Scenes.Length);
        var scene = streets.Scenes[0];
        Check.Equal(scene.Figures, streets.Figures(scene.Scene).Length);
        sim.Find(A)!.Position = scene.Where;
        Check.That(Run(sim, 2).OfType<StreetSceneLine>().Any(), "nobody speaks");
        sim.Find(A)!.Position = new WorldPos(5000, 0);
        world.Spots = false;
        Check.That(Run(sim, 1).OfType<StreetSceneEnded>().Single().Gone, "gone");
        Check.Equal(0, streets.Scenes.Length);
    }

    [Test]
    public static void ScenesFitTheMoment()
    {
        var world = new World { Hour = 3 };
        var catalog = Catalog();
        var streets = new StreetSceneSystem(catalog, world);
        Check.Equal(-1, streets.PickKind(default, 0.5));
        world.Hour = 14;
        for (var i = 0; i < 100; i++)
        {
            var kind = catalog.Scenes[streets.PickKind(new WorldPos(30000, 0), i / 100.0)];
            Check.That(!kind.Centre && !kind.Rain && kind.Area is null, kind.Id);
        }
    }

    [Test]
    public static void SteadyTicksDoNotAllocate()
    {
        var catalog = Catalog();
        var world = new World { Spots = true, Water = true };
        var sim = new Simulation(5);
        var emergency = new EmergencySystem(world, bases: [new(ServiceKind.Ambulance, default, 2)]) { RandomCalls = false };
        var streets = new StreetSceneSystem(catalog, world);
        sim.Add(new AgendaSystem(catalog, world));
        sim.Add(emergency);
        sim.Add(new IncidentSystem(catalog, world, [new Lake(1, 0, 0, 400, 400, 160000)]));
        sim.Add(streets);
        sim.Join(A, "a");
        sim.Join(B, "b").Position = new WorldPos(4000, 0);
        sim.Publish(new IncidentReported(ServiceKind.Ambulance, new WorldPos(900, 0), new TextKey("x")));
        Run(sim, 10);
        Check.Equal(0L, Check.Allocated(() =>
        {
            for (var i = 0; i < 90; i++) sim.Step();
        }));
    }
}

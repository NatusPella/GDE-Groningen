using System.Text.Json;
using System.Text.Json.Nodes;
using Gde.Activities;
using Gde.Core;
using Gde.Services;
using Gde.Story;

namespace Gde.Tests;

public static class StoryIssueTests
{
    private static readonly PlayerId One = new(1), Two = new(2);

    private static Dictionary<string, string> Texts(string file) => JsonSerializer.Deserialize<Dictionary<string, string>>(
        File.ReadAllText(Path.Combine(StoryRealWorldTests.Data(), "..", "text", file)))!;

    [Test]
    public static void EveryMainMissionHasItsOwnTipAfterTwoFailures()
    {
        var content = StoryContent.Load(Path.Combine(StoryRealWorldTests.Data(), "story"));
        var texts = Texts("story.tips.nl.json");
        for (var n = 1; n <= StepTips.Missions; n++)
        {
            var id = $"M{n:00}";
            Check.That(content.IndexOf(id) >= 0, "no step " + id);
            Check.That(StepTips.For(id, 1) is null, "too soon");
            Check.That(texts.ContainsKey(StepTips.For(id, 2)!.Value.Id), "no tip for " + id);
        }
        Check.That(StepTips.For("M00", 5) is null && StepTips.For("H1", 5) is null, "only the missions");
    }

    [Test]
    public static void ASideStoryHasAPlaceInTheListBeforeItHasAName()
    {
        var data = StoryRealWorldTests.Data();
        var content = StoryContent.Load(Path.Combine(data, "story"));
        var sides = SideStories.Load(data);
        var sightings = new SideSightings(sides, content);
        var side = sides.All.First(s => content.Steps[content.IndexOf(s.Id)] is { Requires.Length: 0, Start: not null });
        var follow = sides.All.First(s => content.Steps[content.IndexOf(s.Id)].Requires.Length > 0);
        var before = content.Steps[content.IndexOf(follow.Id)].Requires[0]["done:".Length..];
        var start = content.Steps[content.IndexOf(side.Id)].Start!;

        Check.That(!sightings.Known(One, side.Id, _ => false), "known too soon");
        sightings.Look(One, new WorldPos(start.X + SideSightings.Near - 1, start.Y));
        Check.That(sightings.Known(One, side.Id, _ => false), "seen from close by");
        Check.That(!sightings.Known(Two, side.Id, _ => false), "per player");
        Check.That(sightings.Known(Two, follow.Id, id => id == before), "the follow-up is called in at once");

        var again = new SideSightings(sides, content);
        again.Load(JsonNode.Parse(sightings.Save()!.ToJsonString())!);
        Check.That(again.Seen(One, side.Id), "kept");
    }

    [Test]
    public static void ALandmarkInThePictureIsFoundOnceForTheOneWhoTookIt()
    {
        Check.That(ActivitySystem.InPhoto(0, 0, 0, 1.2, 100, 10), "ahead");
        Check.That(!ActivitySystem.InPhoto(0, 0, 0, 1.2, -100, 0), "behind");
        Check.That(!ActivitySystem.InPhoto(0, 0, 0, 1.2, 200, 0), "too far");

        var bed = new ActivityBed(2);
        var target = ActivityBed.Data().Collections["herkenningspunten"].Items[0];
        var (x, y) = (target.X!.Value - 100, target.Y!.Value);
        bed.Sim.Find(One)!.Position = new WorldPos(x, y);
        bed.Sim.Enqueue(new PhotoTaken(One, x, y, 0, 1.2));
        bed.Step();
        Check.That(bed.System.HasFound(One, "herkenningspunten", target.Id), "found");
        Check.That(!bed.System.HasFound(Two, "herkenningspunten", target.Id), "per player");
        var found = bed.System.Progress(One, "herkenningspunten").Found;
        bed.Sim.Enqueue(new PhotoTaken(One, x, y, 0, 1.2));
        // a photo from far away from where you stand does not count
        bed.Sim.Enqueue(new PhotoTaken(Two, x, y, 0, 1.2));
        bed.Step();
        Check.Equal(found, bed.System.Progress(One, "herkenningspunten").Found);
        Check.That(!bed.System.HasFound(Two, "herkenningspunten", target.Id), "too far from the camera");
    }

    private sealed class Streets : IServiceSurroundings
    {
        public int Day { get; set; } = 1;
        public double Hour => 14;
        public bool SirenVehicle(PlayerId player) => false;
        public bool InWater(double x, double y) => false;

        public bool TryFindSpot(SpotKind kind, WorldPos near, DeterministicRandom random, out WorldPos spot, out double angle)
        {
            (spot, angle) = (near, 0);
            return false;
        }
    }

    private static List<IEvent> Run(Simulation sim, double seconds)
    {
        var events = new List<IEvent>();
        for (var i = 0; i <= seconds * 30; i++)
        {
            sim.Step();
            events.AddRange(sim.LastEvents);
        }
        return events;
    }

    [Test]
    public static void HelpingInAStreetSceneComesBackDaysLater()
    {
        var catalog = ServiceCatalog.Load(Path.Combine(StoryRealWorldTests.Data(), "services"));
        var texts = Texts("services.deeds.nl.json");
        foreach (var kind in StreetDeeds.Kinds)
        {
            var def = catalog.Scenes.Single(s => s.Id == kind);
            Check.That(def.Roles[0].Chance >= 1, kind + ": the figure to help must always be there");
            foreach (var part in new[] { "label", "answer.1", "answer.2", "echo.1", "echo.2" })
                Check.That(texts.ContainsKey($"services.deed.{kind}.{part}"), kind + " " + part);
            if (StreetDeeds.SideStory(kind) is not null) Check.That(texts.ContainsKey($"services.deed.{kind}.tip"), kind + " tip");
        }

        var world = new Streets();
        var streets = new StreetSceneSystem(catalog, world);
        var lekkeband = Enumerable.Range(0, catalog.Scenes.Count).First(i => catalog.Scenes[i].Id == "lekkeband");
        var sim = new Simulation(3);
        sim.Add(streets);
        sim.Add(new Puts(streets, lekkeband));
        sim.Join(One, "a");
        sim.Join(Two, "b").Position = new WorldPos(500, 500);
        var events = Run(sim, 0.1);
        var scene = streets.Scenes[0];
        var at = streets.Figures(scene.Scene)[0].Where;

        var shown = new StreetSceneSystem(catalog, world);
        shown.MirrorScene(scene.Scene, lekkeband, at, 0, [new FigureView("", at, 0, null)]);
        Check.Equal(scene.Scene, StreetDeeds.Near(shown, at, _ => false).Scene, "a guest sees the offer too");

        sim.Enqueue(new StreetHelp(Two));
        events = Run(sim, 0.1);
        Check.That(!events.OfType<StreetHelped>().Any(), "too far to help");
        sim.Find(One)!.Position = at;
        sim.Enqueue(new StreetHelp(One));
        events = Run(sim, 0.1);
        Check.Equal(One, events.OfType<StreetHelped>().Single().Player);
        Check.Equal(One, events.OfType<ReputationDeed>().Single().Player);
        sim.Enqueue(new StreetHelp(One));
        Check.That(!Run(sim, 0.1).OfType<StreetHelped>().Any(), "once");
        Check.That(!Run(sim, StreetSceneSystem.CheckSeconds).OfType<StreetEcho>().Any(), "not the same day");

        var saved = streets.Save()!.ToJsonString();
        streets.Load(JsonNode.Parse(saved)!);
        world.Day = 1 + StreetDeeds.LastDay;
        var echo = Run(sim, StreetSceneSystem.CheckSeconds).OfType<StreetEcho>().Single();
        Check.Equal(One, echo.Player);
        Check.That(texts.ContainsKey(echo.Text.Id), "no line " + echo.Text.Id);
        Check.That(!Run(sim, StreetSceneSystem.CheckSeconds).OfType<StreetEcho>().Any(), "one call");
    }

    /// <summary>Puts one scene down on the first tick.</summary>
    private sealed class Puts(StreetSceneSystem streets, int kind) : ISystem
    {
        private bool _done;
        public string Key => "test.puts";

        public void Tick(SimContext context)
        {
            if (_done) return;
            _done = true;
            streets.Start(kind, new WorldPos(0, 0), 0, new PlayerId(1), context, 0);
        }

        public System.Text.Json.Nodes.JsonNode? Save() => null;
        public void Load(System.Text.Json.Nodes.JsonNode data) { }
    }

    [Test]
    public static void TheHomeMatchFillsTheSquareEveryOtherSaturday()
    {
        Check.That(Matchday.Home(2) && !Matchday.Home(9) && Matchday.Home(16) && !Matchday.Home(3), "which Saturdays");
        Check.That(Matchday.Plan(2, 10) is null && Matchday.Plan(3, 17) is null, "nothing outside the hours");
        var before = Matchday.Plan(2, 16.5)!.Value;
        Check.That(before.Supporters > Matchday.Plan(2, 19)!.Value.Supporters, "fewer while they play");
        Check.That(before.Supporters <= Matchday.MaxSupporters && before.Flags is > 0 and <= Matchday.MaxFlags, "bounded");
    }
}

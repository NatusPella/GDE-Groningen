using System.Text.Json;
using Gde.Combat;
using Gde.Core;
using Gde.Linked.Menu;
using Gde.Police;
using Gde.Saving;
using Gde.Settings;
using Gde.Ui;

namespace Gde.Tests;

public static class MenuAidTests
{
    private static Notice Note(string key, int priority = Notice.Info) => new(new TextKey(key), Priority: priority);

    [Test]
    public static void ImportantNoticesGoFirstAndDangerCutsIn()
    {
        var queue = new NoticeQueue();
        queue.Add(Note("a"), 1);
        queue.Add(Note("tip", Notice.Tip), 1);
        queue.Add(Note("mission", Notice.Mission), 1);
        queue.Add(Note("police", Notice.Urgent), 1);
        Check.Equal("police", queue.Current!.Value.Text.Id);
        var order = new List<string>();
        while (queue.Current is { } shown)
        {
            order.Add(shown.Text.Id);
            queue.Tick(queue.Left + 0.001);
        }
        Check.Equal("police,mission,a,tip", string.Join(',', order));
    }

    [Test]
    public static void OldNoticesLapseAndTheLevelFilters()
    {
        var queue = new NoticeQueue();
        for (var i = 0; i < 6; i++) queue.Add(Note("n" + i), 200);
        for (var i = 0; i < 30; i++) queue.Tick(1);
        Check.That(queue.Current is null && queue.Log.Count == 6, "old notices stay");
        queue.Clear();
        queue.Level = NoticeLevel.Important;
        queue.Add(Note("small"), 1);
        Check.That(queue.Current is null && queue.Log.Count == 1, "filtered but not logged");
    }

    [Test]
    public static void CaptionsNameSoundsOnce()
    {
        var captions = new Captions();
        var here = new WorldPos(0, 0);
        captions.Add("siren", new WorldPos(0, 100), here, 0);
        captions.Add("siren", new WorldPos(0, 100), here, 0);
        captions.Add("stap_gras_0", null, here, 0);
        captions.Add("synth_explosion", new WorldPos(0, 500), here, 0);
        var shown = captions.Shown.Single();
        Check.Equal("ui.caption.siren", shown.Text.Id);
        Check.That(shown.Far && shown.Arrow == "↑", "ahead and far");
        Check.Equal("→", Captions.ArrowTo(-10, 0, 0));
        captions.Tick(Captions.Life + 0.1);
        Check.That(!captions.Shown.Any(), "stays");
    }

    [Test]
    public static void PracticeRoundIsDoneByDoing()
    {
        var practice = new Practice();
        practice.Start();
        void Move(double metres, bool vehicle = false, bool running = false, bool map = false, bool menu = false) =>
            practice.Update(new PracticeMoment(metres, 1, vehicle, running, map, menu), false);
        Move(0);
        Move(10);
        Move(3, running: true);
        Move(3, running: true);
        Check.Equal("kaart", practice.Current!);
        Move(0, map: true);
        Move(0, vehicle: true);
        Move(50, vehicle: true);
        Move(0);
        Move(0, menu: true);
        Check.Equal("klaar", practice.Current!);
    }

    [Test]
    public static void HintsComeOnceAfterTheQuietStart()
    {
        var seen = "";
        var hints = new Hints(() => seen, s => seen = s);
        for (var i = 0; i < 100; i++) hints.Update(1, "auto", false);
        Check.That(hints.Current is null, "too early");
        for (var i = 0; i < 100; i++) hints.Update(1, null, false);
        hints.Update(1, "boot", false);
        hints.Update(1, "boot", false);
        hints.Update(1, "boot", false);
        Check.Equal("boot", hints.Current!);
        Check.Equal("h-boot", seen);
    }

    [Test]
    public static void SearchFindsByLabelAndOtherWords()
    {
        SearchLine[] lines = [new("a", "Volledig scherm", "Instellingen"), new("b", "Geluidseffecten", "Instellingen"), new("c", "Kleurenblindmodus", "Instellingen", "daltonisme")];
        Check.Equal("c", MenuSearch.Find(lines, "daltonisme")[0].Id);
        Check.Equal("a", MenuSearch.Find(lines, "scherm vol")[0].Id);
        Check.Equal(0, MenuSearch.Find(lines, "boot").Count);
    }

    [Test]
    public static void DialectLinesGetDutchUnderThem()
    {
        var help = new DialectHelp(JsonSerializer.Deserialize<Dictionary<string, string>>(
            File.ReadAllText(Path.Combine(RulesSource.Godot, "data-src", "subtitles", "dialect.json")))!);
        Check.Equal("Beppe: Jongen, heb je al gegeten?", help.For("Beppe: Jonge, hast al iten?")!);
        Check.That(help.For("Gewoon Nederlands.") is null, "translated Dutch");
    }

    [Test]
    public static void DifficultyAndFlatAreOfTheSaveAndPerPlayer()
    {
        PlayerId me = new(1), other = new(2);
        Difficulty? world = null;
        var simulation = new Simulation();
        var profile = new ProfileSystem { World = (level, _) => world = level };
        simulation.Add(profile);
        simulation.Add(new Gde.Net.VoteSystem());
        simulation.Join(me, "a");
        simulation.Join(other, "b");
        simulation.Enqueue(new SetDifficultyCommand(me, Difficulty.Uitdagend));
        simulation.Enqueue(new SetDifficultyCommand(other, Difficulty.Ontspannen));
        simulation.Enqueue(new ChooseStartHomeCommand(me, "dak"));
        simulation.Enqueue(new ChooseStartHomeCommand(me, "hoek"));
        simulation.Step();
        // nobody decides for the group: the world stays until a vote passes
        Check.Equal(Difficulty.Standaard, world!.Value);
        Check.Equal(1.15, profile.Options(other).Income);
        Check.Equal("dak", profile.HomeOf(me));
        Check.Equal(ProfileSystem.DefaultHome, profile.HomeOf(other));
        simulation.Enqueue(new Gde.Net.ProposeGroupVoteCommand(other, ProfileSystem.Topic(Difficulty.Ontspannen)));
        for (var i = 0; i < 11 * 30; i++) simulation.Step();
        // one of two is half: that carries with the proposer
        Check.Equal(Difficulty.Ontspannen, world!.Value);
        // alone again, a choice counts at once
        simulation.Leave(other);
        simulation.Enqueue(new SetDifficultyCommand(me, Difficulty.Uitdagend));
        simulation.Step();
        Check.Equal(Difficulty.Uitdagend, world!.Value);
        var save = simulation.Save();
        var again = new ProfileSystem();
        var loaded = new Simulation();
        loaded.Add(again);
        loaded.Add(new Gde.Net.VoteSystem());
        loaded.Load(save);
        Check.Equal(Difficulty.Uitdagend, again.Chosen(me)!.Value);
        Check.Equal("dak", again.HomeOf(me));
        Check.Equal(string.Join(',', ProfileSystem.Homes), string.Join(',', NewGame.Homes));
    }

    [Test]
    public static void ExportedSaveComesBackInANewSlot()
    {
        var folder = Path.Combine(Path.GetTempPath(), "gde-export-" + Guid.NewGuid().ToString("N"));
        try
        {
            var simulation = new Simulation();
            simulation.Join(new PlayerId(1), "a");
            var saves = new SaveMenu(new SaveStore(folder), simulation, new PlayerId(1), "a");
            saves.Save(null, "Mijn spel");
            var file = Path.Combine(folder, "export.json");
            Check.That(saves.Export(1, file).Ok, "export");
            Check.That(saves.Import(File.ReadAllText(file)).Ok, "import");
            Check.Equal(2, saves.Rows().Count);
            Check.That(saves.Rows().All(r => r.Name == "Mijn spel" && r.CanLoad), "rows");
        }
        finally
        {
            if (Directory.Exists(folder)) Directory.Delete(folder, true);
        }
    }
}

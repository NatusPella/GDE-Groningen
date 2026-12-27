using System.Text.Json;
using System.Text.RegularExpressions;
using Gde.Activities;
using Gde.Atlas;
using Gde.Business;
using Gde.Combat;
using Gde.Core;
using Gde.Countryside;
using Gde.Economy;
using Gde.Football;
using Gde.Interiors;
using Gde.Linked.Audio;
using Gde.Linked.Craft;
using Gde.Linked.Multiplayer;
using Gde.Net;
using Gde.Pedestrians;
using Gde.Places;
using Gde.Police;
using Gde.Progress;
using Gde.Services;
using Gde.SideJobs;
using Gde.Story;
using Gde.Transit;
using Gde.Vehicles;
using Gde.Wardrobe;

namespace Gde.Tests;

/// <summary>Every recorded pool and effect has a caller, or stands in a list that says why not.</summary>
public static class AudioCoverageTests
{
    private static readonly PlayerId Me = new(1);
    private static readonly string Data = Path.Combine(RulesSource.Godot, "data-src", "audio");
    private static readonly string Audio = Path.Combine(RulesSource.Repo, "game", "audio");
    private static readonly string[] Jobs = ["bezorger", "taxi", "bus", "rondvaart", "fietsdepot", "verhuizing", "snackwagen"];
    private static readonly string[] Activities =
        ["carbid", "kermis", "padel", "voetbal", "penalty", "koe", "fierljep-duel", "skutsje", "hengelen", "klimtoren", "kartbaan", "ringrace", "drift-oost"];

    private static VoiceCatalog Catalog() => VoiceCatalog.Parse(File.ReadAllText(Path.Combine(Data, "voice.json")));

    // every place has a position and an answer, so no trigger is silenced by the test itself
    private sealed class Everywhere(string family, string area) : IAudioPlaces
    {
        public WorldPos? Player(PlayerId player) => new WorldPos(1, 1);
        public string? VehicleFamily(EntityId vehicle) => family;
        public WorldPos? Station(int station) => new WorldPos(1, 1);
        public WorldPos? Crossing(int crossing) => new WorldPos(1, 1);
        public WorldPos? Bridge(long bridge) => new WorldPos(1, 1);
        public WorldPos? Lock(long id) => new WorldPos(1, 1);
        public WorldPos? Aircraft(EntityId vehicle) => new WorldPos(1, 1);
        public string? AreaName(string _) => area;
    }

    private static IEnumerable<IEvent> Events(VoiceCatalog catalog)
    {
        var at = new WorldPos(1, 1);
        // only the trades the game data awards work in
        var awarded = Directory.EnumerateFiles(Path.Combine(RulesSource.Godot, "data-src"), "*.json", SearchOption.AllDirectories)
            .SelectMany(f => System.Text.RegularExpressions.Regex.Matches(File.ReadAllText(f), "\"[Tt]rade\": *\"([a-z]+)\"").Select(m => m.Groups[1].Value)).ToHashSet();
        foreach (var pool in catalog.Pools.Keys)
            if (pool.Split('.') is ["career", var trade, var level] && awarded.Contains(trade)) yield return new CareerWork(Me, trade, int.Parse(level));
        foreach (var trade in new[] { "bezorg", "taxi", "bus", "water", "handhaving", "klus" }) yield return new CareerLevelUp(Me, trade, 2, new TextKey("x"));
        var shift = 0;
        foreach (var job in Jobs)
        {
            shift++;
            yield return new JobStarted(shift, Me, job);
            yield return new JobStarted(shift, Me, job);
            yield return new SideJobRoundStarted(shift, job, 1);
            yield return new SideJobVehicleRequested(shift, Me, "bus", at);
            yield return new JobRoundCompleted(shift, 1, 1, true);
            yield return new JobRoundCompleted(shift, 1, 0, true);
            yield return new JobFailed(shift);
            yield return new VehicleImpact(default, at, 1);
            yield return new JobEnded(shift, [Me], new TextKey("x"));
        }
        foreach (var kind in Enum.GetValues<DisturbanceKind>()) yield return new PedestrianDisturbance(kind, at, 10);
        yield return new PedestrianImpact(default, 1, at);
        yield return new PedestrianImpact(default, 8, at);
        yield return new WitnessReported(Me, CrimeKind.Theft, at);
        yield return new CrimeCommitted(Me, CrimeKind.Theft, at);
        yield return new PlayerGreeted(Me, true);
        yield return new WantedChanged(Me, 2, 0);
        yield return new VehicleEntered(Me, default, 0);
        foreach (var what in new[] { "hit", "score", "keys" }) yield return new CraftNotice(Me, new TextKey("craft.pigeon." + what));
        yield return new AnimalDiscovered(Me, AnimalKind.Cow, new TextKey("x"));
        foreach (var level in Enum.GetValues<AreaLevel>()) yield return new AreaEntered(Me, level, "a");
        foreach (var id in new[] { "ev-kermis", "ev-markt", "ev-concert" }) yield return new CityEventVisited(Me, id, new TextKey("x"), new TextKey("x"));
        foreach (var activity in Activities)
        {
            yield return new ActivityStarted(Me, activity);
            foreach (var cue in new[] { "early", "late", "bang", "hit", "miss", "goal", "save", "bar", "wide", "jump", "splash", "water", "cast", "checkpoint", "splat", "shot" })
                yield return new ActivityCue(Me, activity, cue, 0);
            yield return new ActivityFinished(Me, activity, 1, 2, 1, 0, false);
            yield return new ActivityFinished(Me, activity, 1, 0, 2, 0, false);
        }
        foreach (var call in new[] { "kickoff", "goal", "save", "post", "foul", "yellow", "red", "penalty", "corner", "throw", "goalkick", "halftime", "kickoff", "fulltime" })
        foreach (var team in new[] { 0, 1 })
            yield return new ActivityCue(Me, "voetbal", "football." + call, team);
        foreach (var team in new[] { 0, 1 }) yield return new ActivityCue(Me, "padel", "point", team);
        yield return new FootballRoundPlayed(Me, 1, 2, 1, 1);
        yield return new FootballRoundPlayed(Me, 1, 1, 2, 1);
        yield return new FootballRoundPlayed(Me, 1, 1, 1, 1);
        yield return new FootballSeasonEnded(Me, 1, 1, "a", true);
        yield return new FootballSeasonEnded(Me, 1, 9, "a", false);
        yield return new FootballInjury(Me, 3);
        yield return new FootballCareerChanged(Me);
        yield return new DailyTakings(Me, new DayReport(1, 0, 0, 0, 0, 100, 0, 0, 0));
        yield return new DailyTakings(Me, new DayReport(1, 0, 0, 0, 0, 0, 0, 0, 0));
        yield return new VehicleDeliveryPaid(Me, "a");
    }

    private static HashSet<string> Triggered(VoiceCatalog catalog)
    {
        var pools = new HashSet<string>();
        var names = catalog.Pools.Keys.Select(p => p.Split('.', 2)).Where(p => p[0] is "wijk" or "village").Select(p => p[1])
            .Append("Noorderplantsoenbuurt").Append("Binnenstad").Distinct().ToList();
        var into = new List<VoiceRequest>();
        var triggers = new VoiceTriggers(Me);
        foreach (var family in new[] { "car", "boat" })
        foreach (var happened in Events(catalog))
            foreach (var name in happened is AreaEntered ? names : [""])
                triggers.For(happened, new Everywhere(family, name), into);
        foreach (var request in into)
            if (catalog.Pools.ContainsKey(request.Pool)) pools.Add(request.Pool);
        // said by their own systems, not by an event of the list above
        if (catalog.Pools.ContainsKey("hint.stage")) pools.Add("hint.stage");
        return pools;
    }

    private static bool Listed(string pool) => VoiceTriggers.Waiting.Any(w => pool == w.Pool || pool.StartsWith(w.Pool + ".", StringComparison.Ordinal));

    [Test]
    public static void EveryVoicePoolHasACallerOrAReason()
    {
        var catalog = Catalog();
        var triggered = Triggered(catalog);
        var silent = catalog.Pools.Keys.Where(p => !triggered.Contains(p) && !Listed(p) && p is not ("card.companion" or "job.rondvaart.sight")).Order().ToList();
        Check.That(silent.Count == 0, "pools without a caller: " + string.Join(", ", silent));
        var stale = VoiceTriggers.Waiting.Where(w => triggered.Any(p => p == w.Pool || p.StartsWith(w.Pool + ".", StringComparison.Ordinal))).Select(w => w.Pool).ToList();
        Check.That(stale.Count == 0, "listed as waiting but called: " + string.Join(", ", stale));
    }

    [Test]
    public static void ReachableRecordingsDoNotDrop()
    {
        var catalog = Catalog();
        var index = new VoiceIndex(Audio);
        var texts = RulesSource.Texts().GroupBy(t => t.Key).ToDictionary(g => g.Key, g => g.First().Value);
        var reached = new HashSet<string>(StringComparer.Ordinal);
        void Reach(string speaker, string text)
        {
            if (index.TryFind(speaker, text, out var recording)) reached.Add(recording.Path);
        }
        void Line(string speakers, string key)
        {
            foreach (var speaker in speakers.Split(',')) Reach(speaker, texts[key]);
        }

        // the story: its own clips, and the lines that are found by speaker and text
        foreach (var file in Directory.EnumerateFiles(Path.Combine(RulesSource.Godot, "data-src", "story"), "dialogue.*.json"))
        {
            using var json = JsonDocument.Parse(File.ReadAllText(file));
            foreach (var scene in json.RootElement.GetProperty("scenes").EnumerateArray())
            foreach (var line in scene.GetProperty("lines").EnumerateArray())
            {
                if (line.TryGetProperty("clip", out var clip) && clip.GetString() is { } path && File.Exists(Path.Combine(RulesSource.Repo, "game", path)))
                    reached.Add(path["audio/".Length..]);
                else Reach(texts[line.GetProperty("speaker").GetString()!], texts[line.GetProperty("text").GetString()!]);
            }
        }
        // the radio
        var radio = RadioData.Parse(File.ReadAllText(Path.Combine(Data, "radio.json")));
        foreach (var channel in radio.Channels)
            foreach (var line in channel.Lines) Reach(texts[channel.Speaker], texts[line]);
        foreach (var news in radio.News) Reach(texts[radio.Profiles[news.Profile].Speaker], texts["audio.news." + news.Id]);
        foreach (var spot in radio.Spots) Reach(texts[spot.Speaker], texts["audio.spot." + spot.Id]);
        using (var talk = JsonDocument.Parse(File.ReadAllText(Path.Combine(Data, "talk.json"))))
            foreach (var pool in talk.RootElement.EnumerateObject())
            foreach (var line in pool.Value.EnumerateArray())
                Reach(texts[line.GetProperty("speaker").GetString()!], texts[line.GetProperty("line").GetString()!]);
        // the catalogue
        var pools = Triggered(catalog);
        pools.Add("job.rondvaart.sight");
        // a stage hint only sounds when the port's story has its label
        var labels = Directory.EnumerateFiles(Path.Combine(RulesSource.Godot, "data-src", "story"), "act*.json")
            .SelectMany(f => System.Text.RegularExpressions.Regex.Matches(File.ReadAllText(f), "\"label\": *\"([^\"]+)\"").Select(m => m.Groups[1].Value))
            .Select(k => texts.GetValueOrDefault(k, k)).ToHashSet();
        var hinted = catalog.Hints.Where(h => labels.Contains(h.Key)).Select(h => h.Value).ToHashSet();
        foreach (var pool in pools)
            foreach (var line in catalog.Pools[pool])
                if (pool != "hint.stage" || hinted.Contains(line.T)) Line(line.W, line.T);
        // nobody tells the talk which step is next, and these challenges are not in the port
        foreach (var line in catalog.Banter.Where(x => !x.Trigger.StartsWith("story:", StringComparison.Ordinal)
                && !x.Trigger.StartsWith("after:fjord", StringComparison.Ordinal) && !x.Trigger.StartsWith("after:post-bruggen", StringComparison.Ordinal))
            .SelectMany(x => x.Lines)) Line(line.W, line.T);
        foreach (var line in catalog.Routine.Days.Concat(catalog.Routine.Flashbacks).SelectMany(f => f.Lines)) Line(line.W, line.T);
        // the tower does not hear of other traffic, a stall or the balloon chase
        foreach (var set in catalog.Atc.Where(a => !a.Key.StartsWith("route.verkeer", StringComparison.Ordinal)
                && !a.Key.StartsWith("ballonjacht", StringComparison.Ordinal) && a.Key != "nood.stall").Select(a => a.Value))
            foreach (var line in set.Lines) Line(set.Who, line);
        // the films of a first job and a new rank
        using (var moments = JsonDocument.Parse(File.ReadAllText(Path.Combine(RulesSource.Godot, "data-src", "economy", "moments.json"))))
            foreach (var moment in moments.RootElement.EnumerateObject())
            {
                var i = 0;
                foreach (var speaker in moment.Value.EnumerateArray())
                    if (texts.TryGetValue($"eco.career.{moment.Name}.{i++}", out var text)) Reach(texts[speaker.GetString()!], text);
            }

        var all = index.All.Values.Select(r => r.Path).Distinct().ToList();
        foreach (var bank in all.GroupBy(p => p.Split('/')[1]).OrderBy(g => g.Key, StringComparer.Ordinal))
            Console.WriteLine($"    voice bank {bank.Key}: {bank.Count(reached.Contains)} of {bank.Count()}");
        var total = all.Count(reached.Contains);
        Console.WriteLine($"    voice banks: {total} of {all.Count} recordings reachable");
        Check.That(total >= 11500, $"only {total} recordings reachable");
    }

    [Test]
    public static void EffectsWithoutACallerAreListed()
    {
        using var sfx = JsonDocument.Parse(File.ReadAllText(Path.Combine(Data, "sfx.json")));
        var keys = sfx.RootElement.EnumerateObject().Select(p => p.Name).ToList();
        var literals = new HashSet<string>(StringComparer.Ordinal);
        foreach (var file in Directory.EnumerateFiles(Path.Combine(RulesSource.Godot, "src"), "*.cs", SearchOption.AllDirectories))
        {
            if (file.Contains($"{Path.DirectorySeparatorChar}obj{Path.DirectorySeparatorChar}", StringComparison.Ordinal)) continue;
            foreach (System.Text.RegularExpressions.Match match in Regex.Matches(File.ReadAllText(file), "\"([a-z][a-z0-9_]+)\"")) literals.Add(match.Groups[1].Value);
        }
        // built at run time: thunder, footsteps, the clicks of the menu
        string[] built = ["donder_", "stap_", "step_", "ui_button_", "ui_slider_"];
        var silent = keys.Where(k => !literals.Contains(k) && !literals.Contains(Regex.Replace(k, "_[0-9]+$", "")) && !built.Any(k.StartsWith)).ToList();
        Console.WriteLine($"    effects: {keys.Count - silent.Count} of {keys.Count} have a caller; without: {string.Join(' ', silent)}");
        Check.That(silent.Count <= 20, $"{silent.Count} effects without a caller");
    }

    [Test]
    public static void BanterWaitsAndDoesNotRepeat()
    {
        var banter = new BanterDirector(Catalog(), new Random(1).NextDouble);
        var ride = new RideState(true, true, 10, default, 0, 12, 0, false, false);
        banter.After("job:taxi:pass");
        var said = new List<string>();
        for (var t = 0.0; t < 40; t += 0.5)
            if (banter.Update(0.5, ride, _ => 2) is { } line) said.Add(line.Line);
        Check.That(said.Count > 0 && said.Distinct().Count() == said.Count, "the talk after a taxi shift");
        Check.That(banter.Update(0.5, ride with { Together = false }, _ => 2) is null, "alone there is no talk");
    }

    [Test]
    public static void TheTowerGreetsAndKeepsItsDistance()
    {
        var catalog = Catalog();
        var tower = new TowerRadio(catalog, new Random(1).NextDouble);
        var eelde = new WorldPos(catalog.Stations["eelde"][0], catalog.Stations["eelde"][1]);
        var parked = new FlightState(FlightKind.Plane, true, 0, 0, 0, 0, eelde, 0);
        var lines = 0;
        for (var t = 0.0; t < 30; t += 0.5)
            if (tower.Update(0.5, parked, true) is { } line)
            {
                lines++;
                Check.That(catalog.Atc["eelde.klaar"].Lines.Contains(line.Line), line.Line);
            }
        Check.Equal(1, lines);
    }

    [Test]
    public static void SendersAndShownTextFindTheirRecording()
    {
        var index = new VoiceIndex(Audio);
        Check.Equal("Pakje onderweg", VoiceIndex.Spoken("KIEKDOAR: Pakje onderweg (+€45)"));
        foreach (var recording in index.All.Keys.Where(k => k.StartsWith("Kiekdoar-redactie|", StringComparison.Ordinal)).Take(3))
        {
            var text = recording[(recording.IndexOf('|') + 1)..];
            Check.That(index.TryFindMessage("Kiekdoar", "KIEKDOAR: " + text, out _), text);
        }
    }
}

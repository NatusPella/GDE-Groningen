using System.Text.Json;
using Gde.Core;
using Gde.Cutscenes;
using Gde.Story;
using Gde.Ui;

namespace Gde.Tests;

public static class TalkTests
{
    private static readonly PlayerId One = new(1), Two = new(2);

    private static readonly Lazy<TalkContent> Talk = new(() => TalkContent.Load(Path.Combine(RulesSource.Godot, "data-src", "talk")));
    private static readonly Lazy<StoryContent> Story = new(() => StoryContent.Load(Path.Combine(RulesSource.Godot, "data-src", "story")));

    private static Dictionary<string, string> Table(string name) =>
        JsonSerializer.Deserialize<Dictionary<string, string>>(File.ReadAllText(Path.Combine(RulesSource.Godot, "text", name)))!;

    private static IEnumerable<string> BriefTexts(MissionBrief m) => m.Stages
        .SelectMany(s => new[] { s.Say, s.SayHijacked, s.Goal, s.Pressure, s.Outcome, s.Hint, s.Help, s.FarHint, s.Warn, s.Hit, s.Close, s.Lost }
            .Concat(s.Ticks).Concat(s.Beats.Select(b => b.Text)).Concat(s.Extra.Values))
        .Concat(m.Moments.SelectMany(x => new[] { x.Speaker, x.Text }))
        .Concat(m.Intro).Concat(m.Aftermath).Append(m.Say).Append(m.Outro).Append(m.HandBack)
        .Concat(m.Verdict is { } v ? [v.Speaker, v.Text] : [])
        .Concat(m.Rows.SelectMany(r => new[] { r.Label, r.Text }))
        .OfType<string>();

    [Test]
    public static void TalkEveryTextAndRecordingExists()
    {
        var texts = Table("talk.nl.json").Concat(Table("barks.nl.json")).Concat(Table("story.nl.json")).ToDictionary();
        var talk = Talk.Value;
        var lines = talk.Banter.Exchanges.SelectMany(e => e.Lines).Concat(talk.Banter.Reactions.Values.SelectMany(l => l))
            .Concat(talk.Banks.Values.SelectMany(l => l)).ToArray();
        var keys = talk.Missions.Values.SelectMany(BriefTexts)
            .Concat(lines.SelectMany(l => new[] { l.Text, l.Speaker }).OfType<string>())
            .Concat(talk.Diary.Clues.SelectMany(c => new[] { c.Title, c.Text }))
            .Concat(talk.Diary.Parts.SelectMany(p => new[] { p.Title, p.Date, p.Why }.Concat(p.Recap.Select(r => r.Text))).OfType<string>())
            .Concat(talk.Diary.Characters.SelectMany(c => new[] { c.Name, c.Role, c.Bio, c.Quote, c.Relation }.Concat(c.Speakers)
                .Concat(c.Grows.Select(g => g.Text)).Concat(c.Facts.SelectMany(f => new[] { f.Label, f.Text }))).OfType<string>());
        var missing = keys.Where(k => !texts.ContainsKey(k)).Distinct().ToArray();
        Check.That(missing.Length == 0, "missing texts: " + string.Join(", ", missing.Take(10)));

        var game = Path.Combine(RulesSource.Godot, "..", "game");
        var silent = lines.SelectMany(l => new[] { l.Clip, l.ClipTessa }).OfType<string>().Where(c => !File.Exists(Path.Combine(game, c))).ToArray();
        Check.That(silent.Length == 0, "missing recordings: " + string.Join(", ", silent.Take(5)));
    }

    [Test]
    public static void TalkIsAllThereAndFitsTheStory()
    {
        var talk = Talk.Value;
        var stages = talk.Missions.Values.SelectMany(m => m.Stages).ToArray();
        Check.That(stages.Count(s => s.Say is not null) >= 109, "instructions");
        Check.That(stages.Count(s => s.Goal is not null) >= 67 && stages.Count(s => s.Outcome is not null) >= 37, "cards");
        Check.Equal(83, talk.Diary.Clues.Length, "clues");
        Check.That(talk.Diary.Characters.Length >= 26, "characters");
        Check.That(talk.Banter.Exchanges.Length >= 101, "banter");
        Check.That(talk.Banks.Values.Sum(b => b.Length) >= 4500, "lines");
        foreach (var (id, mission) in talk.Missions)
        {
            var at = Story.Value.IndexOf(id);
            Check.That(at >= 0, "unknown mission " + id);
            foreach (var stage in mission.Stages) Check.That(stage.Stage < Story.Value.Steps[at].Stages.Length, $"{id} stage {stage.Stage}");
        }
        foreach (var clue in talk.Diary.Clues) Check.That(Story.Value.IndexOf(clue.Step) >= 0, "clue of unknown step " + clue.Step);
    }

    [Test]
    public static void TalkDiaryNeverRunsAhead()
    {
        var diary = Talk.Value.Diary;
        var start = Diary.Known(diary, Story.Value, _ => false);
        Check.That(start.Count > 0 && start.All(c => c.Always), "only the duo before the story");
        Check.Equal(0, Diary.Clues(diary, _ => false).Count());
        var all = Diary.Known(diary, Story.Value, _ => true);
        Check.That(all.Count > start.Count, "people are met along the way");
        Check.That(all.All(c => Diary.Facts(c, _ => true).Count() >= Diary.Facts(c, _ => false).Count()), "facts only grow");
    }

    // never the dice of the talk about nothing
    private sealed class NoSmallTalk : Random
    {
        public override double NextDouble() => 1;
    }

    private static List<SpokenLine> Ride(Banter banter, double seconds, BanterInput input)
    {
        var said = new List<SpokenLine>();
        for (var t = 0.0; t < seconds; t += 0.25) banter.Tick(input, 0.25, said.Add);
        return said;
    }

    private static BanterInput Driving => new() { Together = true, Speed = 10 };

    [Test]
    public static void ALongRideHasAShorterPauseBetweenTalks()
    {
        var places = Talk.Value.Banter.Exchanges.Where(e => e.Trigger.StartsWith("place:"))
            .Select(e => e.Trigger[6..]).Distinct()
            .Where(p => new Banter(Talk.Value, One, _ => true, [], () => 1000, new Random(1)).Eligible("place:" + p).Any()).Take(2).ToArray();
        int Second(bool far)
        {
            var banter = new Banter(Talk.Value, One, _ => true, [], () => 1000, new NoSmallTalk());
            var on = new BanterInput { Together = true, Speed = 10, Long = far };
            // the first talk about a place comes after the long pause, on any ride
            Ride(banter, 160, on);
            banter.Near(places[0]);
            Ride(banter, 2, on);
            while (banter.Talking) Ride(banter, 1, on);
            Ride(banter, 70, on);
            banter.Near(places[1]);
            return Ride(banter, 2, on).Count;
        }

        Check.That(Second(true) > 0, $"a long ride talks again after seventy seconds ({string.Join(" ", places)})");
        Check.Equal(0, Second(false));
    }

    [Test]
    public static void TalkBanterFollowsAMissionAndStopsAtACrash()
    {
        var heard = new Dictionary<string, double>();
        var banter = new Banter(Talk.Value, One, _ => true, heard, () => 1000, new Random(1));
        var exchange = Talk.Value.Banter.Exchanges.First(e => e.Trigger.StartsWith("after:") && e.Needs.Length == 0 && e.Until.Length == 0);
        banter.After(exchange.Trigger["after:".Length..]);
        Check.Equal(0, Ride(banter, 5, Driving).Count, "not at once");
        var first = Ride(banter, 10, Driving);
        Check.That(first.Count > 0 && first[0].Player == One && first[0].Kind == SpokenKind.Banter, "talks after the mission");
        var said = new List<SpokenLine>();
        banter.Tick(Driving with { Crashed = true }, 0.25, said.Add);
        Check.That(said.Count == 1 && banter.Talking, "a crash cuts it off with a reaction");
        Check.That(heard.Count == 1, "heard is remembered");
    }

    [Test]
    public static void TalkBanterIsSilentAloneAndBusy()
    {
        var banter = new Banter(Talk.Value, Two, _ => false, [], () => 1000, new Random(1));
        banter.Situation("night");
        Check.Equal(0, Ride(banter, 400, Driving with { Together = false }).Count);
        Check.Equal(0, Ride(banter, 400, Driving with { Busy = true }).Count);
        Check.Equal(0, Ride(banter, 400, Driving with { Stars = 1 }).Count);
    }

    [Test]
    public static void TalkBriefingSpeaksAsTheMissionGoes()
    {
        var content = Story.Value;
        var sim = new Simulation();
        var story = new StorySystem(content, new NoWallet(), new AllFacts());
        sim.Add(story);
        sim.Join(One, "een");
        sim.Step();
        var at = content.IndexOf("M02");
        foreach (var step in content.Steps.Take(at)) story.MarkDone(One, step.Id);
        sim.Step();
        var start = content.Steps[at].Start!;
        sim.Enqueue(new MoveCommand(One, new WorldPos(start.X, start.Y), 0));
        sim.Step();
        sim.Enqueue(new StartMission(One, "M02"));
        sim.Step();
        var run = story.MissionOf(One)!;
        var briefer = new MissionBriefer(Talk.Value, One);
        var said = new List<SpokenLine>();
        briefer.Tick(run, 0.1, said.Add);
        sim.Enqueue(new SceneFinished(One, run.Playing[^1]));
        sim.Step();
        sim.Step();
        briefer.Tick(run, 0.1, said.Add);
        var stage = Talk.Value.Missions["M02"].Stage(run.Stage)!;
        Check.That(said.Any(l => l.Text.Id == stage.Say), "the instruction of the stage");
        said.Clear();
        briefer.On(new StepCompleted(Two, "M02", 0), said.Add);
        Check.Equal(0, said.Count, "not for another player");
        briefer.On(new StepCompleted(One, "M02", 0), said.Add);
        Check.That(said.Any(l => l.Speaker is not null), "the verdict");
    }

    [Test]
    public static void TalkContextDoesNotRepeatAndPicksTheVoice()
    {
        var context = new ContextTalk(Talk.Value, One, () => true, new Random(3));
        var said = new List<SpokenLine>();
        for (var i = 0; i < 10; i++) Check.That(context.Say("loopbaanbarks.barks.trein.1", said.Add), "bank");
        Check.Equal(10, said.Select(l => l.Text.Id).Distinct().Count());
        Check.That(said.All(l => l.Clip?.Contains("/anita/", StringComparison.OrdinalIgnoreCase) != false), "her own voice");
        Check.That(!context.Say("no.such.bank", said.Add), "unknown bank");
    }

    [Test]
    public static void TalkHudShowsAnswersAndClosingTexts()
    {
        var model = new HudModel(One) { DoneText = step => step == "M02" ? new TextKey("done.M02") : null };
        model.On(
        [
            new ChoiceMade(Two, new TextKey("not.mine")), new ChoiceMade(One, new TextKey("reply")), new StepCompleted(One, "M02", 5),
            new SpokenLine(One, null, new TextKey("subtitle.only"), null, 2, SpokenKind.Banter),
        ], _ => 20);
        var shown = model.Notices.Log.Select(n => n.Notice.Text.Id).ToArray();
        Check.That(shown.SequenceEqual(["reply", "ui.notice.step_done", "done.M02"]), string.Join(",", shown));
    }

    [Test]
    public static void TalkEveryFilmPropAndSetHasAShape()
    {
        var bare = new SortedSet<string>();
        foreach (var file in Directory.GetFiles(Path.Combine(RulesSource.Godot, "data-src", "cutscenes"), "cutscenes.act*.json"))
        {
            using var json = JsonDocument.Parse(File.ReadAllText(file));
            foreach (var film in json.RootElement.GetProperty("cutscenes").EnumerateArray())
            {
                if (film.TryGetProperty("props", out var props))
                    foreach (var prop in props.EnumerateArray())
                        if (PropShapes.Of(prop.GetProperty("kind").GetString()!) is not { Length: > 0 }) bare.Add(prop.GetProperty("kind").GetString()!);
                if (film.TryGetProperty("set", out var set) && set.GetString() is { } name && name != "oudwoude" /* built by the film view itself */ && PropShapes.Set(name).Fixtures.Length == 0) bare.Add("set " + name);
            }
        }
        Check.That(bare.Count == 0, "no shape: " + string.Join(", ", bare));
    }

    private sealed class NoWallet : IWallet
    {
        public long Balance(PlayerId player) => 0;
        public void Earn(PlayerId player, long amount, TextKey reason, SimContext context) { }
        public bool TrySpend(PlayerId player, long amount, TextKey reason, SimContext context) => true;
    }

    private sealed class AllFacts : IStoryFacts
    {
        public bool Has(PlayerId player, string fact) => fact != "wanted";
    }
}

using System.Text.Json;
using System.Text.Json.Serialization;
using Gde.Core;

namespace Gde.Story;

public enum StepKind { Activity, Mission }

public enum StageKind { Scene, Goto, Hold, Signal, Choice, Route, Pay }

/// <summary>Until when a player who was not asked in time may still join a mission.</summary>
public enum LateJoin { Open, Window }

public enum CueWhen { Start, After }

/// <summary>What a member has to be doing for a goto, hold or route to count (game/js/missions.js modeOk).</summary>
public enum StageMode { Any, Foot, Vehicle, Boat, Bike }

/// <summary>A car that follows the players along their own trail and ends the mission when it stays on them (missions.js updatePursuer).</summary>
public sealed record PursuerDef(double Behind, double Cruise, double Caught, double CaughtFor, double Shake);

/// <summary>A searchlight that sweeps between two angles; who stays in it is seen (game/js/searchlightlogic.js).</summary>
public sealed record LightDef(double X, double Y, double From, double To, double Speed, double Range, double Half, double Rate, double CrouchRate, double Decay);

/// <summary>Shells around the stage's spot that knock players on foot down and cost held time (missions.js updateFireworks).</summary>
public sealed record FireworksDef(double EveryMin, double EveryMax, double Hit, double Cost);

/// <summary>Guards and cameras along the way from the previous stage to this one (game/js/heist.js guardRoute).</summary>
public sealed record WatchDef(int Guards, int Cameras);

/// <summary>Fragile cargo in the mission vehicle from stage <see cref="From"/> on (game/js/missions.js updateEggs).</summary>
public sealed record EggsDef(int From, int Count, double FailAt, double RoughSpeed, double RoughPer);

public sealed record CardDef(string? Goal = null, string? Pressure = null, string? Outcome = null);

/// <summary>Medal times of a mission (game/js/achievements.js MISSION_GOALS) and its extra goal.</summary>
public sealed record MedalDef(string Record, double Gold, double Silver, int Wanted);

public sealed record AreaDef(double X, double Y, double Radius)
{
    public bool Contains(WorldPos p) => (p.X - X) * (p.X - X) + (p.Y - Y) * (p.Y - Y) <= Radius * Radius;
}

public sealed record PointDef(double X, double Y);

/// <summary><see cref="Tag"/> is remembered for the rest of the mission; <see cref="Wrong"/> counts towards the stage's CountTag.</summary>
public sealed record OptionDef(string Label, string Reply, string? Tag = null, bool Wrong = false);

/// <summary>A <see cref="StorySignal"/> that fails the running mission.</summary>
public sealed record FailDef(string Signal, string Reason);

/// <summary>Played instead of the stage's scenes when the mission run has the tag.</summary>
public sealed record TagScene(string Tag, string Scene);

/// <summary>A countdown from stage <see cref="From"/> until stage <see cref="Until"/> is done, extended once by <see cref="Extra"/>.</summary>
public sealed record WindowDef(int From, int Until, double Seconds, double Extra, string Extend, string Reason);

public sealed record StageDef
{
    public required StageKind Kind { get; init; }
    public string? Label { get; init; }
    /// <summary>Scene stages: the scenes that must be watched (or skipped) by everyone taking part.</summary>
    public string[] Scenes { get; init; } = [];
    /// <summary>
    /// Scene stages: how long the stage waits for the watchers at least. A film runs longer than its lines, and it
    /// waits for the world and the menu; without this the stage moved on while it still played.
    /// </summary>
    public double Patience { get; init; }
    /// <summary>
    /// Goto stages: who already stands at the goal when the stage starts has to leave it first, or wait this many
    /// seconds, so that steps at one spot do not complete back to back.
    /// </summary>
    public double Breather { get; init; }
    /// <summary>Scenes played on entering the stage, without blocking it.</summary>
    public string[] Cues { get; init; } = [];
    public AreaDef? At { get; init; }
    public double Seconds { get; init; }
    public string? Signal { get; init; }
    public int Count { get; init; }
    public bool Distinct { get; init; }
    public string? Question { get; init; }
    public OptionDef[] Options { get; init; } = [];
    public PointDef[] Points { get; init; } = [];
    public double Radius { get; init; }
    public double BonusSeconds { get; init; }
    /// <summary>The clock of the mission stands still for this long after the stage starts: a film of it plays.</summary>
    public double ClockHold { get; init; }
    public long Amount { get; init; }
    public string? Reason { get; init; }
    /// <summary>The stage is skipped unless the run has this tag (<see cref="UnlessTag"/>: if it has it).</summary>
    public string? IfTag { get; init; }
    public string? UnlessTag { get; init; }
    public TagScene[] ScenesByTag { get; init; } = [];
    public string? CountTag { get; init; }
    /// <summary>Seconds to finish this stage; 0 means no limit.</summary>
    public double TimeLimit { get; init; }
    public string? TimeUp { get; init; }
    /// <summary>Wanted level the mission gives everyone on entering; <see cref="Calm"/> clears it.</summary>
    public int Stars { get; init; }
    public bool Calm { get; init; }
    /// <summary>The stage only completes while no member has this <see cref="IStoryFacts"/> fact.</summary>
    public string? NoFact { get; init; }
    public FailDef[] Fails { get; init; } = [];
    public StageMode Mode { get; init; }
    /// <summary>Above 0: that many seconds (nearly) standing still at the goal.</summary>
    public double Stop { get; init; }
    /// <summary>Stages with the same name in a row are posts that a group mans at the same time, each their own (samenposten.js).</summary>
    public string? Posts { get; init; }
    /// <summary>The hour the story sets on entering, when everybody in the session is on the mission.</summary>
    public double? Clock { get; init; }
    /// <summary><see cref="Clock"/> only while it is still day.</summary>
    public bool ClockIfDay { get; init; }
    public PursuerDef? Pursuer { get; init; }
    public LightDef? Light { get; init; }
    public FireworksDef? Fireworks { get; init; }
    public WatchDef? Watch { get; init; }
    /// <summary>What to do, said on entering the stage (the missions' <c>say</c> lines).</summary>
    public string? Say { get; init; }
    /// <summary>Said instead of <see cref="Say"/> when the chased vehicle was taken over.</summary>
    public string? SayHijacked { get; init; }
    /// <summary>The car sinks here: it loses speed near the goal, and all the time during a hold.</summary>
    public bool Mud { get; init; }
    /// <summary>Lines that tell how far a hold is, at each third.</summary>
    public string[] Ticks { get; init; } = [];
    /// <summary>The explanation card: the goal, what presses and what happens when it goes wrong.</summary>
    public CardDef? Card { get; init; }
    /// <summary>Shown when a shell hits.</summary>
    public string? HitText { get; init; }
}

public sealed record CueDef(CueWhen When, string Scene);

public sealed record MessageDef(CueWhen When, string From, string Text);

public sealed record StepDef
{
    public required string Id { get; init; }
    /// <summary>Place in the story; the act files are merged on it, so a missing act leaves no hole.</summary>
    public int Order { get; init; } = int.MaxValue;
    /// <summary>The act whose file holds the step; 0 for steps made in code.</summary>
    public int Act { get; init; }
    public required StepKind Kind { get; init; }
    public required string Title { get; init; }
    public string? Lead { get; init; }
    public string? LeadSpeaker { get; init; }
    public string? Done { get; init; }
    /// <summary>A side chain: the story walks past it unless the player picks it.</summary>
    public bool Optional { get; init; }
    /// <summary>A side mission: outside the story line, open to whoever stands at its start and has not done it.</summary>
    public bool Side { get; init; }
    /// <summary>False: not converted yet. The story stops here.</summary>
    public bool Built { get; init; } = true;
    public long Reward { get; init; }
    public long MinReward { get; init; }
    public AreaDef? Start { get; init; }
    public double TimeLimit { get; init; }
    public string? TimeUp { get; init; }
    public FailDef[] Fails { get; init; } = [];
    public WindowDef? Window { get; init; }
    public LateJoin LateJoin { get; init; }
    public bool Checkpoints { get; init; } = true;
    /// <summary>Said when the mission vehicle is handed back after the mission.</summary>
    public string? HandBack { get; init; }
    public EggsDef? Eggs { get; init; }
    public MedalDef? Medal { get; init; }
    public string[] Requires { get; init; } = [];
    /// <summary>Euro taken off the reward per point of "damage" reported during the mission (at most 75%).</summary>
    public double DamageFine { get; init; }
    public StageDef[] Stages { get; init; } = [];
    public string[] Outro { get; init; } = [];
    public CueDef[] Cues { get; init; } = [];
    public MessageDef[] Messages { get; init; } = [];
}

/// <summary>One spoken or shown line. <see cref="Clip"/> is relative to game/, null when there is no recording.</summary>
public sealed record LineDef(string Speaker, string Text, string Channel, string? Clip, double Seconds)
{
    /// <summary>See <see cref="DialogueForm"/>; zero means not set.</summary>
    public double Cut { get; init; }
    public double Pause { get; init; }
    public double Overlap { get; init; }
    /// <summary>The silence before this line (<see cref="TalkTiming"/>), negative to talk into the one before; absent: natural.</summary>
    public double? Gap { get; init; }
}

public sealed record SceneDef(string Id, LineDef[] Lines)
{
    [JsonIgnore]
    public double Seconds => Lines.Sum(l => l.Seconds);
}

/// <summary>A line that lives the mission up (missionbeats.js, akte34_beats.js): at a stage, after a number of checkpoints
/// or so long after the start, then <see cref="Delay"/> seconds later. It changes nothing.</summary>
public sealed record MissionBeatDef(string Text, int? Stage = null, int Count = 0, double Time = 0, double Delay = 0);

public sealed class StoryContent
{
    private sealed record ActFile(int Format, int Act, StepDef[] Steps);
    private sealed record DialogueFile(int Format, SceneDef[] Scenes);

    private static readonly JsonSerializerOptions Json = new()
    {
        PropertyNameCaseInsensitive = true,
        UnmappedMemberHandling = JsonUnmappedMemberHandling.Disallow,
        Converters = { new JsonStringEnumConverter(JsonNamingPolicy.CamelCase, allowIntegerValues: false) },
    };

    private readonly Dictionary<string, int> _steps = [];
    private readonly Dictionary<string, SceneDef> _scenes = [];

    public StepDef[] Steps { get; }
    public IReadOnlyDictionary<string, MissionBeatDef[]> Beats { get; init; } = new Dictionary<string, MissionBeatDef[]>();
    public IReadOnlyCollection<SceneDef> Scenes => _scenes.Values;
    public StoryLayers Layers { get; init; } = StoryLayers.None;

    public StoryContent(IEnumerable<StepDef> steps, IEnumerable<SceneDef> scenes)
    {
        Steps = steps.ToArray();
        for (var i = 0; i < Steps.Length; i++)
            if (!_steps.TryAdd(Steps[i].Id, i)) throw new InvalidDataException($"duplicate step {Steps[i].Id}");
        foreach (var s in scenes)
            if (!_scenes.TryAdd(s.Id, s)) throw new InvalidDataException($"duplicate scene {s.Id}");
    }

    public int IndexOf(string step) => _steps.TryGetValue(step, out var i) ? i : -1;
    public SceneDef? Scene(string id) => _scenes.GetValueOrDefault(id);

    public static StoryContent Parse(params (string Act, string Dialogue)[] acts)
    {
        var steps = new List<StepDef>();
        var scenes = new Dictionary<string, SceneDef>();
        foreach (var (actJson, dialogueJson) in acts)
        {
            var act = JsonSerializer.Deserialize<ActFile>(actJson, Json) ?? throw new InvalidDataException("empty act file");
            var dialogue = JsonSerializer.Deserialize<DialogueFile>(dialogueJson, Json) ?? throw new InvalidDataException("empty dialogue file");
            if (act.Format != 1 || dialogue.Format != 1) throw new InvalidDataException("unknown story format");
            steps.AddRange(act.Steps.Select(s => s with { Act = act.Act }));
            // two acts may bring the same scene (a radio spot, a bridge): the first one counts
            foreach (var scene in dialogue.Scenes) scenes.TryAdd(scene.Id, scene);
        }
        // stable: steps without an order keep the order of their files, after the rest
        return new StoryContent(steps.OrderBy(s => s.Order), scenes.Values);
    }

    /// <summary>Every act in the directory (actN.json with dialogue.actN.json), with the actions on arrival.</summary>
    public static StoryContent Load(string directory)
    {
        var content = Parse(Directory.GetFiles(directory, "act*.json")
            .Order(StringComparer.Ordinal)
            .Select(file => (File.ReadAllText(file), File.ReadAllText(Path.Combine(directory, "dialogue." + Path.GetFileName(file)))))
            .ToArray());
        var beats = Path.Combine(directory, "beats.json");
        if (File.Exists(beats))
            content = new StoryContent(content.Steps, content.Scenes)
            {
                Beats = JsonSerializer.Deserialize<Dictionary<string, MissionBeatDef[]>>(File.ReadAllText(beats), Json)!,
            };
        var arrivals = Path.Combine(directory, "arrivals.json");
        if (File.Exists(arrivals)) content.AddArrivalActs(File.ReadAllText(arrivals));
        var layered = Path.Combine(directory, "layers.json");
        if (!File.Exists(layered)) return content;
        var layers = StoryLayers.Parse(File.ReadAllText(layered));
        return new StoryContent(content.Steps, content.Scenes.Concat(layers.Scenes)) { Beats = content.Beats, Layers = layers };
    }

    private sealed record ArrivalAct(string Step, double Seconds, string Label, string Done);
    private sealed record ArrivalFile(int Format, double Radius, ArrivalAct[] Acts);

    /// <summary>
    /// A travel step ends with something small the player does on the spot (game/js/reishandeling.js): after the
    /// arrival and the talk, stay there on foot until the bar is full.
    /// </summary>
    private void AddArrivalActs(string json)
    {
        var file = JsonSerializer.Deserialize<ArrivalFile>(json, Json) ?? throw new InvalidDataException("empty arrivals file");
        foreach (var act in file.Acts)
        {
            if (IndexOf(act.Step) is not (var i and >= 0)) continue;
            var at = Steps[i].Stages.LastOrDefault(s => s.Kind == StageKind.Goto)?.At
                ?? throw new InvalidDataException($"{act.Step}: an arrival action needs a place");
            Steps[i] = Steps[i] with
            {
                Stages = [.. Steps[i].Stages, new StageDef
                {
                    Kind = StageKind.Hold, At = at with { Radius = file.Radius }, Seconds = act.Seconds,
                    Label = act.Label, Reason = act.Done, NoFact = StoryFacts.Driving,
                }],
            };
        }
    }

    /// <summary>Every problem in the data; empty when it can be played. Pass the text table to check the keys too.</summary>
    public List<string> Validate(IReadOnlyDictionary<string, string>? texts = null)
    {
        var errors = new List<string>();
        void Text(string where, string? key)
        {
            if (key is not null && texts is not null && !texts.ContainsKey(key)) errors.Add($"{where}: missing text {key}");
        }
        void Refs(string where, IEnumerable<string> scenes)
        {
            foreach (var id in scenes)
                if (!_scenes.ContainsKey(id)) errors.Add($"{where}: unknown scene {id}");
        }

        foreach (var step in Steps)
        {
            var id = step.Id;
            void Need(bool ok, string problem)
            {
                if (!ok) errors.Add($"{id}: {problem}");
            }
            Text(id, step.Title);
            Text(id, step.Lead);
            Text(id, step.LeadSpeaker);
            Text(id, step.Done);
            foreach (var m in step.Messages) { Text(id, m.From); Text(id, m.Text); }
            Refs(id, step.Outro);
            Text(id, step.TimeUp);
            Text(id, step.HandBack);
            foreach (var f in step.Fails) Text(id, f.Reason);
            if (step.Window is { } w)
            {
                Text(id, w.Extend);
                Text(id, w.Reason);
                Need(w.From >= 0 && w.From <= w.Until && w.Until < step.Stages.Length && w.Seconds > 0, "window out of range");
            }
            Refs(id, step.Cues.Select(c => c.Scene));
            Need(step.Reward >= 0 && step.MinReward >= 0 && step.MinReward <= step.Reward, "reward out of range");
            if (!step.Built) continue;
            Need(step.Stages.Length > 0, "no stages");
            Need(step.Kind != StepKind.Mission || step.Start is { Radius: > 0 }, "mission without start");
            for (var i = 0; i < step.Stages.Length; i++)
            {
                var stage = step.Stages[i];
                var where = $"{id} stage {i}";
                Text(where, stage.Label);
                Text(where, stage.Question);
                Text(where, stage.Reason);
                foreach (var o in stage.Options) { Text(where, o.Label); Text(where, o.Reply); }
                Refs(where, stage.Scenes);
                Refs(where, stage.Cues);
                Refs(where, stage.ScenesByTag.Select(c => c.Scene));
                Text(where, stage.TimeUp);
                Text(where, stage.HitText);
                Text(where, stage.Say);
                Text(where, stage.SayHijacked);
                foreach (var tick in stage.Ticks) Text(where, tick);
                if (stage.Card is { } card) { Text(where, card.Goal); Text(where, card.Pressure); Text(where, card.Outcome); }
                Need(stage.Fireworks is null || stage.Kind == StageKind.Hold, "fireworks outside a hold stage");
                foreach (var f in stage.Fails) Text(where, f.Reason);
                var complete = stage.Kind switch
                {
                    StageKind.Scene => stage.Scenes.Length > 0,
                    StageKind.Goto => stage.At is { Radius: > 0 },
                    StageKind.Hold => stage.At is { Radius: > 0 } && stage.Seconds > 0,
                    StageKind.Signal => !string.IsNullOrEmpty(stage.Signal) && stage.Count > 0,
                    StageKind.Choice => stage.Question is not null && stage.Options.Length > 1,
                    StageKind.Route => stage.Points.Length > 0 && stage.Radius > 0,
                    StageKind.Pay => stage.Amount > 0 && stage.Reason is not null,
                    _ => false,
                };
                Need(complete, $"stage {i} ({stage.Kind}) is incomplete");
            }
        }
        foreach (var (id, beats) in Beats)
        {
            if (IndexOf(id) < 0) errors.Add($"beats: unknown step {id}");
            foreach (var beat in beats) Text(id, beat.Text);
        }
        foreach (var scene in Scenes)
            foreach (var line in scene.Lines)
            {
                Text(scene.Id, line.Speaker);
                Text(scene.Id, line.Text);
                if (line.Seconds <= 0) errors.Add($"{scene.Id}: line without duration");
            }
        return errors;
    }
}

using System.Text.Json;
using System.Text.Json.Serialization;

namespace Gde.Story;

public enum TaskKind
{
    /// <summary>Get into the mission vehicle.</summary>
    Board,
    /// <summary>Press <see cref="StoryAct"/> at a spot, on the beat when the task has speeds.</summary>
    Act,
    /// <summary>Be at a spot (with an aircraft: fly past it).</summary>
    Touch,
    /// <summary>Catch, escort or outrun a target that moves along a path.</summary>
    Follow,
    /// <summary>Put the aircraft down at a spot, after flying.</summary>
    Land,
    /// <summary>Every take-off with a landing counts.</summary>
    Flight,
    /// <summary>Drive the standing train along the path to the next platform, with gas and brake.</summary>
    Rail,
    /// <summary>Side missions: a press per round, or lines spread over a hold.</summary>
    Rounds, Ticks,
    /// <summary>Something inside a building of a kind (see <see cref="BuildingVisit"/>).</summary>
    Visit,
}

/// <summary><see cref="High"/> above 0: a gate in the air, flown through between Low and High metres above the ground.</summary>
public sealed record TaskSpot(double X, double Y, double Radius, string? Id = null, double Low = 0, double High = 0);

/// <summary>A vehicle the story puts in the world. Without a position: where the chase ended, or next to a member.</summary>
public sealed record TaskVehicle(string Model, double? X = null, double? Y = null, double Heading = 0);

/// <summary>A solid stack of the world: a shipping container lying east-west. Nobody looks or walks through it; <see cref="Level"/> 1 lies on top.</summary>
public sealed record BlockDef(double X, double Y, double Length, int Level = 0)
{
    public const double HalfWidth = 1.22;
}

/// <summary>What stops the chased vehicle of a finale: a scene, after being hit, followed for long, or cornered at the end.</summary>
public sealed record SwarmDef(string Cue, double Seconds, double CloseFor, double Near);

public sealed record TaskDef
{
    public TaskKind? Type { get; init; }
    /// <summary>For a whole step: ground where walls do not stop the members of the mission (the museum at night).</summary>
    public AreaDef? Open { get; init; }
    /// <summary>How the thing being chased looks: a vehicle model.</summary>
    public string? Look { get; init; }
    /// <summary>For a whole step: vehicles that drive behind the player (the column to the Grote Markt).</summary>
    public string[] Convoy { get; init; } = [];
    public TaskVehicle? Vehicle { get; init; }
    public TaskSpot[] Spots { get; init; } = [];
    /// <summary>Everybody on the mission is taken here on entering the stage.</summary>
    public PointDef? Warp { get; init; }
    /// <summary>The mission aircraft is cut to this place, with everybody in it, on entering the stage.</summary>
    public PointDef? Lift { get; init; }
    /// <summary>Meter speed per round; empty means no timing.</summary>
    public double[] Speeds { get; init; } = [];
    public double ZoneFrom { get; init; }
    public double ZoneTo { get; init; } = 1;
    public PointDef[] Path { get; init; } = [];
    public double Speed { get; init; }
    public double Reach { get; init; }
    public double Seconds { get; init; }
    public double Lose { get; init; }
    public bool Race { get; init; }
    public bool Escort { get; init; }
    public bool Aircraft { get; init; }
    /// <summary>Above 0: the chased vehicle is real; it stops after losing this much health, or when somebody takes the wheel.</summary>
    public double Hits { get; init; }
    /// <summary>Metres within which the chase starts; it waits until then.</summary>
    public double Parked { get; init; }
    /// <summary>Seconds close behind (within <see cref="CloseWithin"/>) after which the chase is stopped anyway.</summary>
    public double CloseFor { get; init; }
    public double CloseWithin { get; init; }
    /// <summary>Hits needed for <see cref="TagGood"/>; fewer give <see cref="TagLow"/>. A miss then counts as a round.</summary>
    public int GoodAt { get; init; }
    public string? TagGood { get; init; }
    public string? TagLow { get; init; }
    /// <summary>The press happens by itself after this many seconds (a gesture, not a test).</summary>
    public double Auto { get; init; }
    /// <summary>For a timed route: students racing along these points; a third one home first fails the mission.</summary>
    public PointDef[] Rivals { get; init; } = [];
    /// <summary>Fatbikes come down this lane; two hits send a player back a third.</summary>
    public PointDef[] Lane { get; init; } = [];
    /// <summary>Drunk crowds that shove players on foot.</summary>
    public PointDef[] Crowds { get; init; } = [];
    /// <summary>For a whole step: stacks that block sight and the way.</summary>
    public BlockDef[] Blocks { get; init; } = [];
    /// <summary>For <see cref="TaskKind.Visit"/>: the kind of building and its variant; empty is any.</summary>
    public string? Building { get; init; }
    public string? Variant { get; init; }
    public VisitAim Aim { get; init; }
    /// <summary>The piece of furnishing to stand by with <see cref="VisitAim.Near"/>.</summary>
    public string? Item { get; init; }
    /// <summary>The task is only done once the player is outside again.</summary>
    public bool Leave { get; init; }
    /// <summary>An instruction shown while this stage runs.</summary>
    public string? Help { get; init; }
    /// <summary>Said when somebody takes the wheel of the chased vehicle.</summary>
    public string? HijackText { get; init; }
    /// <summary>Metres above the ground the target flies; an aircraft has to be level with it.</summary>
    public double Height { get; init; }
    /// <summary>A drink at every point of the route.</summary>
    public double Drunk { get; init; }
    /// <summary>Seconds to stop the chased vehicle, and other times for what was chosen earlier.</summary>
    public double TimeLimit { get; init; }
    public Dictionary<string, double> TimeByTag { get; init; } = [];
    public SwarmDef? Swarm { get; init; }
    /// <summary>Seconds after which a car comes at the column, and other times for what was chosen.</summary>
    public double LimoAfter { get; init; }
    public Dictionary<string, double> LimoAfterByTag { get; init; } = [];
    /// <summary>After this long the column is put this many metres before the goal (the long road is cut short).</summary>
    public double SkipAfter { get; init; }
    public double SkipKeep { get; init; }
    public string? SkipText { get; init; }
    /// <summary><see cref="TaskKind.Rounds"/>: one press per round; a miss only colours the result.</summary>
    public RoundDef[] Rounds { get; init; } = [];
    public string? Good { get; init; }
    public string? Low { get; init; }
    /// <summary><see cref="TaskKind.Ticks"/>: lines spread over a hold.</summary>
    public string[] Ticks { get; init; } = [];
}

public sealed record RoundDef(double Speed, double ZoneFrom, double ZoneTo, string Text, string Ok, string Bad);

/// <summary>What the world offers the story: tasks per "step:stage" (a key without stage is there from the start), shops and landmarks.</summary>
public sealed class StoryWorldData
{
    private sealed record WorldFile(int Format, Dictionary<string, TaskDef> Stages);

    private static readonly JsonSerializerOptions Json = new()
    {
        PropertyNameCaseInsensitive = true,
        UnmappedMemberHandling = JsonUnmappedMemberHandling.Disallow,
        Converters = { new JsonStringEnumConverter(JsonNamingPolicy.CamelCase, allowIntegerValues: false) },
    };

    public IReadOnlyDictionary<string, TaskDef> Tasks { get; }
    public IReadOnlyDictionary<string, PointDef[]> Shops { get; }
    public IReadOnlyList<(string Id, double X, double Y)> Landmarks { get; }

    public StoryWorldData(IReadOnlyDictionary<string, TaskDef> tasks, IReadOnlyDictionary<string, PointDef[]> shops,
        IReadOnlyList<(string, double, double)> landmarks) => (Tasks, Shops, Landmarks) = (tasks, shops, landmarks);

    /// <param name="dataDirectory">The data-src directory.</param>
    public static StoryWorldData Load(string dataDirectory)
    {
        var file = JsonSerializer.Deserialize<WorldFile>(File.ReadAllText(Path.Combine(dataDirectory, "story", "world.json")), Json)
            ?? throw new InvalidDataException("empty story world file");
        if (file.Format != 1) throw new InvalidDataException("unknown story world format");
        var side = Path.Combine(dataDirectory, "story", "world.side.json");
        if (File.Exists(side))
            foreach (var (key, task) in JsonSerializer.Deserialize<WorldFile>(File.ReadAllText(side), Json)!.Stages)
                file.Stages.Add(key, task);

        var shops = new Dictionary<string, List<PointDef>>();
        using (var points = JsonDocument.Parse(File.ReadAllText(Path.Combine(dataDirectory, "places", "points.json"))))
            foreach (var p in points.RootElement.GetProperty("points").EnumerateArray())
            {
                if (p[0].GetString() != "shop") continue;
                if (!shops.TryGetValue(p[1].GetString()!, out var list)) shops[p[1].GetString()!] = list = [];
                list.Add(new PointDef(p[3].GetDouble(), p[4].GetDouble()));
            }

        var landmarks = new List<(string, double, double)>();
        using (var collections = JsonDocument.Parse(File.ReadAllText(Path.Combine(dataDirectory, "activities", "collections.json"))))
            foreach (var i in collections.RootElement.GetProperty("herkenningspunten").GetProperty("items").EnumerateArray())
                landmarks.Add((i.GetProperty("id").GetString()!, i.GetProperty("x").GetDouble(), i.GetProperty("y").GetDouble()));

        return new StoryWorldData(file.Stages, shops.ToDictionary(s => s.Key, s => s.Value.ToArray()), landmarks);
    }

    /// <summary>Every signal stage that nothing would ever report; empty when the story can be finished.</summary>
    public List<string> Validate(StoryContent content)
    {
        var errors = new List<string>();
        foreach (var key in Tasks.Keys)
        {
            var parts = key.Split(':');
            var step = content.IndexOf(parts[0]);
            if (step < 0 || parts.Length > 1 && (!int.TryParse(parts[1], out var n) || n >= content.Steps[step].Stages.Length))
                errors.Add($"{key}: no such stage");
        }
        foreach (var step in content.Steps)
        {
            foreach (var f in step.Fails)
                if (!f.Signal.StartsWith("vehicle:", StringComparison.Ordinal) && !Sends(step, null, f.Signal))
                    errors.Add($"{step.Id}: nothing reports {f.Signal}");
            for (var i = 0; i < step.Stages.Length; i++)
                foreach (var f in step.Stages[i].Fails)
                    if (!Sends(step, i, f.Signal)) errors.Add($"{step.Id}:{i}: nothing reports {f.Signal}");
        }
        foreach (var step in content.Steps)
            for (var i = 0; i < step.Stages.Length; i++)
            {
                if (step.Stages[i] is not { Kind: StageKind.Signal, Signal: { } signal } stage) continue;
                var task = Tasks.GetValueOrDefault($"{step.Id}:{i}");
                var provided = task?.Type switch
                {
                    TaskKind.Board => task.Vehicle is not null,
                    TaskKind.Act or TaskKind.Touch => task.Spots.Length >= (stage.Distinct ? stage.Count : 1),
                    TaskKind.Follow => task.Path.Length > 1 && task.Speed > 0 && task.Reach > 0,
                    TaskKind.Land => task.Spots.Length > 0,
                    TaskKind.Flight => true,
                    TaskKind.Rail => task.Path.Length > 1 && task.Speed > 0 && task.Reach > 0,
                    TaskKind.Rounds => task.Spots.Length > 0 && task.Rounds.Length >= stage.Count,
                    _ => signal is "stunt-points" or StorySystem.HomeEntered or "landmark" or "garage:resprayed" or "race:podium" or "telling:trein" or "kermis:ride"
                        || signal.StartsWith("sidejob:", StringComparison.Ordinal)
                        || signal.StartsWith("arrive:shop:", StringComparison.Ordinal) && Shops.ContainsKey(signal["arrive:shop:".Length..]),
                };
                if (!provided) errors.Add($"{step.Id}:{i}: nothing reports {signal}");
            }
        return errors;
    }

    /// <summary>Whether something really reports this failure: in this stage, or for a step failure in any of its stages.</summary>
    private bool Sends(StepDef step, int? stage, string signal)
    {
        var kind = signal[..signal.IndexOf(':')];
        for (var i = 0; i < step.Stages.Length; i++)
        {
            if (stage is { } only && only != i) continue;
            var s = step.Stages[i];
            var task = Tasks.GetValueOrDefault($"{step.Id}:{i}");
            if (kind switch
            {
                "caught" => s.Pursuer is not null,
                "light" => s.Light is not null,
                "lost" => task?.Type is TaskKind.Follow or TaskKind.Rail
                    || s.Kind == StageKind.Goto && Tasks.GetValueOrDefault(step.Id)?.Convoy.Length > 0,
                "eggs" => step.Eggs is { FailAt: > 0 } eggs && i >= eggs.From,
                "race" => task?.Rivals.Length > 1,
                _ => false,
            }) return true;
        }
        return false;
    }
}

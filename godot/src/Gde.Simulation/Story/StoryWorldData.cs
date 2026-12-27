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
    Flight, Rounds, Ticks }

public sealed record TaskSpot(double X, double Y, double Radius, string? Id = null);

/// <summary>A vehicle the story puts in the world. Without a position: where the chase ended, or next to a member.</summary>
public sealed record TaskVehicle(string Model, double? X = null, double? Y = null, double Heading = 0);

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
    /// <summary><see cref="TaskKind.Rounds"/>: one press per round; a miss only colours the result.</summary>
    public RoundDef[] Rounds { get; init; } = [];
    public int GoodAt { get; init; }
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
                    TaskKind.Rounds => task.Spots.Length > 0 && task.Rounds.Length >= stage.Count,
                    _ => signal is "stunt-points" or "landmark" or "garage:resprayed" or "race:podium" or "telling:trein" or "kermis:ride"
                        || signal.StartsWith("sidejob:", StringComparison.Ordinal)
                        || signal.StartsWith("arrive:shop:", StringComparison.Ordinal) && Shops.ContainsKey(signal["arrive:shop:".Length..]),
                };
                if (!provided) errors.Add($"{step.Id}:{i}: nothing reports {signal}");
            }
        return errors;
    }
}

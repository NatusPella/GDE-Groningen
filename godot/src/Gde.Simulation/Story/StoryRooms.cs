using System.Text.Json;

namespace Gde.Story;

/// <summary>A person of a room: who, where from its middle (x, z in metres) and the way he faces (0 = +x).</summary>
public sealed record RoomPerson(string Who, double X, double Z, double Face);

/// <summary>A room of a mission step; PlayerX and PlayerZ are where the player stands, from its middle.</summary>
public sealed record StoryRoomDef(string Name, double Width, double Depth, double Height, double PlayerX, double PlayerZ, RoomPerson[] People)
{
    /// <summary>The model of the room in cutscenes/sets.bin.gz; a variant (a dot and a name) only moves the people.</summary>
    public string Model => Name.Split('.')[0];
}

/// <summary>Where the room stands in the world: its definition and its middle.</summary>
public readonly record struct RoomPlace(StoryRoomDef Room, double X, double Y)
{
    /// <summary>Whether a point is within the walls, or less than the margin outside them.</summary>
    public bool Holds(double x, double y, double margin = 0) =>
        Math.Abs(x - X) <= Room.Width / 2 + margin && Math.Abs(y - Y) <= Room.Depth / 2 + margin;
}

/// <summary>
/// The stages of the story that are played in a room (data-src/home/rooms.json and stages.json, from tools/flat-bake).
/// The room is local: every player sees it on the own screen while the own step is there.
/// </summary>
public sealed class StoryRooms
{
    private readonly Dictionary<string, StoryRoomDef> _rooms = new(StringComparer.Ordinal);
    private readonly Dictionary<string, string> _stages;

    /// <summary>"step:stage" to the name of the room.</summary>
    public IReadOnlyDictionary<string, string> Stages => _stages;
    public IReadOnlyDictionary<string, StoryRoomDef> Rooms => _rooms;

    private StoryRooms(string directory)
    {
        using var rooms = JsonDocument.Parse(File.ReadAllText(Path.Combine(directory, "rooms.json")));
        foreach (var room in rooms.RootElement.EnumerateObject())
        {
            var o = room.Value;
            _rooms[room.Name] = new StoryRoomDef(room.Name, o.GetProperty("w").GetDouble(), o.GetProperty("d").GetDouble(), o.GetProperty("h").GetDouble(),
                o.GetProperty("player")[0].GetDouble(), o.GetProperty("player")[1].GetDouble(),
                [.. o.GetProperty("people").EnumerateArray().Select(p => new RoomPerson(p[0].GetString()!, p[1].GetDouble(), p[2].GetDouble(), p[3].GetDouble()))]);
        }
        _stages = JsonSerializer.Deserialize<Dictionary<string, string>>(File.ReadAllText(Path.Combine(directory, "stages.json")))!;
    }

    public static StoryRooms Load(string homeDirectory) => new(homeDirectory);

    /// <summary>The room of the own mission round this spot, else the one a teammate's mission has there.</summary>
    public RoomPlace? At(StoryRun? own, IReadOnlyList<StoryRun> mates, double x, double y)
    {
        if (own is not null && At(own.Step, own.Stage, x, y) is { } mine) return mine;
        for (var i = 0; i < mates.Count; i++)
            if (At(mates[i].Step, mates[i].Stage, x, y) is { } theirs) return theirs;
        return null;
    }

    /// <summary>
    /// The room of this stage, round the place of the stage (or of the last one before it that has a place): only there,
    /// so whoever walks away is outside again.
    /// </summary>
    public RoomPlace? At(StepDef step, int stage, double x, double y)
    {
        if (!_stages.TryGetValue($"{step.Id}:{stage}", out var name) || !_rooms.TryGetValue(name, out var room)) return null;
        AreaDef? area = null;
        for (var i = stage; i >= 0 && area is null; i--) area = step.Stages[i].At;
        if ((area ?? step.Start) is not { } at) return null;
        var place = new RoomPlace(room, at.X - room.PlayerX, at.Y - room.PlayerZ);
        return place.Holds(x, y, 1) || at.Contains(new Gde.Core.WorldPos(x, y)) ? place : null;
    }
}

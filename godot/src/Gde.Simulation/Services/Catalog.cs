using System.Text.Json;
using Gde.Core;

namespace Gde.Services;

public sealed record EventKind(string Id, double Crowd, string Sound, double Reach, double Closure, double Traffic, string[] Props, string Icon)
{
    public TextKey Name { get; } = new($"services.kind.{Id}");
}

public sealed class CityEvent
{
    internal CityEvent(string id, EventKind kind, double x, double y, int from, int to, double start, double end)
    {
        (Id, Kind, Where, From, To, Start, End) = (id, kind, new WorldPos(x, y), from, to, start, end);
        (Name, Body, Place) = (new($"services.event.{id}.name"), new($"services.event.{id}.body"), new($"services.event.{id}.place"));
    }

    public string Id { get; }
    public EventKind Kind { get; }
    public WorldPos Where { get; }
    public int From { get; }
    public int To { get; }
    /// <summary>Hours on the 24 hour clock; a start past the end runs through midnight.</summary>
    public double Start { get; }
    public double End { get; }
    public TextKey Name { get; }
    public TextKey Body { get; }
    public TextKey Place { get; }
}

public sealed record EventTask(string Id, int From, int To, int Period, string[] Careers)
{
    public bool On(int day) => Period > 0 ? day > 0 && day % Period == 0 : day >= From && day <= To;
    public TextKey Name => new($"services.task.{Id}.name");
    public TextKey Line(string career) => new($"services.task.{Id}.{career}");
}

public sealed record SceneRole(string Role, double Dx, double Dy, double Angle, string? Pose, double Chance, TextKey[] Lines);

public sealed record SceneProp(string Id, double Dx, double Dy, double Angle);

public sealed record SceneKind(
    string Id, double Start, double End, double MinSeconds, double MaxSeconds, double Weight, SpotKind Spot,
    bool Dry, bool Rain, bool Weekend, bool Centre, string? Area, bool Dog, SceneRole[] Roles, SceneProp[] Props)
{
    public TextKey Name { get; } = new($"services.scene.{Id}.name");
}

/// <summary>Agenda and street scenes from data-src/services. Read-only while playing.</summary>
public sealed class ServiceCatalog
{
    public IReadOnlyList<CityEvent> Events { get; private init; } = [];
    public IReadOnlyList<EventTask> Tasks { get; private init; } = [];
    public IReadOnlyList<SceneKind> Scenes { get; private init; } = [];

    public static ServiceCatalog Load(string directory)
    {
        using var agenda = JsonDocument.Parse(File.ReadAllText(Path.Combine(directory, "agenda.json")));
        using var street = JsonDocument.Parse(File.ReadAllText(Path.Combine(directory, "streetscenes.json")));
        var root = agenda.RootElement;
        var kinds = root.GetProperty("kinds").EnumerateArray().Select(k => new EventKind(
            Text(k, "id"), Number(k, "crowd"), Text(k, "sound"), Number(k, "reach"), Number(k, "closure"), Number(k, "traffic"),
            Strings(k, "props"), Text(k, "icon"))).ToDictionary(k => k.Id);
        return new ServiceCatalog
        {
            Events = [.. root.GetProperty("events").EnumerateArray().Select(e => new CityEvent(
                Text(e, "id"), kinds[Text(e, "kind")], Number(e, "x"), Number(e, "y"), (int)Number(e, "from"), (int)Number(e, "to"),
                Number(e, "start"), Number(e, "end")))],
            Tasks = [.. root.GetProperty("tasks").EnumerateArray().Select(t => new EventTask(
                Text(t, "id"), (int)Number(t, "from"), (int)Number(t, "to"), (int)Number(t, "period"), Strings(t, "careers")))],
            Scenes = [.. street.RootElement.GetProperty("scenes").EnumerateArray().Select(Scene)],
        };
    }

    private static SceneKind Scene(JsonElement s)
    {
        var id = Text(s, "id");
        return new SceneKind(
            id, Number(s, "start"), Number(s, "end"), Number(s, "minSeconds"), Number(s, "maxSeconds"), Number(s, "weight"),
            Spot(Text(s, "spot")), Flag(s, "dry"), Flag(s, "rain"), Flag(s, "weekend"), Flag(s, "centre"),
            s.GetProperty("area").GetString(), Flag(s, "dog"),
            [.. s.GetProperty("roles").EnumerateArray().Select(r =>
            {
                var role = Text(r, "role");
                return new SceneRole(role, Number(r, "dx"), Number(r, "dy"), Number(r, "angle"), r.GetProperty("pose").GetString(), Number(r, "chance"),
                    [.. Enumerable.Range(0, (int)Number(r, "lines")).Select(i => new TextKey($"services.scene.{id}.{role}.{i}"))]);
            })],
            [.. s.GetProperty("props").EnumerateArray().Select(p => new SceneProp(Text(p, "id"), Number(p, "dx"), Number(p, "dy"), Number(p, "angle")))]);
    }

    private static SpotKind Spot(string spot) => spot switch
    {
        "plein" => SpotKind.Square,
        "stoep" => SpotKind.Pavement,
        "park" => SpotKind.Park,
        "auto" => SpotKind.Car,
        "fietsenrek" => SpotKind.BikeRack,
        "bezienswaardigheid" => SpotKind.Landmark,
        _ => throw new InvalidDataException($"unknown spot {spot}"),
    };

    private static string Text(JsonElement e, string name) => e.GetProperty(name).GetString()!;
    private static double Number(JsonElement e, string name) => e.GetProperty(name).GetDouble();
    private static bool Flag(JsonElement e, string name) => e.GetProperty(name).GetBoolean();
    private static string[] Strings(JsonElement e, string name) => [.. e.GetProperty(name).EnumerateArray().Select(v => v.GetString()!)];
}

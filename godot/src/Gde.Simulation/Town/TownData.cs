using System.Text.Json;

namespace Gde.Town;

/// <summary>data-src/town/town.json, written by extract.mjs out of game/js.</summary>
public sealed record TownData(ChangeDef[] Changes, Dictionary<string, SpotDef> Spots, BeppeDef Beppe, NeighborDef[] Neighbors)
{
    public static TownData Load(string dataDirectory) =>
        JsonSerializer.Deserialize<TownData>(File.ReadAllText(Path.Combine(dataDirectory, "town", "town.json")),
            new JsonSerializerOptions { PropertyNameCaseInsensitive = true })
        ?? throw new InvalidDataException("town.json: empty");
}

/// <summary>Met after a story step, or with a career at a level; or any / all of a list of those.</summary>
public sealed record TriggerDef(string? NaStap = null, CareerNeed? Loopbaan = null, TriggerDef[]? Alle = null, TriggerDef[]? Een = null)
{
    public bool Met(Func<string, bool> done, Func<string, int> level) =>
        Alle is { } all ? all.All(t => t.Met(done, level))
        : Een is { } any ? any.Any(t => t.Met(done, level))
        : NaStap is { } step ? done(step)
        : Loopbaan is { } career && level(career.Vak) >= career.Niveau;
}

public sealed record CareerNeed(string Vak, int Niveau);

/// <summary>One change of the city: announced first, visible from the next day.</summary>
public sealed record ChangeDef(string Id, string Kind, string Channel, TriggerDef Trigger, string From, string Announce, string Diary,
    string? Prop, string? Spot, string? Sign, string? Who, string? Line, int Home);

public sealed record SpotDef(double Lat, double Lon, string Name);

/// <summary>One line of a scene, or a choice with replies.</summary>
public sealed record Beat(string Who, string? Key = null, BeatChoice[]? Choice = null);

public sealed record BeatChoice(string Key, Beat[] Reply);

/// <summary>A sentence with the moments it fits: act, who plays, time of day and rain.</summary>
public sealed record BeppeLine(string Key, string? Act = null, string? Who = null, string? Time = null, bool Rain = false);

public sealed record Nudge(string From, string Text);

public sealed record Echo(string Id, string Step, string From, string Text);

public sealed record BeppeDef(Beat[] First, Beat[] Farewell, Dictionary<string, string[]> Greeting, string[] Goodbye,
    BeppeLine[] Notes, BeppeLine[] Tips, BeppeLine[] Memory, Nudge[] Nudges, Echo[] Echoes, Nudge Invite);

public sealed record NeighborDef(string Id, string Text, NeighborChoice[] Choices);

public sealed record NeighborChoice(string Id, long Cost, int Goodwill, string Label, string Result);

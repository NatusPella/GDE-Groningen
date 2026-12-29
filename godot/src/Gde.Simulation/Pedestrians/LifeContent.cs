using System.Text.Json;
using Gde.Core;

namespace Gde.Pedestrians;

/// <summary>One turn in an overheard conversation: Who is 0 or 1.</summary>
public readonly record struct TalkTurn(int Who, TextKey Text);

public sealed record Gebabbel(string Id, string Area, string? Part, string? Wet, TalkTurn[] Lines)
{
    public bool Pair { get; } = Lines.Any(l => l.Who == 1);
}

public sealed record Archetype(string Id, int Weight, string? Work, double? From, double? To, double? SatFrom, double? SatTo, bool Park, double GoesOut);

public sealed record ResidentDef(int Id, string Archetype, TextKey Intro);

/// <summary>A line said to a player by name: one key per character.</summary>
public readonly record struct NamedLine(TextKey Tammo, TextKey Tessa)
{
    public TextKey For(bool tessa) => tessa ? Tessa : Tammo;
}

/// <summary>
/// What residents say who have met a player before (game/js/kennissen.js): greetings by <see cref="Standing"/>,
/// remarks on how the player is doing, and what a group calls when one of them knows you.
/// </summary>
public sealed record AcquaintanceLines(
    IReadOnlyDictionary<Standing, NamedLine[]> Greet,
    IReadOnlyDictionary<(Notice, Standing), NamedLine[]> React,
    IReadOnlyDictionary<Standing, TextKey[]> Group,
    TextKey All,
    TextKey[] Ask,
    TextKey[] Thanks)
{
    public IEnumerable<TextKey> TextKeys() =>
        Greet.Values.Concat(React.Values).SelectMany(l => l.SelectMany(n => new[] { n.Tammo, n.Tessa }))
            .Concat(Group.Values.SelectMany(g => g)).Append(All).Concat(Ask).Concat(Thanks);
}

public sealed record ClerkLines(TextKey[] Regular, TextKey[] Friend, TextKey[] Wanted, TextKey[] Shady);

public sealed record DayEventLines(TextKey[] Lines, TextKey[] Extra);

public sealed record Encounter(string Id, string? Region, double From, double To, int Weight, int Reward, TextKey Who, TextKey[] Lines);

public sealed record RegionFind(string Id, string Region, bool Secret, double X, double Y, double R, TextKey Name, TextKey Text);

/// <summary>The data of godot/data-src/life (written by tools/life/convert.mjs).</summary>
public sealed class LifeContent
{
    public required Gebabbel[] Talk { get; init; }
    public required Archetype[] Archetypes { get; init; }
    public required ResidentDef[] People { get; init; }
    public required AcquaintanceLines Voices { get; init; }
    public required ClerkLines Clerk { get; init; }
    public required IReadOnlyDictionary<string, DayEventLines> Events { get; init; }
    public required IReadOnlyDictionary<string, (double X, double Y)> Places { get; init; }
    public required IReadOnlyDictionary<string, TextKey> Regions { get; init; }
    public required Encounter[] Encounters { get; init; }
    public required RegionFind[] Finds { get; init; }

    public static LifeContent Load(string directory)
    {
        JsonElement Read(string file)
        {
            using var document = JsonDocument.Parse(File.ReadAllText(Path.Combine(directory, file)));
            return document.RootElement.Clone();
        }

        static TextKey Key(JsonElement e) => new(e.GetString()!);
        static TextKey[] Keys(JsonElement e) => [.. e.EnumerateArray().Select(Key)];
        static double? Number(JsonElement e) => e.ValueKind == JsonValueKind.Null ? null : e.GetDouble();
        static string? Text(JsonElement e) => e.ValueKind == JsonValueKind.Null ? null : e.GetString();

        var talk = Read("gebabbel.json");
        var residents = Read("residents.json");
        var events = Read("events.json");
        var region = Read("region.json");
        var clerk = residents.GetProperty("clerk");
        var voices = Read("acquaintances.json");
        static NamedLine Named(JsonElement e) => new(Key(e.GetProperty("tammo")), Key(e.GetProperty("tessa")));
        static Standing Stand(JsonProperty p) => Enum.Parse<Standing>(p.Name, ignoreCase: true);
        return new LifeContent
        {
            Talk = [.. talk.GetProperty("talk").EnumerateArray().Select(g => new Gebabbel(g.GetProperty("id").GetString()!, g.GetProperty("area").GetString()!,
                Text(g.GetProperty("part")), Text(g.GetProperty("wet")),
                [.. g.GetProperty("lines").EnumerateArray().Select(l => new TalkTurn(l.GetProperty("who").GetInt32(), Key(l.GetProperty("text"))))]))],
            Archetypes = [.. residents.GetProperty("archetypes").EnumerateArray().Select(a => new Archetype(a.GetProperty("id").GetString()!, a.GetProperty("weight").GetInt32(),
                Text(a.GetProperty("work")), Number(a.GetProperty("from")), Number(a.GetProperty("to")), Number(a.GetProperty("satFrom")), Number(a.GetProperty("satTo")),
                a.GetProperty("park").GetBoolean(), a.GetProperty("goesOut").GetDouble()))],
            People = [.. residents.GetProperty("people").EnumerateArray().Select(p => new ResidentDef(p.GetProperty("id").GetInt32(), p.GetProperty("archetype").GetString()!, Key(p.GetProperty("text"))))],
            Voices = new AcquaintanceLines(
                voices.GetProperty("greet").EnumerateObject().ToDictionary(Stand, p => p.Value.EnumerateArray().Select(Named).ToArray()),
                voices.GetProperty("react").EnumerateObject()
                    .SelectMany(n => n.Value.EnumerateObject().Select(p => (Key: (Enum.Parse<Notice>(n.Name, ignoreCase: true), Stand(p)), p.Value)))
                    .ToDictionary(x => x.Key, x => x.Value.EnumerateArray().Select(Named).ToArray()),
                voices.GetProperty("group").EnumerateObject().ToDictionary(Stand, p => Keys(p.Value)),
                Key(voices.GetProperty("all")),
                Keys(voices.GetProperty("ask")),
                Keys(voices.GetProperty("thanks"))),
            Clerk = new ClerkLines(Keys(clerk.GetProperty("regular")), Keys(clerk.GetProperty("friend")), Keys(clerk.GetProperty("wanted")), Keys(clerk.GetProperty("shady"))),
            Events = events.GetProperty("events").EnumerateArray().ToDictionary(e => e.GetProperty("id").GetString()!, e => new DayEventLines(Keys(e.GetProperty("lines")), Keys(e.GetProperty("extra")))),
            Places = events.GetProperty("places").EnumerateObject().ToDictionary(p => p.Name, p => (p.Value[0].GetDouble(), p.Value[1].GetDouble())),
            Regions = region.GetProperty("regions").EnumerateArray().ToDictionary(r => r.GetProperty("id").GetString()!, r => Key(r.GetProperty("name"))),
            Encounters = [.. region.GetProperty("encounters").EnumerateArray().Select(e => new Encounter(e.GetProperty("id").GetString()!, Text(e.GetProperty("region")),
                e.GetProperty("from").GetDouble(), e.GetProperty("to").GetDouble(), e.GetProperty("weight").GetInt32(), e.GetProperty("reward").GetInt32(),
                Key(e.GetProperty("who")), Keys(e.GetProperty("lines"))))],
            Finds = [.. region.GetProperty("finds").EnumerateArray().Select(f => new RegionFind(f.GetProperty("id").GetString()!, f.GetProperty("region").GetString()!,
                f.GetProperty("secret").GetBoolean(), f.GetProperty("x").GetDouble(), f.GetProperty("y").GetDouble(), f.GetProperty("r").GetDouble(),
                Key(f.GetProperty("name")), Key(f.GetProperty("text"))))],
        };
    }

    /// <summary>Every text the content can show, for the tests.</summary>
    public IEnumerable<TextKey> TextKeys() =>
        Talk.SelectMany(t => t.Lines.Select(l => l.Text))
            .Concat(People.Select(p => p.Intro)).Concat(Voices.TextKeys())
            .Concat(Clerk.Regular).Concat(Clerk.Friend).Concat(Clerk.Wanted).Concat(Clerk.Shady)
            .Concat(Events.Values.SelectMany(e => e.Lines.Concat(e.Extra)))
            .Concat(Regions.Values)
            .Concat(Encounters.SelectMany(e => e.Lines.Prepend(e.Who)))
            .Concat(Finds.SelectMany(f => new[] { f.Name, f.Text }));
}

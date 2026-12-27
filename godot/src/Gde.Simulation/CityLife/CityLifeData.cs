using System.Text.Json;
using Gde.Core;

namespace Gde.CityLife;

public enum OutingKind { Tennis, Boat, Quiz, Mill, Tower, Mound, Bell, Cafe, Shop, Kiosk, Bikes }

public sealed record OutingDef(OutingKind Kind, TextKey Name, string Plain, TextKey? Label, TextKey? Sub, string? Speaker,
    IReadOnlyDictionary<string, TextKey> Lines);

public sealed record VillageEvent(string Id, int Day, bool Agenda, TextKey Name);

public sealed record VillageDef(string Name, string Streek, TextKey? Gro, TextKey Teaser, OutingDef Special, OutingDef Amenity,
    string[] Finds, VillageEvent? Event);

public sealed record QuizQuestion(TextKey Question, TextKey[] Answers);

public sealed record StockItem(string Id, int Price, int Health, int Armor)
{
    public TextKey Name => new($"citylife.item.{Id}.name");
    public TextKey Desc => new($"citylife.item.{Id}.desc");
}

/// <summary>A summer event of a streek (regioleven.js): who is in the streek on that day has seen it.</summary>
public sealed record StreekDay(string Id, string Streek, int Day);

/// <summary>Where the outings of a village stand in the world: origin and heading of each, the egg and the signpost.</summary>
public sealed record VillageSpots(Placed Special, Placed Amenity, WorldPos Egg, WorldPos Post);

public readonly record struct Placed(double X, double Y, double Angle)
{
    /// <summary>A point given in the frame of the prop (+x ahead, +y to the right).</summary>
    public WorldPos At(double x, double y) =>
        new(X + x * Math.Cos(Angle) - y * Math.Sin(Angle), Y + x * Math.Sin(Angle) + y * Math.Cos(Angle));
}

/// <summary>The villages of the Ommeland with their outings, from data-src/citylife.</summary>
public sealed class CityLifeData
{
    public required VillageDef[] Villages { get; init; }
    public required QuizQuestion[] Quiz { get; init; }
    public required IReadOnlyDictionary<string, StockItem[]> Stock { get; init; }
    public required StreekDay[] Regio { get; init; }
    public required WorldPos[] Churches { get; init; }
    public required IReadOnlyDictionary<string, VillageSpots> Spots { get; init; }

    public VillageDef? Village(string name) => Array.Find(Villages, v => v.Name == name);

    public StockItem? Item(OutingKind kind, string id) =>
        Stock.TryGetValue(kind.ToString().ToLowerInvariant(), out var list) ? Array.Find(list, i => i.Id == id) : null;

    /// <summary>Where the player stands to do it (the use spot of dorpsuitjes.js LAYOUT).</summary>
    public static (double X, double Y) UseOffset(OutingKind kind) => kind switch
    {
        OutingKind.Tennis => (-9.6, 0), OutingKind.Boat => (-1.4, 0), OutingKind.Quiz or OutingKind.Cafe => (1.8, 0),
        OutingKind.Shop => (2.0, 0), OutingKind.Kiosk => (2.4, 0), OutingKind.Bikes => (2.1, 0), OutingKind.Mill => (4.8, 0),
        OutingKind.Tower => (12, 0), OutingKind.Mound => (1.4, 0), _ => (1.9, 0),
    };

    /// <summary>Where the host of the place stands and faces, if there is one.</summary>
    public static (double X, double Y, double Facing)? HostOffset(OutingKind kind) => kind switch
    {
        OutingKind.Tennis => (-11.5, 3.2, 0), OutingKind.Boat => (0.6, 1.4, Math.PI), OutingKind.Quiz or OutingKind.Cafe => (0.3, 0, 0),
        OutingKind.Shop => (0.1, 0, 0), OutingKind.Kiosk => (1.9, -1.9, 0), OutingKind.Mill => (4.6, 1.6, 0),
        OutingKind.Tower => (21, 0.6, Math.PI), OutingKind.Bell => (2.4, 2.4, -2.3), _ => null,
    };

    public WorldPos UseSpot(string village, bool special)
    {
        var def = Village(village)!;
        var at = special ? Spots[village].Special : Spots[village].Amenity;
        var (x, y) = UseOffset(special ? def.Special.Kind : def.Amenity.Kind);
        return at.At(x, y);
    }

    public static CityLifeData Load(string directory)
    {
        using var document = JsonDocument.Parse(File.ReadAllText(Path.Combine(directory, "citylife.json")));
        using var spots = JsonDocument.Parse(File.ReadAllText(Path.Combine(directory, "spots.json")));
        var root = document.RootElement;
        static TextKey Key(JsonElement e) => new(e.GetString()!);
        static TextKey? Maybe(JsonElement e, string name) =>
            e.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.String ? Key(v) : null;
        static OutingDef Outing(JsonElement e) => new(Enum.Parse<OutingKind>(e.GetProperty("kind").GetString()!, true), Key(e.GetProperty("name")),
            e.GetProperty("plain").GetString()!, Maybe(e, "label"), Maybe(e, "sub"), e.GetProperty("speaker").GetString(),
            e.GetProperty("lines").EnumerateObject().ToDictionary(l => l.Name, l => Key(l.Value)));
        static Placed At(JsonElement e) => new(e[0].GetDouble(), e[1].GetDouble(), e.GetArrayLength() > 2 ? e[2].GetDouble() : 0);
        static WorldPos Pos(JsonElement e) => new(e[0].GetDouble(), e[1].GetDouble());
        return new CityLifeData
        {
            Villages = [.. root.GetProperty("villages").EnumerateArray().Select(v => new VillageDef(v.GetProperty("name").GetString()!,
                v.GetProperty("streek").GetString()!, Maybe(v, "gro"), Key(v.GetProperty("teaser")), Outing(v.GetProperty("special")),
                Outing(v.GetProperty("amenity")), [.. v.GetProperty("finds").EnumerateArray().Select(f => f.GetString()!)],
                v.GetProperty("event") is { ValueKind: JsonValueKind.Object } ev
                    ? new VillageEvent(ev.GetProperty("id").GetString()!, ev.GetProperty("day").GetInt32(), ev.GetProperty("agenda").GetBoolean(), Key(ev.GetProperty("name")))
                    : null))],
            Quiz = [.. root.GetProperty("quiz").EnumerateArray().Select(q => new QuizQuestion(Key(q.GetProperty("question")),
                [.. q.GetProperty("answers").EnumerateArray().Select(Key)]))],
            Stock = root.GetProperty("stock").EnumerateObject().ToDictionary(s => s.Name, s => s.Value.EnumerateArray()
                .Select(i => new StockItem(i.GetProperty("id").GetString()!, i.GetProperty("price").GetInt32(), i.GetProperty("health").GetInt32(), i.GetProperty("armor").GetInt32())).ToArray()),
            Regio = [.. root.GetProperty("regio").EnumerateArray().Select(r => new StreekDay(r.GetProperty("id").GetString()!, r.GetProperty("streek").GetString()!, r.GetProperty("day").GetInt32()))],
            Churches = [.. root.GetProperty("churches").EnumerateArray().Select(Pos)],
            Spots = spots.RootElement.EnumerateObject().ToDictionary(s => s.Name, s => new VillageSpots(At(s.Value.GetProperty("special")),
                At(s.Value.GetProperty("amenity")), Pos(s.Value.GetProperty("egg")), Pos(s.Value.GetProperty("post")))),
        };
    }
}

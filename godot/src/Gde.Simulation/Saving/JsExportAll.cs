using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;

namespace Gde.Saving;

/// <summary>One saved game of the JavaScript game, as the single export (GDE-save) JsImporter reads.</summary>
public sealed record JsGame(string Name, bool Active, long SavedAt, string Text);

/// <summary>
/// Reads the "everything" export of the JavaScript game (exportalles.js: kind 'GDE-alles'). Games are every slot
/// and the saves the player made inside a game (own and quick). Everything else (the other keys, the automatic
/// saves, pictures) stays only in the file, which the caller keeps word for word.
/// </summary>
public sealed partial record JsExportAll(IReadOnlyList<JsGame> Games, int Unreadable, IReadOnlyDictionary<string, string> LocalStorage)
{
    public const int MaxChars = 128_000_000;
    public const int Version = 1;

    private static readonly JsonDocumentOptions Strict = new() { AllowDuplicateProperties = false, MaxDepth = 64 };

    public static bool Matches(string text) => Head().IsMatch(text);

    public static (ImportError Error, JsExportAll? All) Parse(string text)
    {
        if (text.Length > MaxChars) return (ImportError.TooLarge, null);
        JsonNode? root;
        try { root = JsonNode.Parse(text, documentOptions: Strict); }
        catch (JsonException) { return (ImportError.Broken, null); }
        if (root is not JsonObject file || file["kind"].Text() != "GDE-alles") return (ImportError.NotASave, null);
        if (file["v"].Int() > Version) return (ImportError.Newer, null);
        if (file["v"].Int() != Version || file["slots"] is not JsonArray slots) return (ImportError.Broken, null);

        var games = new List<JsGame>();
        var unreadable = 0;
        var byGame = new Dictionary<string, (string Name, JsonObject? Scope)>();

        bool Add(string name, bool active, string? raw, JsonObject? scope)
        {
            if (Read(raw) is not { } save) return false;
            var envelope = new JsonObject
            {
                ["kind"] = "GDE-save", ["v"] = 2, ["name"] = name,
                ["save"] = save.DeepClone(), ["scope"] = scope?.DeepClone() ?? new JsonObject(),
            }.ToJsonString();
            if (JsImporter.Parse(envelope).Game is null) return false;
            games.Add(new(name, active, save["savedAt"].Long(), envelope));
            return true;
        }

        foreach (var slot in slots.Objects())
        {
            var name = slot["name"].Text();
            var scope = slot["scope"] as JsonObject;
            var raw = slot["save"].Text();
            // a save that was cut off is read from its recovery copy, as the JavaScript game does
            var used = Read(raw) is null ? slot["recovery"].Text() : raw;
            if (!Add(name, slot["active"].Flag(), used, scope)) unreadable++;
            else if (Read(used)!["spelId"].Text() is { Length: > 0 } id) byGame[id] = (name, scope);
        }

        var store = file["indexedDB"]?["gde-saves"];
        foreach (var meta in store?["meta"].Objects() ?? [])
        {
            if (meta["soort"].Text() is not ("eigen" or "snel")) continue;
            var parent = byGame.GetValueOrDefault(meta["spelId"].Text(), (meta["spelNaam"].Text(), null));
            var name = string.Join(" - ", new[] { parent.Name, meta["naam"].Text() }.Where(n => n.Length > 0));
            if (!Add(name, false, store!["tekst"]?[meta["id"].Text()].Text(), parent.Scope)) unreadable++;
        }

        var keys = new Dictionary<string, string>();
        foreach (var (key, value) in file["localStorage"] as JsonObject ?? [])
            if (value is JsonValue v && v.TryGetValue(out string? s)) keys[key] = s;
        return (ImportError.None, new JsExportAll(games, unreadable, keys));
    }

    private static JsonObject? Read(string? raw)
    {
        if (string.IsNullOrEmpty(raw)) return null;
        try { return JsonNode.Parse(raw, documentOptions: Strict) is JsonObject o && o["v"].Int() is >= 1 and <= JsImporter.SourceVersion ? o : null; }
        catch (JsonException) { return null; }
    }

    [GeneratedRegex("^\\s*\\{\\s*\"kind\"\\s*:\\s*\"GDE-alles\"")]
    private static partial Regex Head();
}

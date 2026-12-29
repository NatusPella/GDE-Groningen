using System.Text.Json;
using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Saving;

public enum ImportError { None, TooLarge, Broken, NotASave, Newer, WriteFailed }

/// <summary>
/// Reads an export of the JavaScript game (saveslots.js: { kind: 'GDE-save', save, scope }) or a bare
/// save. Tolerant: a field of the wrong shape is left out, never a reason to reject the file.
/// </summary>
public static class JsImporter
{
    /// <summary>A game with everything that travels beside it; far above a real one (tens of kB).</summary>
    public const int MaxChars = 8_000_000;
    public const int SourceVersion = 11;
    private const double MaxMoney = 1e12;
    private const double PositionLimit = 150000;

    private static readonly JsonDocumentOptions Strict = new() { AllowDuplicateProperties = false, MaxDepth = 64 };

    private static readonly HashSet<string> Modelled =
    [
        "v", "arc", "savedAt", "speeltijd", "money", "moneyBackup", "health", "armor", "armorBag", "weapon", "ammo",
        "eten", "stats", "character", "pos", "missions", "story", "visitedLandmarks", "wijken", "evenementen", "kalender",
    ];

    public static TextKey Message(ImportError error) => error switch
    {
        ImportError.TooLarge => SavingTexts.ImportTooLarge,
        ImportError.NotASave => SavingTexts.ImportNotASave,
        ImportError.Newer => SavingTexts.ImportNewer,
        ImportError.WriteFailed => SavingTexts.WriteFailed,
        _ => SavingTexts.ImportBroken,
    };

    public static (ImportError Error, ImportedGame? Game) Parse(string text)
    {
        if (string.IsNullOrWhiteSpace(text)) return (ImportError.Broken, null);
        if (text.Length > MaxChars) return (ImportError.TooLarge, null);
        JsonNode? root;
        try { root = JsonNode.Parse(text, documentOptions: Strict); }
        catch (JsonException) { return (ImportError.Broken, null); }
        if (root is not JsonObject file) return (ImportError.NotASave, null);

        var save = file;
        var name = "";
        JsonObject? scope = null;
        if (Text(file["kind"]) == "GDE-save")
        {
            if (file["save"] is not JsonObject inner) return (ImportError.NotASave, null);
            (save, name, scope) = (inner, SaveStore.CleanName(Text(file["name"]) ?? ""), file["scope"] as JsonObject);
        }
        else if (Number(file["v"]) is null || !(file.ContainsKey("money") || file.ContainsKey("missions") || file.ContainsKey("story")))
            return (ImportError.NotASave, null);

        if (Number(save["v"]) is not { } version || version != Math.Floor(version) || version < 1) return (ImportError.Broken, null);
        if (version > SourceVersion) return (ImportError.Newer, null);

        var warnings = new List<TextKey>();
        var data = save.DeepClone().AsObject();
        Migrate(data, (int)version, warnings);
        return (ImportError.None, Model(data, name, (int)version, scope, warnings));
    }

    /// <summary>The migrations of savemigrate.js that change what the model reads (1, 4, 7 and 9).</summary>
    private static void Migrate(JsonObject data, int from, List<TextKey> warnings)
    {
        var stats = data["stats"] as JsonObject;
        if (from <= 1 && stats is not null)
            foreach (var (old, now) in new[] { ("kills", "knockouts"), ("pedKills", "pedKnockouts"), ("copKills", "copKnockouts") })
            {
                if (!stats.ContainsKey(old)) continue;
                if (Number(stats[now]) is null) stats[now] = Number(stats[old]) ?? 0;
                stats.Remove(old);
            }
        if (from <= 4 && stats is not null)
        {
            string[] retired = ["knockouts", "pedKnockouts", "copKnockouts", "copCarsWrecked"];
            if (retired.Any(stats.ContainsKey))
            {
                double N(string key) => Number(stats[key]) ?? 0;
                var wrecked = N("copCarsWrecked");
                foreach (var (key, value) in new[] { ("kills", N("knockouts") + wrecked), ("pedKills", N("pedKnockouts")), ("copKills", N("copKnockouts") + wrecked) })
                    if (Number(stats[key]) is null) stats[key] = value;
                foreach (var key in retired) stats.Remove(key);
            }
        }
        if (from <= 7)
        {
            Move(data["pos"], withAngle: false);
            Move(data["doel"], withAngle: false);
            if ((data["shops"] as JsonObject)?["vehicles"] is JsonArray vehicles)
                foreach (var vehicle in vehicles) Move(vehicle, withAngle: true);
        }
        if (from <= 9 && Text(data["arc"]) != "nieuw")
        {
            foreach (var key in new[] { "story", "missions", "kalender", "doel", "ctx" }) data.Remove(key);
            // somebody who saw the card "Nieuw verhaal" in the old game needs no word about it again
            if (!(data["legacyCardSeen"] is JsonValue card && card.TryGetValue(out bool saw) && saw)) warnings.Add(SavingTexts.WarnOldStory);
        }

        static void Move(JsonNode? node, bool withAngle)
        {
            if (node is not JsonObject o || Number(o["x"]) is not { } x || Number(o["y"]) is not { } y) return;
            if (withAngle && Number(o["angle"]) is { } angle) o["angle"] = Math.Round(LegacyFrame.AngleToWorld(x, y, angle), 1);
            var (wx, wy) = LegacyFrame.ToWorld(x, y);
            (o["x"], o["y"]) = (Math.Round(wx, 1), Math.Round(wy, 1));
        }
    }

    private static ImportedGame Model(JsonObject data, string name, int version, JsonObject? scope, List<TextKey> warnings)
    {
        var personal = new JsonObject();
        foreach (var (key, value) in scope ?? [])
        {
            // scope values are the raw localStorage strings
            try
            {
                if (Text(value) is { } raw) { personal[key] = JsonNode.Parse(raw, documentOptions: Strict); continue; }
            }
            catch (JsonException) { }
            personal[key] = value?.DeepClone();
            if (!warnings.Contains(SavingTexts.WarnPersonalUnreadable)) warnings.Add(SavingTexts.WarnPersonalUnreadable);
        }

        var money = Number(data["money"]);
        if (money is null or < 0)
        {
            money = Number(data["moneyBackup"]) is { } backup and >= 0 ? backup : 0;
            warnings.Add(SavingTexts.WarnMoneyUnreadable);
        }

        var unmodelled = new JsonObject();
        foreach (var (key, value) in data)
            if (!Modelled.Contains(key)) unmodelled[key] = value?.DeepClone();

        var shops = data["shops"] as JsonObject;
        var furniture = data["meubels"] as JsonObject;
        var bezit = personal["bezit"] as JsonObject;
        var story = data["story"] as JsonObject;
        var missions = data["missions"] as JsonObject;

        return new ImportedGame
        {
            Name = name,
            SourceVersion = version,
            SavedAt = Number(data["savedAt"]) is { } at and > 0 and < 1e14 ? DateTimeOffset.FromUnixTimeMilliseconds((long)at) : null,
            PlaySeconds = Math.Max(0, Number(data["speeltijd"]) ?? 0),
            Money = (long)Math.Min(Math.Floor(money.Value), MaxMoney),
            Character = Text(data["character"]) == "anita" ? HeroCharacter.Tessa : HeroCharacter.Tammo,
            Position = Position(data["pos"]),
            Vitals = new(
                Math.Clamp(Number(data["health"]) ?? 100, 0, 100),
                Math.Clamp(Number(data["armor"]) ?? 0, 0, 100),
                Math.Clamp(Number(data["armorBag"]) ?? 0, 0, 100)),
            Inventory = new(
                Text(data["weapon"]) ?? "fists",
                Map(data["ammo"], n => Text(n) == "inf" ? (true, (long?)null) : (Number(n) is { } a, (long?)Count(n))),
                Map(data["eten"], n => (Number(n) is > 0, Count(n))),
                Strings(furniture?["owned"]),
                Strings(furniture?["pending"]),
                Strings(furniture?["built"])),
            Property = new(
                Objects(shops?["vehicles"]).Select(Vehicle).OfType<ImportedVehicle>().ToList(),
                Parcels(bezit?["parcels"]),
                bezit?["buildings"]?.DeepClone(),
                Math.Max(0, Number(bezit?["debt"]) ?? 0),
                Strings(shops?["ownedOutfits"]),
                Text(shops?["heroColor"]),
                Strings(shops?["heroUpgrades"]),
                Int(shops?["stamps"])),
            Progress = new(
                Strings(story?["done"]),
                Strings(story?["skipped"]),
                Strings(story?["waived"]),
                Strings(story?["voorschot"]),
                Strings(story?["cards"]),
                Strings(story?["flags"]),
                Text(story?["pick"]),
                Int(missions?["index"]),
                Ints(missions?["completed"]),
                Ints(missions?["seen"]),
                Int((data["kalender"] as JsonObject)?["dag"]),
                Strings(data["visitedLandmarks"]),
                Strings(data["wijken"]),
                Strings(data["evenementen"]),
                // unlockgate.js: a game without the gate, or a migrated one, keeps everything open
                story?["gate"] is JsonObject gate && Int(gate["v"]) == 1 && !(gate["legacy"] is JsonValue old && old.TryGetValue(out bool yes) && yes)),
            Achievements = Achievements(data["prestaties"] as JsonObject, personal["achievements"] as JsonObject),
            Stats = Map(data["stats"], n => (Number(n) is not null, Number(n) ?? 0)),
            Personal = personal,
            Unmodelled = unmodelled,
            Warnings = warnings,
        };
    }

    private static ImportedVehicle? Vehicle(JsonObject v)
    {
        if (Text(v["key"]) is not { } model) return null;
        var lost = Flag(v["lost"]);
        var position = lost ? null : Position(v);
        if (position is { } p && Number(v["z"]) is { } z) position = p with { Height = z };
        return new(model, Text(v["color"]) ?? "", Strings(v["upgrades"]), lost, Flag(v["garage"]), position,
            Number(v["angle"]) ?? 0, Number(v["health"]), Flag(v["flat"]), v.DeepClone().AsObject());
    }

    private static List<ImportedParcel> Parcels(JsonNode? node) =>
        (node as JsonObject ?? [])
        .Where(p => p.Value is JsonObject)
        .Select(p => new ImportedParcel(p.Key, Text(p.Value!["k"]) ?? "a", Number(p.Value["ha"]) ?? 0,
            (long)Math.Clamp(Number(p.Value["p"]) ?? 0, 0, MaxMoney), Int(p.Value["t"]), p.Value.DeepClone().AsObject()))
        .ToList();

    private static ImportedAchievements Achievements(JsonObject? save, JsonObject? life)
    {
        var unlocked = new Dictionary<string, long>();
        foreach (var (id, time) in life?["unlocked"] as JsonObject ?? [])
            unlocked[id] = Number(time) is { } t and >= 1 and < 1e14 ? (long)t : 1;
        foreach (var id in Strings(save?["unlocked"])) unlocked.TryAdd(id, 1);

        var sets = new Dictionary<string, IReadOnlyList<string>>();
        foreach (var source in new[] { life?["sets"] as JsonObject, save })
        foreach (var (key, value) in source ?? [])
        {
            if (key == "unlocked" || value is not JsonArray) continue;
            sets[key] = sets.GetValueOrDefault(key, []).Union(Strings(value)).ToList();
        }

        return new(unlocked,
            Map(life?["stats"], n => (Number(n) is not null, Number(n) ?? 0)),
            sets,
            Records(life?["missions"]),
            Records(life?["challenges"]));

        static Dictionary<string, ImportedRecord> Records(JsonNode? node) =>
            Map(node, r => r is JsonObject o
                ? (true, new ImportedRecord(Number(o["best"]), Math.Clamp(Int(o["medal"]), 0, 3), Int(o["runs"])))
                : (false, null!));
    }

    private static WorldPos? Position(JsonNode? node) =>
        node is JsonObject o && Number(o["x"]) is { } x && Number(o["y"]) is { } y
            && Math.Abs(x) < PositionLimit && Math.Abs(y) < PositionLimit
            ? new WorldPos(x, y)
            : null;

    private static double? Number(JsonNode? node) =>
        node is JsonValue value && value.GetValueKind() == JsonValueKind.Number
            && double.TryParse(value.ToJsonString(), System.Globalization.CultureInfo.InvariantCulture, out var number)
            && double.IsFinite(number)
            ? number
            : null;

    private static string? Text(JsonNode? node) =>
        node is JsonValue value && value.TryGetValue<string>(out var text) ? text : null;

    private static bool Flag(JsonNode? node) => node is JsonValue value && value.TryGetValue<bool>(out var flag) && flag;

    private static int Int(JsonNode? node) => (int)Math.Clamp(Number(node) ?? 0, int.MinValue, int.MaxValue);

    private static long Count(JsonNode? node) => (long)Math.Clamp(Number(node) ?? 0, 0, MaxMoney);

    private static List<string> Strings(JsonNode? node) =>
        node is JsonArray array ? array.Select(Text).OfType<string>().ToList() : [];

    private static List<int> Ints(JsonNode? node) =>
        node is JsonArray array ? array.Where(n => Number(n) is not null).Select(Int).ToList() : [];

    private static IEnumerable<JsonObject> Objects(JsonNode? node) => node is JsonArray array ? array.OfType<JsonObject>() : [];

    private static Dictionary<string, T> Map<T>(JsonNode? node, Func<JsonNode?, (bool Ok, T Value)> read)
    {
        var map = new Dictionary<string, T>();
        if (node is JsonObject o)
            foreach (var (key, value) in o)
                if (read(value) is (true, var result)) map[key] = result;
        return map;
    }
}

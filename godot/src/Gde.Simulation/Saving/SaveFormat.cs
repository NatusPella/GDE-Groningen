using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace Gde.Saving;

public enum ReadStatus { Empty, Ok, Recovered, Broken, Newer }

/// <summary>A save file that was read: the state for Simulation.Load plus what a slot list shows.</summary>
public sealed record SaveDocument(string Name, DateTimeOffset SavedAt, int FromVersion, JsonObject State);

/// <summary>
/// The file format: { format, formatVersion, name, savedAt, state, checksum }.
/// Migration n turns a version n document into version n + 1. Never change a released migration:
/// add the next one and raise the version.
/// </summary>
public sealed class SaveFormat(int version, IReadOnlyDictionary<int, Action<JsonObject>> migrations)
{
    public const string Marker = "gde-godot-save";
    public const int CurrentVersion = 1;

    public static SaveFormat Current { get; } = new(CurrentVersion, new Dictionary<int, Action<JsonObject>>());

    private static readonly JsonDocumentOptions Strict = new() { AllowDuplicateProperties = false, MaxDepth = 128 };

    public int Version { get; } = version;

    public byte[] Write(string name, DateTimeOffset savedAt, JsonObject state)
    {
        var document = new JsonObject
        {
            ["format"] = Marker,
            ["formatVersion"] = Version,
            ["name"] = name,
            ["savedAt"] = savedAt.ToUnixTimeMilliseconds(),
            ["state"] = state.DeepClone(),
        };
        // hash the text as a reader will see it after parsing
        var parsed = JsonNode.Parse(document.ToJsonString())!.AsObject();
        parsed["checksum"] = Checksum(parsed);
        return Encoding.UTF8.GetBytes(parsed.ToJsonString());
    }

    public (ReadStatus Status, SaveDocument? Document) Read(ReadOnlySpan<byte> bytes)
    {
        try
        {
            if (JsonNode.Parse(bytes, documentOptions: Strict) is not JsonObject document) return (ReadStatus.Broken, null);
            if ((string?)document["format"] != Marker) return (ReadStatus.Broken, null);
            var from = document["formatVersion"]!.GetValue<int>();
            // a newer file is left alone before anything else is judged: its checksum rules may differ
            if (from > Version) return (ReadStatus.Newer, null);
            if (from < 1) return (ReadStatus.Broken, null);

            var checksum = (string?)document["checksum"];
            document.Remove("checksum");
            if (checksum != Checksum(document)) return (ReadStatus.Broken, null);

            for (var v = from; v < Version; v++)
                if (migrations.TryGetValue(v, out var migrate)) migrate(document);

            var state = document["state"]!.AsObject();
            _ = state["tick"]!.GetValue<long>();
            _ = state["random"]!.GetValue<ulong>();
            _ = state["players"]!.AsArray();
            _ = state["systems"]!.AsObject();
            var savedAt = DateTimeOffset.FromUnixTimeMilliseconds(document["savedAt"]!.GetValue<long>());
            document.Remove("state");
            return (ReadStatus.Ok, new SaveDocument((string?)document["name"] ?? "", savedAt, from, state));
        }
        catch (Exception e) when (e is JsonException or InvalidOperationException or FormatException or NullReferenceException or ArgumentException or KeyNotFoundException)
        {
            return (ReadStatus.Broken, null);
        }
    }

    private static string Checksum(JsonObject document) =>
        Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(document.ToJsonString())));
}

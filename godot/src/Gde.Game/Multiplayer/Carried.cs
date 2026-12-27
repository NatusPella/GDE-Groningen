using System.Globalization;
using System.IO.Compression;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Game.Multiplayer;

/// <summary>
/// What a guest takes into somebody else's game: the own share of every system that keeps something per player
/// (money, weapons, vehicles, property, businesses, clothes, progress, story). It fills the fresh seat; what happens
/// to it during the visit comes back through <see cref="GuestEarnings"/>.
/// </summary>
public static class Carried
{
    /// <summary>The most a pack may take, packed and unpacked: it comes from another machine.</summary>
    public const int MaxBytes = 32 * 1024, MaxText = 512 * 1024;

    /// <summary>The share of <paramref name="self"/> in an own save; empty when it does not fit.</summary>
    public static byte[] Pack(JsonObject own, PlayerId self)
    {
        if (own["systems"] is not JsonObject systems) return [];
        var me = self.Value.ToString(CultureInfo.InvariantCulture);
        var result = new JsonObject();
        foreach (var key in GuestEarnings.ById)
            if (systems[key]?[me] is { } slice) result[key] = slice.DeepClone();
        foreach (var key in GuestEarnings.UnderPlayers)
            if (systems[key]?["players"]?[me] is { } slice) result[key] = slice.DeepClone();
        if (StoryOf(systems["story"], self.Value) is { } story)
        {
            var kept = (JsonObject)story.DeepClone();
            // a mission under way belongs to the own streets
            kept.Remove("activity");
            result["story"] = kept;
        }
        using var packed = new MemoryStream();
        using (var zip = new DeflateStream(packed, CompressionLevel.SmallestSize, leaveOpen: true))
            zip.Write(Encoding.UTF8.GetBytes(result.ToJsonString()));
        return packed.Length <= MaxBytes ? packed.ToArray() : [];
    }

    /// <summary>Puts a pack into the seat of <paramref name="guest"/>; anything unreadable is left out.</summary>
    public static void Unpack(ReadOnlySpan<byte> pack, PlayerId guest, IReadOnlyList<ISystem> systems)
    {
        if (Read(pack) is not { } carried) return;
        var them = guest.Value.ToString(CultureInfo.InvariantCulture);
        foreach (var system in systems)
        {
            if (carried[system.Key] is not JsonObject slice) continue;
            var before = system.Save();
            var data = before is null ? new JsonObject() : JsonNode.Parse(before.ToJsonString())!.AsObject();
            if (system.Key == "story") PutStory(data, slice, guest.Value);
            else
            {
                var map = data;
                if (GuestEarnings.UnderPlayers.Contains(system.Key)) map = data["players"] as JsonObject ?? (JsonObject)(data["players"] = new JsonObject());
                map[them] = slice.DeepClone();
            }
            // read it back as from a file; a slice a system cannot read leaves everybody as they were
            try { system.Load(JsonNode.Parse(data.ToJsonString())!); }
            catch (Exception) { if (before is not null) system.Load(JsonNode.Parse(before.ToJsonString())!); }
        }
    }

    private static JsonObject? Read(ReadOnlySpan<byte> pack)
    {
        if (pack.Length is 0 or > MaxBytes) return null;
        try
        {
            using var zip = new DeflateStream(new MemoryStream(pack.ToArray()), CompressionMode.Decompress);
            var text = new byte[MaxText + 1];
            var length = zip.ReadAtLeast(text, text.Length, throwOnEndOfStream: false);
            return length > MaxText ? null : JsonNode.Parse(text.AsSpan(0, length)) as JsonObject;
        }
        catch (Exception e) when (e is InvalidDataException or JsonException) { return null; }
    }

    private static JsonObject? StoryOf(JsonNode? story, int id) =>
        (story?["players"] as JsonArray)?.OfType<JsonObject>().FirstOrDefault(p => p["id"]?.ToJsonString() == id.ToString(CultureInfo.InvariantCulture));

    private static void PutStory(JsonObject data, JsonObject mine, int guest)
    {
        var players = data["players"] as JsonArray ?? (JsonArray)(data["players"] = new JsonArray());
        if (StoryOf(data, guest) is { } old) players.Remove(old);
        var entry = (JsonObject)mine.DeepClone();
        entry["id"] = guest;
        players.Add((JsonNode)entry);
    }
}

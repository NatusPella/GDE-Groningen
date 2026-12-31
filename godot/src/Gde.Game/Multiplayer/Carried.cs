using System.Globalization;
using System.IO.Compression;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Game.Multiplayer;

/// <summary>A guest's own progress, sent once after joining (see <see cref="Carried"/>).</summary>
public sealed record BringOwnCommand(PlayerId Player, byte[] Pack) : ICommand;

/// <summary>
/// What a guest takes into somebody else's game: the own share of every system that keeps something per player
/// (money, weapons, vehicles, property, businesses, clothes, progress, story). It fills the fresh seat; what happens
/// to it during the visit comes back through <see cref="GuestEarnings"/>.
/// </summary>
public static class Carried
{
    /// <summary>The most a pack may take, packed and unpacked: it comes from another machine.</summary>
    public const int MaxBytes = 32 * 1024, MaxText = 512 * 1024;

    private static readonly (string Section, string List)[] CarriedRows =
    [
        .. "records quota paid found catches high tackle".Split(' ').Select(list => ("activities", list)),
        ("sidejobs", "rounds"), ("sidejobs", "shifts"), ("rewards", "have"), ("rewards", "earned"), ("aviation", "pilots"),
    ];

    /// <summary>The share of <paramref name="self"/> in an own save; empty when it does not fit.</summary>
    public static byte[] Pack(JsonObject own, PlayerId self)
    {
        if (own["systems"] is not JsonObject systems) return [];
        var me = self.Value.ToString(CultureInfo.InvariantCulture);
        var result = new JsonObject();
        foreach (var key in GuestEarnings.ById)
            if (systems[key]?[me] is { } slice) result[key] = slice.DeepClone();
        foreach (var (key, under) in GuestEarnings.UnderPlayers)
            // a share that is a list (the finds of the streets) keeps its name, its system adopts it
            if (systems[key]?[under]?[me] is { } slice) result[key] = slice is JsonArray ? new JsonObject { [under] = slice.DeepClone() } : slice.DeepClone();
        // these keep rows with the player in them: the own rows, in a section of the same shape
        foreach (var list in GuestEarnings.AcquaintanceLists) Rows("acquaintances", list, row => (row as JsonArray)?[0]);
        Rows("craft." + "school", "medals", row => (row as JsonObject)?["player"]);
        // what was already paid, found or worked for must not count as new over there; ghosts are too big and pay nothing
        foreach (var (key, list) in CarriedRows) Rows(key, list, row => (row as JsonObject)?["player"]);
        if (StoryOf(systems["story"], self.Value) is { } story)
        {
            var kept = (JsonObject)story.DeepClone();
            // a mission under way belongs to the own streets
            kept.Remove("activity");
            kept["id"] = self.Value;
            result["story"] = kept;
        }
        // nothing in the pot is said too: a seat of an earlier visit must not keep what was taken out at home
        result["economy." + "partnership"] ??= new JsonObject { ["money"] = 0 };
        using var packed = new MemoryStream();
        using (var zip = new DeflateStream(packed, CompressionLevel.SmallestSize, leaveOpen: true))
            zip.Write(Encoding.UTF8.GetBytes(result.ToJsonString()));
        return packed.Length <= MaxBytes ? packed.ToArray() : [];

        void Rows(string key, string list, Func<JsonNode?, JsonNode?> player)
        {
            if (systems[key]?[list] is not JsonArray rows) return;
            var own = rows.Where(r => player(r)?.ToJsonString() == me).Select(r => r!.DeepClone()).ToArray();
            if (own.Length == 0) return;
            var section = result[key] as JsonObject ?? (JsonObject)(result[key] = new JsonObject());
            section[list] = new JsonArray(own);
        }
    }

    /// <summary>Puts a pack into the seat of <paramref name="guest"/>; anything unreadable is left out.</summary>
    public static void Unpack(ReadOnlySpan<byte> pack, PlayerId guest, IReadOnlyList<ISystem> systems)
    {
        if (Read(pack) is not { } carried) return;
        var them = guest.Value.ToString(CultureInfo.InvariantCulture);
        foreach (var system in systems)
        {
            if (carried[system.Key] is not JsonObject slice) continue;
            // what runs for the others goes on: such a system takes only this player's share
            if (system is Gde.Saving.IAdoptsPlayer adopts)
            {
                try { adopts.Adopt(guest, slice); }
                catch (Exception e) when (e is InvalidOperationException or FormatException or ArgumentException or NullReferenceException or KeyNotFoundException) { }
                continue;
            }
            var before = system.Save();
            var data = before is null ? new JsonObject() : JsonNode.Parse(before.ToJsonString())!.AsObject();
            var map = data;
            if (GuestEarnings.UnderPlayers.FirstOrDefault(u => u.Section == system.Key).Under is { } under)
                map = data[under] as JsonObject ?? (JsonObject)(data[under] = new JsonObject());
            map[them] = slice.DeepClone();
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

}

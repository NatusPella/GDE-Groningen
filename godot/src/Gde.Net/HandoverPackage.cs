using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Net;

/// <summary>Everything another side needs to continue the session: the full simulation and who owns which seat.</summary>
public sealed record HandoverPackage(JsonObject Save, string SessionId, int NextPlayerId, IReadOnlyDictionary<string, PlayerId> Seats)
{
    /// <summary>Who was voted out, with the seconds still to go. Travels in memory like the seats, never stored.</summary>
    public IReadOnlyDictionary<string, double> Banned { get; init; } = new Dictionary<string, double>();
    /// <summary>The one handing over was voted out: the room code must change once everybody is across.</summary>
    public bool NewCode { get; init; }

    internal byte[] Encode(MessageKind kind, bool standby)
    {
        var seats = new JsonObject();
        foreach (var (hash, player) in Seats) seats[hash] = player.Value;
        var banned = new JsonObject();
        foreach (var (hash, seconds) in Banned) banned[hash] = seconds;
        var json = new JsonObject
        {
            ["save"] = Save.DeepClone(), ["session"] = SessionId, ["next"] = NextPlayerId, ["seats"] = seats,
            ["banned"] = banned, ["code"] = NewCode,
        }.ToJsonString();
        var body = new byte[2 + Encoding.UTF8.GetByteCount(json)];
        body[0] = (byte)kind;
        body[1] = standby ? (byte)1 : (byte)0;
        Encoding.UTF8.GetBytes(json, body.AsSpan(2));
        return body;
    }

    internal static HandoverPackage? Decode(ReadOnlySpan<byte> json)
    {
        try
        {
            var root = JsonNode.Parse(json, documentOptions: new JsonDocumentOptions { AllowDuplicateProperties = false })!.AsObject();
            var seats = new Dictionary<string, PlayerId>();
            foreach (var (hash, player) in root["seats"]!.AsObject()) seats[hash] = new PlayerId(player!.GetValue<int>());
            var banned = new Dictionary<string, double>();
            foreach (var (hash, seconds) in root["banned"]!.AsObject()) banned[hash] = seconds!.GetValue<double>();
            return new HandoverPackage(root["save"]!.AsObject(), root["session"]!.GetValue<string>(), root["next"]!.GetValue<int>(), seats)
            {
                Banned = banned, NewCode = root["code"]!.GetValue<bool>(),
            };
        }
        // whatever is wrong with it, it is not a package
        catch (Exception)
        {
            return null;
        }
    }
}

using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Net;

/// <summary>Everything another side needs to continue the session: the full simulation and who owns which seat.</summary>
public sealed record HandoverPackage(JsonObject Save, string SessionId, int NextPlayerId, IReadOnlyDictionary<string, PlayerId> Seats)
{
    internal byte[] Encode(MessageKind kind, bool standby)
    {
        var seats = new JsonObject();
        foreach (var (hash, player) in Seats) seats[hash] = player.Value;
        var json = new JsonObject { ["save"] = Save.DeepClone(), ["session"] = SessionId, ["next"] = NextPlayerId, ["seats"] = seats }.ToJsonString();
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
            var root = JsonNode.Parse(json)!.AsObject();
            var seats = new Dictionary<string, PlayerId>();
            foreach (var (hash, player) in root["seats"]!.AsObject()) seats[hash] = new PlayerId(player!.GetValue<int>());
            return new HandoverPackage(root["save"]!.AsObject(), root["session"]!.GetValue<string>(), root["next"]!.GetValue<int>(), seats);
        }
        catch (Exception e) when (e is JsonException or InvalidOperationException or NullReferenceException or FormatException)
        {
            return null;
        }
    }
}

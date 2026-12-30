using System.Net;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace Gde.Net.Online;

/// <summary>Reading what came from a public broker: untrusted, so size checked and never throwing.</summary>
internal static class Wire4a
{
    public const string Prefix = "gde/godot2";

    public static JsonObject? Object(string? text, int max)
    {
        if (text is null || text.Length == 0 || text.Length > max) return null;
        // anything can be on a public broker: a key twice throws as readily as broken text
        try { return JsonNode.Parse(text, documentOptions: new JsonDocumentOptions { AllowDuplicateProperties = false }) as JsonObject; }
        catch (Exception) { return null; }
    }

    public static string? Text(JsonObject o, string key)
    {
        // half a surrogate pair passes the parser and only throws when the text is read
        try { return o[key] is JsonValue v && v.TryGetValue(out string? s) ? s : null; }
        catch (InvalidOperationException) { return null; }
    }

    public static int? Number(JsonObject o, string key) => o[key] is JsonValue v && v.TryGetValue(out int n) ? n : null;

    public static IPEndPoint? Endpoint(string? text) =>
        text is not null && text.Length < 24 && IPEndPoint.TryParse(text, out var e) && e.AddressFamily == AddressFamily.InterNetwork
            && e.Port > 0 && !e.Address.Equals(IPAddress.Any) && e.Address.GetAddressBytes()[0] < 224 ? e : null;

    public static string Nonce() => Convert.ToHexStringLower(RandomNumberGenerator.GetBytes(8));

    public static bool IsHex(string? s, int length) => s is not null && s.Length == length && s.All(char.IsAsciiHexDigitLower);
}

/// <summary>
/// The hosting side of finding each other with a room code: a sealed offer with the host's public address waits on
/// the broker, and every sealed answer names a guest to open the router for. Addresses only travel sealed.
/// </summary>
public sealed class HostSignal
{
    private const double Republish = 15, PerSecond = 5;
    private const int MaxGuests = 64;

    private readonly BrokerPool _pool;
    private readonly RoomCipher _cipher;
    private readonly string _topic, _offer;
    private readonly List<string> _answered = [];
    private double _wait, _budget = PerSecond;

    public HostSignal(BrokerPool pool, string room, IPEndPoint own)
    {
        (_pool, _cipher) = (pool, new RoomCipher(room));
        _topic = $"{Wire4a.Prefix}/kamer/{RoomCipher.Topic(room)}";
        _offer = _cipher.Encrypt(new JsonObject { ["e"] = own.ToString() }.ToJsonString());
        pool.Subscribe(_topic + "/a");
    }

    /// <summary>Feed every message of the pool; returns the address of a new guest to punch towards.</summary>
    public IPEndPoint? Receive(BrokerMessage message)
    {
        if (message.Topic != _topic + "/a" || _budget < 1) return null;
        // only who knows the code uses up the budget: junk on a public topic cannot crowd out a guest
        if (Wire4a.Object(_cipher.Decrypt(message.Payload), 200) is not { } o) return null;
        _budget--;
        var nonce = Wire4a.Text(o, "n");
        if (!Wire4a.IsHex(nonce, 16) || _answered.Contains(nonce!)) return null;
        // the oldest goes: a long session keeps letting people in
        if (_answered.Count >= MaxGuests) _answered.RemoveAt(0);
        _answered.Add(nonce!);
        return Wire4a.Endpoint(Wire4a.Text(o, "e"));
    }

    public void Poll(double delta)
    {
        _budget = Math.Min(PerSecond, _budget + delta * PerSecond);
        if ((_wait -= delta) > 0) return;
        _wait = Republish;
        _pool.Publish(_topic + "/o", _offer, true);
    }

    /// <summary>Takes the offer off the brokers.</summary>
    public void Close() => _pool.Publish(_topic + "/o", "", true);
}

/// <summary>The joining side: waits for the offer of the room and answers with the own public address.</summary>
public sealed class GuestSignal
{
    private const double Again = 2;

    private readonly BrokerPool _pool;
    private readonly RoomCipher _cipher;
    private readonly string _topic, _answer;
    private readonly HashSet<IPEndPoint> _tried = [];
    private double _wait;

    public GuestSignal(BrokerPool pool, string room, IPEndPoint own)
    {
        (_pool, _cipher) = (pool, new RoomCipher(room));
        _topic = $"{Wire4a.Prefix}/kamer/{RoomCipher.Topic(room)}";
        _answer = _cipher.Encrypt(new JsonObject { ["n"] = Wire4a.Nonce(), ["e"] = own.ToString() }.ToJsonString());
        pool.Subscribe(_topic + "/o");
    }

    public IPEndPoint? Host { get; private set; }

    /// <summary>
    /// The host to connect to now, or null. Waiting for one, that is the offer heard last; during an attempt only a
    /// host not tried yet: the offer of a vanished host stays on the broker until its successor replaces it.
    /// </summary>
    public IPEndPoint? Next(bool waiting)
    {
        if (Host is null || !waiting && (_tried.Count == 0 || _tried.Contains(Host))) return null;
        _tried.Add(Host);
        return Host;
    }

    public void Receive(BrokerMessage message)
    {
        // rubbish on a public topic is skipped; the last offer that opens with the code counts
        if (message.Topic != _topic + "/o") return;
        if (Wire4a.Object(_cipher.Decrypt(message.Payload), 200) is { } o) Host = Wire4a.Endpoint(Wire4a.Text(o, "e")) ?? Host;
    }

    public void Poll(double delta)
    {
        if (Host is null || (_wait -= delta) > 0) return;
        _wait = Again;
        _pool.Publish(_topic + "/a", _answer);
    }
}

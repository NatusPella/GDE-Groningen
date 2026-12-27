using System.Security.Cryptography;
using Gde.Net;
using Godot;
using RandomNumberGenerator = System.Security.Cryptography.RandomNumberGenerator;

namespace Gde.Game.Multiplayer;

/// <summary>
/// Finds a host on the local network by its room code, with a UDP broadcast. Nothing is listed: a host only
/// answers somebody who proves to know the code, and the code itself never crosses the network here.
/// </summary>
public static class RoomCode
{
    private const string Alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    // long enough that guessing it from a captured search, at one slow derivation per try, leads nowhere
    public const int Length = 8;

    public static string New() => RandomNumberGenerator.GetString(Alphabet, Length);

    public static string Normalize(string typed) => new(typed.ToUpperInvariant().Where(char.IsLetterOrDigit).ToArray());

    internal static byte[] Proof(string code, ReadOnlySpan<byte> nonce, byte side)
    {
        var input = new byte[nonce.Length + 1];
        nonce.CopyTo(input);
        input[^1] = side;
        return HMACSHA256.HashData(CodeKey.For(code, "lan"), input);
    }
}

internal static class Discovery
{
    public const int Port = 24644, PortTries = 4;
    public const int Nonce = 16, Hash = 32;
    public static readonly byte[] Query = "GDEQ1"u8.ToArray(), Reply = "GDER1"u8.ToArray();
}

/// <summary>The host side.</summary>
public sealed class RoomBeacon : IDisposable
{
    private const int PerSource = 8, Sources = 256;
    // who asked how often this second; in memory only
    private readonly Dictionary<string, int> _asked = [];

    private readonly PacketPeerUdp _socket;
    private readonly string _code;
    private readonly int _gamePort;
    private double _second;

    private RoomBeacon(PacketPeerUdp socket, string code, int gamePort) => (_socket, _code, _gamePort) = (socket, code, gamePort);

    public static RoomBeacon? Start(string code, int gamePort, string bind = "0.0.0.0")
    {
        for (var i = 0; i < Discovery.PortTries; i++)
        {
            var socket = new PacketPeerUdp();
            if (socket.Bind(Discovery.Port + i, bind) == Error.Ok) return new RoomBeacon(socket, code, gamePort);
        }
        return null;
    }

    public void Poll(double delta)
    {
        if ((_second += delta) >= 1)
        {
            _second = 0;
            _asked.Clear();
        }
        while (_socket.GetAvailablePacketCount() > 0)
        {
            var packet = _socket.GetPacket();
            if (packet.Length != Discovery.Query.Length + Discovery.Nonce + Discovery.Hash) continue;
            // per source, so one that floods does not shut out the others
            var source = _socket.GetPacketIP();
            var asked = _asked.GetValueOrDefault(source);
            if (asked >= PerSource || asked == 0 && _asked.Count >= Sources) continue;
            _asked[source] = asked + 1;
            var nonce = packet.AsSpan(Discovery.Query.Length, Discovery.Nonce);
            if (!packet.AsSpan().StartsWith(Discovery.Query) ||
                !CryptographicOperations.FixedTimeEquals(packet.AsSpan(packet.Length - Discovery.Hash), RoomCode.Proof(_code, nonce, 1))) continue;
            byte[] answer = [.. Discovery.Reply, (byte)_gamePort, (byte)(_gamePort >> 8), .. RoomCode.Proof(_code, nonce, 2)];
            _socket.SetDestAddress(_socket.GetPacketIP(), _socket.GetPacketPort());
            _socket.PutPacket(answer);
        }
    }

    public void Dispose() => _socket.Close();
}

/// <summary>The joining side: ask a few times a second until the host answers.</summary>
public sealed class RoomSearch : IDisposable
{
    private const double Every = 0.5;

    private readonly PacketPeerUdp _socket = new();
    private readonly string _code;
    private readonly byte[] _nonce = RandomNumberGenerator.GetBytes(Discovery.Nonce);
    private double _wait;

    public RoomSearch(string code)
    {
        _code = code;
        _socket.Bind(0, "0.0.0.0");
        _socket.SetBroadcastEnabled(true);
    }

    public double Elapsed { get; private set; }

    /// <summary>The address is only for connecting at once; do not show or keep it.</summary>
    public bool Poll(double delta, out string address, out int port)
    {
        (address, port) = ("", 0);
        Elapsed += delta;
        var expected = Discovery.Reply.Length + 2 + Discovery.Hash;
        while (_socket.GetAvailablePacketCount() > 0)
        {
            var packet = _socket.GetPacket();
            if (packet.Length != expected || !packet.AsSpan().StartsWith(Discovery.Reply) ||
                !CryptographicOperations.FixedTimeEquals(packet.AsSpan(expected - Discovery.Hash), RoomCode.Proof(_code, _nonce, 2))) continue;
            address = _socket.GetPacketIP();
            port = packet[Discovery.Reply.Length] | packet[Discovery.Reply.Length + 1] << 8;
            return true;
        }
        if ((_wait -= delta) > 0) return false;
        _wait = Every;
        byte[] query = [.. Discovery.Query, .. _nonce, .. RoomCode.Proof(_code, _nonce, 1)];
        // the loopback address finds a host on this same machine
        foreach (var target in (string[])["255.255.255.255", "127.0.0.1"])
        for (var i = 0; i < Discovery.PortTries; i++)
        {
            _socket.SetDestAddress(target, Discovery.Port + i);
            _socket.PutPacket(query);
        }
        return false;
    }

    public void Dispose() => _socket.Close();
}

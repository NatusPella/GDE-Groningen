using System.Security.Cryptography;
using System.Text;
using Gde.Net;
using Godot;

namespace Gde.Game.Multiplayer;

/// <summary>
/// One ENet socket, listening or connecting, with a <see cref="ITransport"/> per other side. Every packet is
/// unreliable (large ones in unreliable fragments); Gde.Net does its own resending. Addresses are never logged.
/// </summary>
public sealed class EnetLink : IDisposable
{
    public const int DefaultPort = 24640;
    private const int PortTries = 4, Channels = 1;
    private const ulong GoodbyeMs = 250;
    // below ENet's datagram of 1392 bytes with room for its own headers
    private const int OneDatagram = 1300;

    // turns an address into a number that says nothing outside this run
    private static readonly byte[] Salt = System.Security.Cryptography.RandomNumberGenerator.GetBytes(32);

    private readonly ENetConnection _connection = new();
    private readonly Dictionary<ulong, Transport> _peers = [];
    private readonly Action<ITransport>? _accept;
    private bool _disposed;
    // closed peers that are told to disconnect a moment later, see Transport.Close
    private readonly List<(ENetPacketPeer Peer, ulong At)> _closing = [];

    private EnetLink(Action<ITransport>? accept) => _accept = accept;

    public int Port { get; private set; }

    public static EnetLink? Listen(Action<ITransport> accept, int port = DefaultPort, string bind = "0.0.0.0")
    {
        for (var i = 0; i < PortTries; i++)
        {
            var link = new EnetLink(accept) { Port = port + i };
            // room for guests that are still saying hello next to the seated ones
            if (link._connection.CreateHostBound(bind, port + i, Protocol.MaxPlayers * 2, Channels) == Error.Ok) return link;
            link._disposed = true;
        }
        return null;
    }

    /// <summary>Listens on exactly this port: the one the router already maps.</summary>
    public static EnetLink? ListenOn(Action<ITransport> accept, int port, string bind = "0.0.0.0")
    {
        var link = new EnetLink(accept) { Port = port };
        if (link._connection.CreateHostBound(bind, port, Protocol.MaxPlayers * 2, Channels) == Error.Ok) return link;
        link._disposed = true;
        return null;
    }

    /// <summary>A datagram from the game port itself, so the own router lets the other side in.</summary>
    public void Punch(System.Net.IPEndPoint to)
    {
        if (!_disposed) _connection.SocketSend(to.Address.ToString(), to.Port, "GDEP"u8.ToArray());
    }

    public static (EnetLink Link, ITransport Transport)? Connect(string address, int port, int localPort = 0)
    {
        var link = new EnetLink(null) { Port = localPort };
        var made = localPort == 0 ? link._connection.CreateHost(1, Channels) : link._connection.CreateHostBound("0.0.0.0", localPort, 1, Channels);
        if (made != Error.Ok) return null;
        var peer = link._connection.ConnectToHost(address, port, Channels);
        if (peer is null)
        {
            link.Dispose();
            return null;
        }
        return (link, link.Add(peer));
    }

    private Transport Add(ENetPacketPeer peer) => _peers[peer.GetInstanceId()] = new Transport(this, peer);

    public void Poll()
    {
        while (!_disposed && _closing.Count > 0 && _closing[0].At <= Time.GetTicksMsec())
        {
            var closed = _closing[0].Peer;
            _closing.RemoveAt(0);
            if (closed.GetState() == ENetPacketPeer.PeerState.Connected) closed.PeerDisconnectLater();
        }
        while (!_disposed)
        {
            var happened = _connection.Service();
            var type = (ENetConnection.EventType)happened[0].AsInt32();
            if (type is ENetConnection.EventType.None or ENetConnection.EventType.Error) return;
            var peer = happened[1].As<ENetPacketPeer>();
            switch (type)
            {
                case ENetConnection.EventType.Connect:
                    // ENet drops unreliable packets when the other side is slow to answer (a world that loads);
                    // here everything is unreliable and Gde.Net resends what matters, so nothing is thrown away
                    peer.ThrottleConfigure(5000, (int)ENetPacketPeer.PacketThrottleScale, 0);
                    _accept?.Invoke(Add(peer));
                    break;
                case ENetConnection.EventType.Disconnect:
                    if (_peers.Remove(peer.GetInstanceId(), out var gone)) gone.Lost();
                    break;
                case ENetConnection.EventType.Receive:
                    var data = peer.GetPacket();
                    if (_peers.TryGetValue(peer.GetInstanceId(), out var from)) from.Inbox.Enqueue(data);
                    break;
            }
        }
    }

    public void Flush()
    {
        if (!_disposed) _connection.Flush();
    }

    public void Dispose()
    {
        if (_disposed) return;
        _connection.Flush();
        foreach (var t in _peers.Values) t.Lost();
        _peers.Clear();
        _connection.Destroy();
        _disposed = true;
    }

    private sealed class Transport(EnetLink link, ENetPacketPeer peer) : ITransport
    {
        public readonly Queue<byte[]> Inbox = new();
        private bool _closed;

        public bool IsOpen => !_closed;

        public long Source { get; } = BitConverter.ToInt64(HMACSHA256.HashData(Salt, Encoding.ASCII.GetBytes(peer.GetRemoteAddress())));

        // Unsequenced: ENet throws away a sequenced packet that arrives after a later one. With the jitter of a real
        // line that lost nearly every piece of the shared save, which then never arrived. Gde.Net puts things in order
        // itself. ENet can only do this for what fits in one datagram; larger packets (snapshots) stay sequenced.
        public bool Send(ReadOnlySpan<byte> data) =>
            !_closed && peer.GetState() == ENetPacketPeer.PeerState.Connected &&
            peer.Send(0, data.ToArray(), (int)(data.Length <= OneDatagram ? ENetPacketPeer.FlagUnsequenced : ENetPacketPeer.FlagUnreliableFragment)) == Error.Ok;

        public bool TryReceive(out byte[] data) => Inbox.TryDequeue(out data!);

        public void Lost() => _closed = true;

        public void Close()
        {
            if (_closed) return;
            _closed = true;
            // not at once: a disconnect that arrives together with the goodbye makes the other side's ENet throw
            // the unread goodbye away. A link that is disposed first says nothing but the goodbye.
            if (peer.GetState() == ENetPacketPeer.PeerState.Connected) link._closing.Add((peer, Time.GetTicksMsec() + GoodbyeMs));
            else peer.Reset();
        }
    }
}

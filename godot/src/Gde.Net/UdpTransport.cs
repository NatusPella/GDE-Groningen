using System.Buffers.Binary;
using System.Net;
using System.Net.Sockets;
using System.Security.Cryptography;
using Gde.Net;

namespace Gde.Server;

/// <summary>
/// Gde.Net packets over plain UDP. One datagram is [0x55, 0, payload] or, for a large packet,
/// [0x55, 1, id u16, index, count, part]. Lost parts lose the packet: Gde.Net resends what matters.
/// Addresses are only kept in memory to answer, and never written anywhere.
/// </summary>
internal static class Datagrams
{
    public const int Part = 1200;
    private const byte Magic = 0x55;
    private const int MaxParts = 250;

    public static bool Send(Socket socket, EndPoint to, ReadOnlySpan<byte> data, ref ushort id)
    {
        var parts = Math.Max(1, (data.Length + Part - 1) / Part);
        if (parts > MaxParts) return false;
        Span<byte> buffer = stackalloc byte[Part + 6];
        buffer[0] = Magic;
        try
        {
            if (parts == 1)
            {
                buffer[1] = 0;
                data.CopyTo(buffer[2..]);
                socket.SendTo(buffer[..(data.Length + 2)], SocketFlags.None, to);
                return true;
            }
            id++;
            buffer[1] = 1;
            BinaryPrimitives.WriteUInt16LittleEndian(buffer[2..], id);
            for (var i = 0; i < parts; i++)
            {
                var part = data.Slice(i * Part, Math.Min(Part, data.Length - i * Part));
                (buffer[4], buffer[5]) = ((byte)i, (byte)parts);
                part.CopyTo(buffer[6..]);
                socket.SendTo(buffer[..(part.Length + 6)], SocketFlags.None, to);
            }
            return true;
        }
        catch (SocketException)
        {
            return false;
        }
    }

    /// <summary>A whole packet in one datagram, or null.</summary>
    public static byte[]? Single(ReadOnlySpan<byte> datagram) =>
        datagram.Length >= 2 && datagram[0] == Magic && datagram[1] == 0 ? datagram[2..].ToArray() : null;

    /// <summary>Puts the parts of one sender together; keeps only the newest few unfinished packets.</summary>
    public sealed class Assembler
    {
        private const int Open = 4;

        private readonly List<(ushort Id, byte[]?[] Parts)> _open = [];

        public byte[]? Add(ReadOnlySpan<byte> datagram)
        {
            if (Single(datagram) is { } whole) return whole;
            if (datagram.Length <= 6 || datagram.Length > Part + 6 || datagram[0] != Magic || datagram[1] != 1) return null;
            var id = BinaryPrimitives.ReadUInt16LittleEndian(datagram[2..]);
            int index = datagram[4], count = datagram[5];
            if (count is < 2 or > MaxParts || index >= count) return null;
            var at = _open.FindIndex(o => o.Id == id && o.Parts.Length == count);
            if (at < 0)
            {
                if (_open.Count == Open) _open.RemoveAt(0);
                _open.Add((id, new byte[]?[count]));
                at = _open.Count - 1;
            }
            var parts = _open[at].Parts;
            parts[index] = datagram[6..].ToArray();
            var length = 0;
            foreach (var p in parts)
            {
                if (p is null) return null;
                length += p.Length;
            }
            var packet = new byte[length];
            var offset = 0;
            foreach (var p in parts)
            {
                p!.CopyTo(packet, offset);
                offset += p.Length;
            }
            _open.RemoveAt(at);
            return packet;
        }
    }

    public static Socket Bind(IPAddress address, int port)
    {
        var socket = new Socket(address.AddressFamily, SocketType.Dgram, ProtocolType.Udp) { Blocking = false };
        try
        {
            socket.ReceiveBufferSize = socket.SendBufferSize = 1 << 20;
            socket.Bind(new IPEndPoint(address, port));
            return socket;
        }
        catch
        {
            socket.Dispose();
            throw;
        }
    }

    /// <summary>The next datagram, or -1 when there is none.</summary>
    public static int Receive(Socket socket, byte[] buffer, ref EndPoint from)
    {
        // Windows reports an unreachable earlier receiver as an error on the next read: skip those
        for (var attempt = 0; attempt < 64; attempt++)
        {
            try
            {
                if (socket.Available == 0) return -1;
                return socket.ReceiveFrom(buffer, SocketFlags.None, ref from);
            }
            catch (SocketException)
            {
            }
        }
        return -1;
    }
}

/// <summary>The listening side: one socket, a <see cref="ITransport"/> per sender.</summary>
public sealed class UdpListener : IDisposable
{
    private const int MaxSenders = Protocol.MaxPlayers * 2;
    private static readonly byte[] Salt = RandomNumberGenerator.GetBytes(32);

    private readonly Socket _socket;
    private readonly Dictionary<EndPoint, Sender> _senders = [];
    private readonly Action<ITransport> _accept;
    private readonly byte[] _buffer = new byte[65536];
    private ushort _id;
    private bool _disposed;

    public UdpListener(IPAddress address, int port, Action<ITransport> accept)
    {
        _socket = Datagrams.Bind(address, port);
        _accept = accept;
        Port = ((IPEndPoint)_socket.LocalEndPoint!).Port;
    }

    public int Port { get; }

    public void Poll()
    {
        EndPoint from = new IPEndPoint(IPAddress.Any, 0);
        // a flood must not keep the simulation from ticking
        for (var i = 0; i < 4096 && !_disposed; i++)
        {
            var length = Datagrams.Receive(_socket, _buffer, ref from);
            if (length < 0) return;
            var datagram = _buffer.AsSpan(0, length);
            if (_senders.TryGetValue(from, out var sender))
            {
                if (sender.Assembler.Add(datagram) is { } packet && sender.Inbox.Count < 1024) sender.Inbox.Enqueue(packet);
                continue;
            }
            // nothing is kept for a stranger until it says hello
            if (_senders.Count >= MaxSenders || Datagrams.Single(datagram) is not { } hello ||
                !SecureTransport.Opens(hello) && !(Protocol.TryOpen(hello, out var type, out _) && type == PacketType.Hello)) continue;
            sender = new Sender(this, from);
            sender.Inbox.Enqueue(hello);
            _senders.Add(from, sender);
            _accept(sender);
        }
    }

    public void Dispose()
    {
        if (_disposed) return;
        _disposed = true;
        _senders.Clear();
        _socket.Dispose();
    }

    private sealed class Sender(UdpListener listener, EndPoint address) : ITransport
    {
        public readonly Queue<byte[]> Inbox = new();
        public readonly Datagrams.Assembler Assembler = new();
        private bool _closed;

        public bool IsOpen => !_closed;

        // says nothing outside this run; only to tell origins apart for the guess brake
        public long Source { get; } = BitConverter.ToInt64(HMACSHA256.HashData(Salt, ((IPEndPoint)address).Address.GetAddressBytes()));

        public bool Send(ReadOnlySpan<byte> data) =>
            !_closed && !listener._disposed && Datagrams.Send(listener._socket, address, data, ref listener._id);

        public bool TryReceive(out byte[] data) => Inbox.TryDequeue(out data!);

        public void Close()
        {
            if (_closed) return;
            _closed = true;
            listener._senders.Remove(address);
        }
    }
}

/// <summary>The joining side of <see cref="UdpListener"/>.</summary>
public sealed class UdpClientTransport : ITransport
{
    private readonly Socket _socket;
    private readonly EndPoint _server;
    private readonly Datagrams.Assembler _assembler = new();
    private readonly byte[] _buffer = new byte[65536];
    private ushort _id;
    private bool _closed;

    public UdpClientTransport(IPEndPoint server)
    {
        _server = server;
        _socket = Datagrams.Bind(IPAddress.IsLoopback(server.Address) ? server.Address : IPAddress.Any, 0);
    }

    public bool IsOpen => !_closed;

    public bool Send(ReadOnlySpan<byte> data) => !_closed && Datagrams.Send(_socket, _server, data, ref _id);

    public bool TryReceive(out byte[] data)
    {
        EndPoint from = new IPEndPoint(IPAddress.Any, 0);
        while (!_closed && Datagrams.Receive(_socket, _buffer, ref from) is var length and >= 0)
        {
            if (!from.Equals(_server) || _assembler.Add(_buffer.AsSpan(0, length)) is not { } packet) continue;
            data = packet;
            return true;
        }
        data = [];
        return false;
    }

    public void Close()
    {
        if (_closed) return;
        _closed = true;
        _socket.Dispose();
    }
}

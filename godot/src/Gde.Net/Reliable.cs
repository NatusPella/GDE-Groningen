namespace Gde.Net;

/// <summary>
/// Ordered, exactly-once messages of any size over an unreliable transport: fragments, a send window,
/// cumulative acknowledgement and retransmission. Each side of a channel has a random id; packets of
/// an older channel (before a restart or host change) carry another id and are ignored.
/// </summary>
public sealed class ReliableChannel(uint localId)
{
    public const int FragmentSize = 1000;
    public const int Window = 64;
    public const int MaxMessage = 4 * 1024 * 1024;
    public const int MaxQueued = 8 * 1024 * 1024;
    public const double Resend = 0.2;

    private sealed class Fragment
    {
        public required byte[] Message;
        public required int Offset, Length;
        public uint Seq;
        public double SentAt;
    }

    private readonly List<Fragment> _pending = [];
    private readonly Dictionary<uint, (byte[] Data, bool Last)> _ahead = [];
    private readonly MemoryStream _assembly = new();
    private readonly PacketWriter _writer = new(FragmentSize + 32);
    private uint _nextSeq = 1, _expected = 1;
    private int _queued;

    public uint LocalId { get; private set; } = localId;

    /// <summary>The id of the other side; 0 until the handshake told us.</summary>
    public uint RemoteId { get; set; }

    public int Pending => _pending.Count;

    public bool Send(ReadOnlySpan<byte> message)
    {
        if (message.Length > MaxMessage || _queued + message.Length > MaxQueued) return false;
        Queue(message.ToArray());
        return true;
    }

    private void Queue(byte[] message)
    {
        var offset = 0;
        do
        {
            var length = Math.Min(FragmentSize, message.Length - offset);
            _pending.Add(new Fragment { Message = message, Offset = offset, Length = length, Seq = _nextSeq++, SentAt = double.NegativeInfinity });
            offset += length;
        } while (offset < message.Length);
        _queued += message.Length;
    }

    public void Flush(double now, ITransport transport, double resend = Resend)
    {
        var count = Math.Min(Window, _pending.Count);
        for (var i = 0; i < count; i++)
        {
            var f = _pending[i];
            if (now - f.SentAt < resend) continue;
            f.SentAt = now;
            Protocol.Begin(_writer, PacketType.Data);
            _writer.U32(LocalId);
            _writer.U32(f.Seq);
            _writer.Bool(f.Offset + f.Length == f.Message.Length);
            _writer.Bytes(f.Message.AsSpan(f.Offset, f.Length));
            transport.Send(_writer.Span);
        }
    }

    public void Acknowledge(ref PacketReader reader)
    {
        var id = reader.U32();
        var next = reader.U32();
        if (reader.Failed || id != LocalId) return;
        var done = 0;
        for (; done < _pending.Count && _pending[done].Seq < next; done++)
            if (_pending[done].Offset + _pending[done].Length == _pending[done].Message.Length)
                _queued -= _pending[done].Message.Length;
        _pending.RemoveRange(0, done);
    }

    /// <summary>Handles a data packet: appends complete messages to <paramref name="delivered"/> and acknowledges.</summary>
    public void Receive(ref PacketReader reader, List<byte[]> delivered, ITransport transport)
    {
        var id = reader.U32();
        var seq = reader.U32();
        var last = reader.Bool();
        var data = reader.Rest();
        if (reader.Failed || id != RemoteId || data.Length > FragmentSize) return;

        if (seq >= _expected && seq < _expected + Window) _ahead.TryAdd(seq, (data.ToArray(), last));
        while (_ahead.Remove(_expected, out var next))
        {
            _expected++;
            if (_assembly.Length + next.Data.Length > MaxMessage)
            {
                _assembly.SetLength(0);
                continue;
            }
            _assembly.Write(next.Data);
            if (!next.Last) continue;
            delivered.Add(_assembly.ToArray());
            _assembly.SetLength(0);
        }

        Protocol.Begin(_writer, PacketType.Ack);
        _writer.U32(id);
        _writer.U32(_expected);
        transport.Send(_writer.Span);
    }

    /// <summary>The other side started a new channel: start over, but send again what it never confirmed.</summary>
    public void Restart(uint localId, uint remoteId)
    {
        var unsent = new List<byte[]>();
        foreach (var f in _pending)
            if (unsent.Count == 0 || !ReferenceEquals(unsent[^1], f.Message))
                unsent.Add(f.Message);
        _pending.Clear();
        _ahead.Clear();
        _assembly.SetLength(0);
        (LocalId, RemoteId, _nextSeq, _expected, _queued) = (localId, remoteId, 1, 1, 0);
        foreach (var message in unsent) Queue(message);
    }
}

using Gde.Core;

namespace Gde.Net;

/// <summary>An unreliable, unordered datagram channel to one other side. Polled, so no thread ever calls back into the game.</summary>
public interface ITransport
{
    bool IsOpen { get; }

    /// <summary>Bytes waiting to leave; used to skip snapshots on a congested line.</summary>
    int Buffered => 0;

    /// <summary>Tells connections of one origin together, for rate limits. Held in memory only; never an address.</summary>
    long Source => 0;

    /// <summary>Copies the data before returning.</summary>
    bool Send(ReadOnlySpan<byte> data);

    bool TryReceive(out byte[] data);

    void Close();
}

/// <summary>Two connected ends in memory with latency, jitter (which reorders) and loss, for tests and local use.</summary>
public sealed class MemoryLink
{
    private readonly DeterministicRandom _random;
    private readonly List<(double At, End To, byte[] Data)> _flying = [];
    private double _now;

    public MemoryLink(double latency = 0.03, double jitter = 0, double loss = 0, ulong seed = 1)
    {
        (Latency, Jitter, Loss) = (latency, jitter, loss);
        _random = new DeterministicRandom(seed);
        A = new End(this);
        B = new End(this);
        ((End)A).Other = (End)B;
        ((End)B).Other = (End)A;
    }

    public ITransport A { get; }
    public ITransport B { get; }
    public double Latency { get; set; }
    public double Jitter { get; set; }
    public double Loss { get; set; }
    public bool Down { get; set; }
    public long Sent { get; private set; }
    public long Dropped { get; private set; }
    public long BytesSent { get; private set; }

    public void Advance(double dt)
    {
        _now += dt;
        _flying.Sort(static (x, y) => x.At.CompareTo(y.At));
        var due = 0;
        for (; due < _flying.Count && _flying[due].At <= _now; due++)
            if (!Down && _flying[due].To.IsOpen)
                _flying[due].To.Inbox.Enqueue(_flying[due].Data);
        _flying.RemoveRange(0, due);
    }

    private sealed class End(MemoryLink link) : ITransport
    {
        public End Other = null!;
        public readonly Queue<byte[]> Inbox = new();
        private bool _closed;

        public bool IsOpen => !_closed;

        public bool Send(ReadOnlySpan<byte> data)
        {
            if (_closed) return false;
            link.Sent++;
            link.BytesSent += data.Length;
            if (link.Down || link._random.NextDouble() < link.Loss)
            {
                link.Dropped++;
                return true;
            }
            link._flying.Add((link._now + link.Latency + link._random.NextDouble() * link.Jitter, Other, data.ToArray()));
            return true;
        }

        public bool TryReceive(out byte[] data) => Inbox.TryDequeue(out data!);

        public void Close() => _closed = true;
    }
}

using System.Collections.Concurrent;
using System.Net.WebSockets;
using System.Security.Cryptography;
using System.Threading.Channels;

namespace Gde.Net.Online;

public readonly record struct BrokerMessage(string Topic, string Payload);

/// <summary>
/// One connection with one broker. Network work runs on the thread pool; the game only reads queues, so no thread
/// ever calls back into it.
/// </summary>
internal sealed class BrokerConnection : IDisposable
{
    private const int PingSeconds = 20, MaxQueued = 256;

    private readonly ClientWebSocket _socket = new();
    private readonly CancellationTokenSource _stop = new();
    private readonly Channel<byte[]> _outgoing = Channel.CreateUnbounded<byte[]>();
    private readonly ConcurrentQueue<BrokerMessage> _incoming = new();
    private readonly Task _run;
    private volatile bool _ready, _failed;

    public BrokerConnection(Uri url)
    {
        _socket.Options.AddSubProtocol("mqtt");
        _run = Run(url);
    }

    public bool Ready => _ready && !_failed;
    public bool Failed => _failed;

    public void Send(byte[] packet) => _outgoing.Writer.TryWrite(packet);

    public bool TryReceive(out BrokerMessage message) => _incoming.TryDequeue(out message);

    private async Task Run(Uri url)
    {
        try
        {
            await _socket.ConnectAsync(url, _stop.Token);
            await Write(Mqtt.Connect("gde" + Convert.ToHexStringLower(RandomNumberGenerator.GetBytes(8))));
            var reading = Read();
            var writing = Drain();
            await Task.WhenAny(reading, writing);
        }
        catch (Exception e) when (e is WebSocketException or OperationCanceledException or InvalidOperationException or IOException) { }
        _failed = true;
    }

    private Task Write(byte[] packet) => _socket.SendAsync(packet, WebSocketMessageType.Binary, true, _stop.Token);

    private async Task Drain()
    {
        while (!_stop.IsCancellationRequested)
        {
            using var wait = CancellationTokenSource.CreateLinkedTokenSource(_stop.Token);
            wait.CancelAfter(TimeSpan.FromSeconds(PingSeconds));
            try
            {
                if (!await _outgoing.Reader.WaitToReadAsync(wait.Token)) return;
            }
            catch (OperationCanceledException) when (!_stop.IsCancellationRequested)
            {
                if (_ready) await Write(Mqtt.Ping());
                continue;
            }
            // nothing but the hello goes out before the broker accepted it
            while (!_ready) await Task.Delay(10, _stop.Token);
            while (_outgoing.Reader.TryRead(out var packet)) await Write(packet);
        }
    }

    private async Task Read()
    {
        var chunk = new byte[8192];
        var buffer = new List<byte>();
        var packets = new List<Mqtt.Packet>();
        while (!_stop.IsCancellationRequested)
        {
            var got = await _socket.ReceiveAsync(chunk, _stop.Token);
            if (got.MessageType == WebSocketMessageType.Close) return;
            buffer.AddRange(chunk.AsSpan(0, got.Count));
            packets.Clear();
            if (!Mqtt.Parse(buffer, packets) || buffer.Count > Mqtt.MaxPacket + 8) return;
            foreach (var packet in packets)
            {
                if (packet.Kind == Mqtt.Kind.ConnAck)
                {
                    if (packet.Body is not [_, 0]) return;
                    _ready = true;
                }
                else if (packet.Kind == Mqtt.Kind.Publish && _incoming.Count < MaxQueued && Mqtt.ReadPublish(packet, out var topic, out var payload))
                    _incoming.Enqueue(new BrokerMessage(topic, payload));
            }
        }
    }

    public void Dispose()
    {
        // what is queued, such as taking back a retained message, still goes out
        _outgoing.Writer.TryComplete();
        if (!_run.Wait(_ready ? 500 : 0)) _stop.Cancel();
        _stop.Cancel();
        _socket.Abort();
        _socket.Dispose();
    }
}

/// <summary>
/// All brokers at once, so one that is down does not matter. A connection that drops is made again, with its
/// subscriptions and retained messages.
/// </summary>
public sealed class BrokerPool : IDisposable
{
    private const int Retries = 6, Remembered = 256;
    private const double FirstWait = 2;

    private sealed class Slot(Uri url)
    {
        public readonly Uri Url = url;
        public BrokerConnection? Connection = new(url);
        public int Failures;
        public double Wait;
    }

    private readonly List<Slot> _slots;
    private readonly List<string> _topics = [];
    private readonly Dictionary<string, string> _retained = [];
    private readonly Queue<BrokerMessage> _recent = new();
    private readonly HashSet<BrokerMessage> _seen = [];
    private int _next;

    public BrokerPool(IEnumerable<Uri> brokers) => _slots = brokers.Select(u => new Slot(u)).ToList();

    public bool Reachable => _slots.Any(s => s.Connection is { Ready: true });

    /// <summary>True when every broker gave up.</summary>
    public bool Unreachable => _slots.All(s => s.Failures > Retries || (s.Failures > 0 && s.Connection is not { Ready: true }));

    public void Subscribe(string topic)
    {
        if (_topics.Contains(topic)) return;
        _topics.Add(topic);
        foreach (var s in _slots) s.Connection?.Send(Mqtt.Subscribe(_topics.Count, topic));
    }

    public void Publish(string topic, string payload, bool retain = false)
    {
        if (retain && payload.Length > 0) _retained[topic] = payload;
        else if (retain) _retained.Remove(topic);
        var packet = Mqtt.Publish(topic, payload, retain);
        foreach (var s in _slots) s.Connection?.Send(packet);
    }

    public void Poll(double delta)
    {
        foreach (var slot in _slots)
        {
            // only failures in a row count: a long session outlives many a dropped connection
            if (slot.Connection is { Ready: true }) slot.Failures = 0;
            if (slot.Connection is { Failed: true } broken)
            {
                broken.Dispose();
                slot.Connection = null;
                slot.Wait = FirstWait * Math.Pow(2, Math.Min(slot.Failures++, 4));
            }
            if (slot.Connection is not null || slot.Failures > Retries || (slot.Wait -= delta) > 0) continue;
            slot.Connection = new BrokerConnection(slot.Url);
            for (var i = 0; i < _topics.Count; i++) slot.Connection.Send(Mqtt.Subscribe(i + 1, _topics[i]));
            foreach (var (topic, payload) in _retained) slot.Connection.Send(Mqtt.Publish(topic, payload, true));
        }
    }

    /// <summary>The next message, once, however many brokers brought it.</summary>
    public bool TryReceive(out BrokerMessage message)
    {
        for (var n = 0; n < _slots.Count; n++)
        {
            var slot = _slots[(_next + n) % _slots.Count];
            while (slot.Connection is { } c && c.TryReceive(out message))
            {
                if (!_seen.Add(message)) continue;
                _recent.Enqueue(message);
                if (_recent.Count > Remembered) _seen.Remove(_recent.Dequeue());
                _next = (_next + n + 1) % _slots.Count;
                return true;
            }
        }
        message = default;
        return false;
    }

    public void Dispose()
    {
        foreach (var s in _slots) s.Connection?.Dispose();
    }
}

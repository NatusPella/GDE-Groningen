using System.Net;
using System.Net.Sockets;
using System.Net.WebSockets;
using System.Security.Cryptography;
using System.Text;
using Gde.Net;
using Gde.Net.Online;

namespace Gde.Tests;

/// <summary>A broker on this machine: MQTT over WebSocket with retained messages and the + wildcard.</summary>
internal sealed class FakeBroker : IDisposable
{
    private readonly TcpListener _listener = new(IPAddress.Loopback, 0);
    private readonly List<(WebSocket Socket, List<string> Topics, SemaphoreSlim Lock)> _clients = [];
    private readonly Dictionary<string, byte[]> _retained = [];
    /// <summary>Everything ever published, as a nosy broker would keep it.</summary>
    public readonly List<(string Topic, string Payload)> Seen = [];

    public FakeBroker()
    {
        _listener.Start();
        _ = Accept();
    }

    public Uri Url => new($"ws://127.0.0.1:{((IPEndPoint)_listener.LocalEndpoint).Port}/mqtt");

    private async Task Accept()
    {
        try
        {
            while (true) _ = Serve(await _listener.AcceptTcpClientAsync());
        }
        catch (Exception e) when (e is SocketException or ObjectDisposedException or InvalidOperationException) { }
    }

    private async Task Serve(TcpClient tcp)
    {
        try
        {
            var stream = tcp.GetStream();
            var head = new StringBuilder();
            var one = new byte[1];
            while (!head.ToString().EndsWith("\r\n\r\n", StringComparison.Ordinal))
            {
                if (await stream.ReadAsync(one) == 0) return;
                head.Append((char)one[0]);
            }
            var key = head.ToString().Split("\r\n").First(l => l.StartsWith("Sec-WebSocket-Key:", StringComparison.OrdinalIgnoreCase)).Split(':')[1].Trim();
            var accept = Convert.ToBase64String(SHA1.HashData(Encoding.ASCII.GetBytes(key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11")));
            await stream.WriteAsync(Encoding.ASCII.GetBytes($"HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: {accept}\r\nSec-WebSocket-Protocol: mqtt\r\n\r\n"));
            var socket = WebSocket.CreateFromStream(stream, true, "mqtt", TimeSpan.FromSeconds(30));
            var client = (socket, new List<string>(), new SemaphoreSlim(1));
            var buffer = new List<byte>();
            var chunk = new byte[4096];
            var packets = new List<Mqtt.Packet>();
            while (true)
            {
                var got = await socket.ReceiveAsync(chunk.AsMemory(), default);
                if (got.MessageType == WebSocketMessageType.Close) return;
                buffer.AddRange(chunk.AsSpan(0, got.Count));
                packets.Clear();
                Mqtt.Parse(buffer, packets);
                foreach (var p in packets) await Handle(client, p);
            }
        }
        catch (Exception e) when (e is IOException or WebSocketException or ObjectDisposedException) { }
    }

    private async Task Handle((WebSocket Socket, List<string> Topics, SemaphoreSlim Lock) client, Mqtt.Packet p)
    {
        if (p.Kind == Mqtt.Kind.Connect)
        {
            lock (_clients) _clients.Add(client);
            await Send(client, [0x20, 2, 0, 0]);
        }
        else if (p.Kind == Mqtt.Kind.Subscribe)
        {
            var topic = Encoding.UTF8.GetString(p.Body, 4, (p.Body[2] << 8) | p.Body[3]);
            byte[][] kept;
            lock (_clients)
            {
                client.Topics.Add(topic);
                kept = _retained.Where(r => Matches(topic, r.Key)).Select(r => r.Value).ToArray();
            }
            foreach (var message in kept) await Send(client, message);
        }
        else if (p.Kind == Mqtt.Kind.Publish && Mqtt.ReadPublish(p, out var topic, out var payload))
        {
            var message = Mqtt.Publish(topic, payload, false);
            (WebSocket, List<string>, SemaphoreSlim)[] to;
            lock (_clients)
            {
                Seen.Add((topic, payload));
                if ((p.Flags & 1) != 0 && payload.Length > 0) _retained[topic] = message;
                else if ((p.Flags & 1) != 0) _retained.Remove(topic);
                to = _clients.Where(c => c.Topics.Any(t => Matches(t, topic))).ToArray();
            }
            foreach (var c in to) await Send(c, message);
        }
    }

    private static bool Matches(string filter, string topic) =>
        filter == topic || (filter.EndsWith("/+", StringComparison.Ordinal) && topic.StartsWith(filter[..^1], StringComparison.Ordinal) && !topic[(filter.Length - 1)..].Contains('/'));

    private static async Task Send((WebSocket Socket, List<string> Topics, SemaphoreSlim Lock) client, byte[] data)
    {
        await client.Lock.WaitAsync();
        try { await client.Socket.SendAsync(data, WebSocketMessageType.Binary, true, default); }
        catch (Exception e) when (e is WebSocketException or ObjectDisposedException or IOException) { }
        finally { client.Lock.Release(); }
    }

    /// <summary>Hangs up on everybody, as a public broker does now and then.</summary>
    public void DropClients()
    {
        lock (_clients)
        {
            foreach (var c in _clients) c.Socket.Abort();
            _clients.Clear();
        }
    }

    public void Dispose() => _listener.Stop();
}

public static class NetOnlineTests
{
    private const double Step = 0.02;

    private static bool Until(Func<bool> done, double seconds = 5)
    {
        for (var t = 0.0; t < seconds; t += Step)
        {
            if (done()) return true;
            Thread.Sleep((int)(Step * 1000));
        }
        return done();
    }

    private static void Pump(BrokerPool pool, params Action<BrokerMessage>[] to)
    {
        pool.Poll(Step);
        while (pool.TryReceive(out var message))
            foreach (var receive in to) receive(message);
    }

    [Test]
    public static void PacketsSurviveBeingCutIntoPieces()
    {
        var whole = Mqtt.Publish("a/b", new string('x', 300), true);
        var buffer = new List<byte>();
        var packets = new List<Mqtt.Packet>();
        foreach (var b in whole)
        {
            buffer.Add(b);
            Check.That(Mqtt.Parse(buffer, packets), "broken");
        }
        Check.That(packets.Count == 1 && Mqtt.ReadPublish(packets[0], out var topic, out var payload) && topic == "a/b" && payload.Length == 300, "not read back");
        Check.That(!Mqtt.Parse([0x30, 0xFF, 0xFF, 0xFF, 0x7F], packets), "a packet of 256 MB must be refused");
    }

    [Test]
    public static void StunAnswerGivesTheMappedAddress()
    {
        var request = Stun.Request(out var id);
        Check.That(request.Length == 20, "request size");
        var answer = StunAnswer(id, new IPEndPoint(IPAddress.Parse("203.0.113.7"), 51000));
        Check.That(Stun.Read(answer, id)?.ToString() == "203.0.113.7:51000", $"read {Stun.Read(answer, id)}");
        Check.That(Stun.Read(answer, new byte[12]) is null, "another request's answer");
    }

    private static byte[] StunAnswer(byte[] id, IPEndPoint mapped)
    {
        var a = mapped.Address.GetAddressBytes();
        var port = mapped.Port ^ 0x2112;
        return [1, 1, 0, 12, 0x21, 0x12, 0xA4, 0x42, .. id, 0, 0x20, 0, 8, 0, 1, (byte)(port >> 8), (byte)port,
            (byte)(a[0] ^ 0x21), (byte)(a[1] ^ 0x12), (byte)(a[2] ^ 0xA4), (byte)(a[3] ^ 0x42)];
    }

    [Test]
    public static void StunOfALocalServerGivesOwnPortBack()
    {
        using var server = new UdpClient(new IPEndPoint(IPAddress.Loopback, 0));
        var serving = Task.Run(async () =>
        {
            var got = await server.ReceiveAsync();
            await server.SendAsync(StunAnswer(got.Buffer[8..20], got.RemoteEndPoint), got.RemoteEndPoint);
        });
        var found = Stun.Discover([$"127.0.0.1:{((IPEndPoint)server.Client.LocalEndPoint!).Port}"], TimeSpan.FromSeconds(3)).Result;
        Check.That(found is { } f && f.Public.Port == f.LocalPort, "no mapping");
    }

    [Test]
    public static void ABrokerThatHangsUpNowAndThenIsNeverGivenUp()
    {
        using var broker = new FakeBroker();
        using var pool = new BrokerPool([broker.Url]);
        for (var round = 0; round < 9; round++)
        {
            // the large step skips the pause before connecting again
            Check.That(Until(() => { pool.Poll(100); return pool.Reachable; }), $"gave up after {round} drops");
            pool.Poll(Step);
            broker.DropClients();
            Check.That(Until(() => !pool.Reachable), "did not notice the drop");
        }
    }

    [Test]
    public static void GuestAndHostFindEachOtherAndTheBrokerSeesNoAddress()
    {
        using var broker = new FakeBroker();
        using var hostPool = new BrokerPool([broker.Url]);
        using var guestPool = new BrokerPool([broker.Url]);
        var room = RoomCipher.NewCode();
        var host = new HostSignal(hostPool, room, IPEndPoint.Parse("203.0.113.1:40000"));
        var guest = new GuestSignal(guestPool, room, IPEndPoint.Parse("198.51.100.2:41000"));
        IPEndPoint? asked = null;
        Check.That(Until(() =>
        {
            host.Poll(Step);
            guest.Poll(Step);
            Pump(hostPool, m => asked ??= host.Receive(m));
            Pump(guestPool, guest.Receive);
            return asked is not null && guest.Host is not null;
        }), "they did not find each other");
        Check.That(guest.Host!.ToString() == "203.0.113.1:40000" && asked!.ToString() == "198.51.100.2:41000", "wrong addresses");
        lock (broker.Seen)
            Check.That(!broker.Seen.Any(s => (s.Topic + s.Payload).Contains("203.0.113") || (s.Topic + s.Payload).Contains("198.51.100") || (s.Topic + s.Payload).Contains(room)),
                "an address or the code went out readable");
    }

    [Test]
    public static void AnotherCodeFindsNothing()
    {
        using var broker = new FakeBroker();
        using var pool = new BrokerPool([broker.Url]);
        var host = new HostSignal(pool, RoomCipher.NewCode(), IPEndPoint.Parse("203.0.113.1:40000"));
        var guest = new GuestSignal(pool, RoomCipher.NewCode(), IPEndPoint.Parse("198.51.100.2:41000"));
        Check.That(!Until(() =>
        {
            host.Poll(Step);
            Pump(pool, guest.Receive);
            return guest.Host is not null;
        }, 1), "found a room without its code");
    }

    [Test]
    public static void PublicSessionIsListedAndGivesItsCodeOnlyToWhoKnocks()
    {
        using var broker = new FakeBroker();
        using var hostPool = new BrokerPool([broker.Url]);
        using var guestPool = new BrokerPool([broker.Url]);
        var room = RoomCipher.NewCode();
        var listing = new ListingHost(hostPool, "Zomerrit", room, "v1");
        var browser = new ListBrowser(guestPool);
        bool Both(Func<bool> done) => Until(() =>
        {
            listing.Poll(Step, 1, 8);
            browser.Poll(Step);
            Pump(hostPool, listing.Receive);
            return done();
        });
        Check.That(Both(() => { Pump(guestPool, browser.Receive); return browser.Rows.Count == 1; }), "not listed");
        var row = browser.Rows[0];
        Check.That(row is { Name: "Zomerrit", Players: 1, Max: 8, Version: "v1" }, $"row {row}");
        using var knock = new Knock(guestPool, row);
        Check.That(Both(() => { knock.Poll(Step); Pump(guestPool, knock.Receive); return knock.Room is not null; }), "no code");
        Check.That(knock.Room == room, "wrong code");
        lock (broker.Seen)
            Check.That(!broker.Seen.Any(s => s.Payload.Contains(room)), "the code went out readable");
        listing.Dispose();
        Check.That(Until(() => { Pump(guestPool, browser.Receive); return browser.Rows.Count == 0; }), "the row stayed");
    }

    [Test]
    public static void RowsWithForbiddenNamesOrNonsenseAreSkipped()
    {
        using var pool = new BrokerPool([]);
        var browser = new ListBrowser(pool);
        var key = new string('A', 87);
        string Row(string name, int players) => $"{{\"n\":\"{name}\",\"s\":{players},\"m\":8,\"g\":\"v1\",\"h\":\"{key}\"}}";
        browser.Receive(new("gde/godot2/lijst/0123456789abcdef", Row("www.voorbeeld.nl", 1)));
        browser.Receive(new("gde/godot2/lijst/0123456789abcde0", Row("Gewoon", 99)));
        browser.Receive(new("gde/godot2/lijst/0123456789abcde1", "{nonsense"));
        Check.That(browser.Rows.Count == 0, "accepted rubbish");
        browser.Receive(new("gde/godot2/lijst/0123456789abcde2", Row("Gewoon", 2)));
        browser.Poll(ListBrowser.Expires + 1);
        Check.That(browser.Rows.Count == 0, "did not expire");
    }

    [Test]
    public static void ConsentIsRemembered()
    {
        var path = Path.Combine(Path.GetTempPath(), Path.GetRandomFileName(), "online.txt");
        var consent = new OnlineConsent(path);
        Check.That(!consent.Given, "given without a yes");
        consent.Give();
        Check.That(new OnlineConsent(path).Given, "forgotten");
        consent.Withdraw();
        Check.That(!consent.Given, "not withdrawn");
    }
}

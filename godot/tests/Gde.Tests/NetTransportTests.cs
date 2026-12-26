using Gde.Core;
using Gde.Net;

namespace Gde.Tests;

public static class NetTransportTests
{
    [Test]
    public static void ReliableDeliversInOrderThroughLossAndReordering()
    {
        var link = new MemoryLink(latency: 0.05, jitter: 0.08, loss: 0.3, seed: 3);
        var a = new ReliableChannel(11) { RemoteId = 22 };
        var b = new ReliableChannel(22) { RemoteId = 11 };
        var big = new byte[50_000];
        new Random(1).NextBytes(big);
        for (var i = 0; i < 200; i++) Check.That(a.Send(BitConverter.GetBytes(i)), "queue full");
        a.Send(big);

        var delivered = new List<byte[]>();
        var now = 0.0;
        while ((delivered.Count < 201 || a.Pending > 0) && now < 120)
        {
            now += 0.02;
            link.Advance(0.02);
            a.Flush(now, link.A);
            while (link.B.TryReceive(out var data))
                if (Protocol.TryOpen(data, out var type, out var reader) && type == PacketType.Data) b.Receive(ref reader, delivered, link.B);
            while (link.A.TryReceive(out var data))
                if (Protocol.TryOpen(data, out var type, out var reader) && type == PacketType.Ack) a.Acknowledge(ref reader);
        }
        Check.Equal(201, delivered.Count);
        Check.Equal(0, a.Pending);
        for (var i = 0; i < 200; i++) Check.Equal(i, BitConverter.ToInt32(delivered[i]), "order");
        Check.That(delivered[200].AsSpan().SequenceEqual(big), "fragmented message differs");
        Check.That(link.Dropped > 50, "loss was not simulated");
    }

    [Test]
    public static void PositionsKeepPrecisionAcrossTheProvince()
    {
        var w = new PacketWriter();
        var p = new WorldPos(245_123.456, -18_000.125, 3.5);
        w.Position(p);
        var r = new PacketReader(w.Span);
        var q = r.Position();
        Check.That(r.Complete && q.DistanceTo(p) < 0.001 && q.Height == p.Height, $"got {q}");
    }

    [Test]
    public static void GarbageFromTheWireIsIgnored()
    {
        var rig = new NetRig();
        rig.Add();
        rig.Run(0.5);
        var random = new Random(4);
        for (var i = 0; i < 3000; i++)
        {
            var junk = new byte[random.Next(1, 80)];
            random.NextBytes(junk);
            if (junk.Length > 3) (junk[0], junk[1], junk[2]) = (0x47, Protocol.Version, (byte)random.Next(1, 10));
            // Bye would be a legitimate goodbye
            if (junk.Length > 3 && junk[2] == (byte)PacketType.Bye) continue;
            rig.Links[0].A.Send(junk);
            rig.Links[0].B.Send(junk);
            if (i % 50 == 0) rig.Run(0.1);
        }
        rig.Run(2);
        Check.That(rig.Side.Sim.Players is [{ Connected: true }], "guest should still be there");
    }
}

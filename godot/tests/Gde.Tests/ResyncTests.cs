using Gde.Net;

namespace Gde.Tests;

public static class ResyncTests
{
    [Test]
    public static void ADriftedCopyIsNoticed()
    {
        var host = SnapshotCodec.Ring(1);
        var guest = SnapshotCodec.Ring(1);
        var registry = new NetRegistry();
        var first = host[1];
        first.Seq = 1;
        first.Sections[0].Add(7, [1, 2, 3]);
        Check.That(Send(registry, first, null, guest, 0, out _), "the first state arrives");

        // the guest's copy of the record changes behind the host's back
        guest[1].Sections[0].Data.Clear();
        guest[1].Sections[0].Data.Bytes([9, 9, 9]);

        var second = host[SnapshotCodec.CheckEvery];
        second.Seq = (uint)SnapshotCodec.CheckEvery;
        second.Sections[0].Add(7, [1, 2, 3]);
        Check.That(!Send(registry, second, first, guest, 1, out var drifted) && drifted, "the difference was not noticed");
        Check.That(Send(registry, second, null, guest, 1, out drifted) && !drifted, "a full state repairs it");
    }

    private static bool Send(NetRegistry registry, WorldState now, WorldState? baseline, WorldState[] ring, uint newest, out bool drifted)
    {
        var w = new PacketWriter(256);
        SnapshotCodec.Write(w, registry, now, baseline);
        Protocol.TryOpen(w.Span, out _, out var r);

        return SnapshotCodec.Read(ref r, ring, newest, out _, out drifted);
    }
}

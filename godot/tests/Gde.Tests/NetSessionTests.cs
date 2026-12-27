using Gde.Core;
using Gde.Net;

namespace Gde.Tests;

public static class NetSessionTests
{
    [Test]
    public static void GuestsJoinSendCommandsAndSeeEachOther()
    {
        var rig = new NetRig { Loss = 0.15, Jitter = 0.03 };
        var a = rig.Add("Een");
        rig.Run(4);
        var b = rig.Add("Twee");
        rig.Run(4);
        Check.Equal(ClientStatus.Joined, a.Status);
        Check.Equal(ClientStatus.Joined, b.Status);
        Check.That(a.Player != b.Player, "same player id");

        a.Submit(new MoveCommand(a.Player, new WorldPos(100, 200), 1));
        // the player in a command is ignored: a guest cannot act for another
        b.Submit(new NetCountCommand(a.Player, 5));
        rig.Run(2);
        Check.Equal(new WorldPos(100, 200), rig.Side.Sim.Find(a.Player)!.Position);
        Check.Equal(5, rig.Side.Tally.Counts[b.Player.Value]);
        Check.That(!rig.Side.Tally.Counts.ContainsKey(a.Player.Value), "guest acted as someone else");

        Check.That(b.View.TryGetPlayer(a.Player, out var seen), "no player in snapshot");
        Check.That(seen.Position.DistanceTo(new WorldPos(100, 200)) < 0.01, $"position {seen.Position}");
        Check.Equal("Een", b.View.PlayerName(a.Player));
        Check.That(a.View.TrySample("test.tally", b.Player.Value, out _, out var record, out _), "no tally record");
        var r = new PacketReader(record);
        Check.Equal(5, r.I32());
        Check.That(rig.Events[0].OfType<PlayerJoined>().Any(e => e.Player == b.Player), "join event missing");
    }

    [Test]
    public static void MovementIsInterpolatedSmoothly()
    {
        var rig = new NetRig { Jitter = 0.02, Loss = 0.05 };
        var mover = rig.Add("Een");
        var watcher = rig.Add("Twee");
        rig.Run(1);
        double x = 0, last = double.NaN, biggest = 0;
        for (var i = 0; i < 120; i++)
        {
            x += 10 * Simulation.TickSeconds;
            mover.Submit(new MoveCommand(mover.Player, new WorldPos(x, 0), 0));
            rig.Run(Simulation.TickSeconds);
            if (i < 40 || !watcher.View.TryGetPlayer(mover.Player, out var seen)) continue;
            if (!double.IsNaN(last))
            {
                Check.That(seen.Position.X >= last - 0.2, $"moved backwards {last} -> {seen.Position.X}");
                biggest = Math.Max(biggest, seen.Position.X - last);
            }
            last = seen.Position.X;
        }
        Check.That(biggest is > 0 and < 1.0, $"jump of {biggest} m in one frame at 10 m/s");
        Check.That(x - last is > 0 and < 4, $"watcher is {x - last} m behind");
    }

    [Test]
    public static void SnapshotsSendOnlyWhatChanged()
    {
        var rig = new NetRig();
        var guest = rig.Add();
        for (var i = 0; i < 200; i++) rig.Side.Tally.Counts[1000 + i] = i;
        rig.Run(2);
        var before = rig.Links[0].BytesSent;
        rig.Run(2);
        var idle = rig.Links[0].BytesSent - before;
        Check.That(idle < 8000, $"idle traffic {idle} bytes in 2 s");

        rig.Side.Tally.Counts.Remove(1000);
        rig.Side.Tally.Counts[1001] = -1;
        rig.Side.Tally.Counts[5] = 55;
        rig.Run(1);
        var ids = new List<long>();
        guest.View.Ids("test.tally", ids);
        Check.That(ids.Count == 200 && ids[0] == 5 && !ids.Contains(1000), $"{ids.Count} records");
        Check.That(guest.View.TrySample("test.tally", 1001, out _, out var data, out _), "record missing");
        var r = new PacketReader(data);
        Check.Equal(-1, r.I32());
    }

    [Test]
    public static void SnapshotCaptureEncodeAndApplyDoNotAllocate()
    {
        var side = new NetSide();
        side.Sim.Join(new PlayerId(1), "Een");
        side.Sim.Join(new PlayerId(2), "Twee");
        var host = SnapshotCodec.Ring(side.Registry.Sections.Count);
        var view = new SnapshotView(NetSide.NewRegistry());
        var writer = new PacketWriter(4096);
        var records = new RecordWriter();
        uint seq = 0;

        void Once()
        {
            var state = host[++seq % SnapshotCodec.History];
            state.Seq = seq;
            state.Tick = seq;
            side.Sim.Find(new PlayerId(1))!.Position = new WorldPos(seq, 0);
            for (var i = 0; i < side.Registry.Sections.Count; i++) records.Capture(side.Registry.Sections[i].Section, state.Sections[i]);
            SnapshotCodec.Write(writer, side.Registry, state, seq > 1 ? host[(seq - 1) % SnapshotCodec.History] : null);
            Protocol.TryOpen(writer.Span, out _, out var reader);
            Check.That(SnapshotCodec.Read(ref reader, view.Ring, view.Newest, out var got), "snapshot rejected");
            view.Add(got);
            view.Advance(0.05);
            view.TryGetPlayer(new PlayerId(1), out _);
        }

        for (var i = 0; i < 300; i++) Once();
        var allocated = Check.Allocated(() => { for (var i = 0; i < 100; i++) Once(); });
        Check.Equal(0L, allocated, "bytes per 100 snapshots");
    }

    [Test]
    public static void LostGuestResumesTheSameSeat()
    {
        var rig = new NetRig();
        var guest = rig.Add("Een");
        rig.Run(1);
        var id = guest.Player;
        rig.Links[0].Down = true;
        rig.Run(1);
        Check.Equal(ClientStatus.Lagging, guest.Status);
        rig.Run(5);
        Check.Equal(ClientStatus.Lost, guest.Status);
        Check.That(!rig.Side.Sim.Find(id)!.Connected, "still connected");

        // the same line comes back
        rig.Links[0].Down = false;
        rig.Run(3);
        Check.Equal(ClientStatus.Joined, guest.Status);
        Check.That(rig.Side.Sim.Find(id)!.Connected, "not back");

        // a new connection
        rig.Links[0].Down = true;
        rig.Run(7);
        guest.Reconnect(rig.Link().A);
        rig.Run(2);
        Check.Equal(ClientStatus.Joined, guest.Status);
        Check.Equal(id, guest.Player);
        Check.That(guest.Resumed, "not resumed");
        guest.Submit(new NetCountCommand(id, 1));
        guest.Submit(new MoveCommand(id, new WorldPos(7, 7), 0));
        rig.Run(1);
        Check.Equal(1, rig.Side.Tally.Counts[id.Value]);
        Check.Equal(new WorldPos(7, 7), rig.Side.Sim.Find(id)!.Position);
        Check.Equal(1, rig.Side.Sim.Players.Count);

        // a restarted game with the token gets the seat too
        rig.Links[^1].Down = true;
        rig.Run(7);
        var again = rig.Add(options: new ClientOptions(NetRig.Info) { Name = "Een", Token = guest.Token });
        rig.Run(2);
        Check.Equal(id, again.Player);
    }

    [Test]
    public static void HandshakeRefusesWithAReason()
    {
        var rig = new NetRig(new HostOptions(NetRig.Info) { Password = "geheim", MaxPlayers = 1 });
        var wrongVersion = rig.Add(options: new ClientOptions(new HandshakeInfo("0.9.0")) { Password = "geheim" });
        var wrongPassword = rig.Add(options: new ClientOptions(NetRig.Info) { Password = "fout" });
        rig.Run(1);
        var good = rig.Add(options: new ClientOptions(NetRig.Info) { Password = "geheim", Name = "Google" });
        rig.Run(1);
        var tooMany = rig.Add(options: new ClientOptions(NetRig.Info) { Password = "geheim" });
        rig.Run(1);
        Check.Equal(RejectReason.Version, wrongVersion.Rejection);
        Check.Equal(RejectReason.Password, wrongPassword.Rejection);
        Check.Equal(ClientStatus.Joined, good.Status);
        Check.Equal(RejectReason.Full, tooMany.Rejection);
        Check.Equal("", rig.Side.Sim.Find(good.Player)!.Name, "forbidden name kept");
    }
}

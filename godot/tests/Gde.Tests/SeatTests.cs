extern alias server;
using System.Net;
using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Net;
using server::Gde.Server;

namespace Gde.Tests;

/// <summary>A restarted guest takes the own seat back, and a removal holds under a new room code.</summary>
public static class SeatTests
{
    private const string Code = "ABCD2345";

    private static string Folder() => Directory.CreateTempSubdirectory("gde-seats").FullName;

    // a real dedicated server over UDP on this machine, and every guest as a fresh program would start
    private sealed class Table : IDisposable
    {
        public readonly Simulation Sim = new();
        public readonly DedicatedServer Server;
        private readonly List<ClientSession> _clients = [];

        public Table()
        {
            Sim.Add(new VoteSystem());
            Server = DedicatedServer.Open(Sim, NetSide.NewRegistry(Sim), new ServerSettings(NetRig.Info, Folder()) { Address = IPAddress.Loopback, Code = Code });
        }

        public ClientSession Join(string seats, string code)
        {
            var client = new ClientSession(new UdpClientTransport(new IPEndPoint(IPAddress.Loopback, Server.Port)), NetSide.NewRegistry(),
                new ClientOptions(NetRig.Info) { Password = code, TokenFor = new SeatStore(seats).Get });
            _clients.Add(client);
            Until(() => client.Status is ClientStatus.Joined or ClientStatus.Rejected);
            if (client.Status == ClientStatus.Joined) new SeatStore(seats).Set(client.SessionId, client.Token);
            return client;
        }

        /// <summary>The program of a guest closes without a word.</summary>
        public void Kill(ClientSession client) => _clients.Remove(client);

        public void Until(Func<bool> done)
        {
            for (var i = 0; i < 1000 && !done(); i++)
            {
                Server.Step();
                foreach (var client in _clients) client.Update(Simulation.TickSeconds);
                Thread.Sleep(2);
            }
            Check.That(done(), "nothing happened");
        }

        public void Dispose() => Server.Stop();
    }

    [Test]
    public static void ARestartedGuestKeepsTheSeatAndLeavesNoGhost()
    {
        using var table = new Table();
        var seats = Path.Combine(Folder(), "gde-seats.json");
        var first = table.Join(seats, Code);
        var seat = first.Player;
        table.Kill(first);
        // the server notices that the program is gone
        table.Until(() => table.Sim.Find(seat) is { Connected: false });
        var again = table.Join(seats, Code);
        Check.Equal(seat, again.Player);
        Check.That(again.Resumed, "a new seat was given");
        Check.Equal(1, table.Sim.Players.Count);
    }

    [Test]
    public static void ARemovedGuestStaysOutUnderTheNewCode()
    {
        using var table = new Table();
        var folder = Folder();
        var seats = Path.Combine(folder, "gde-seats.json");
        var stays = table.Join(Path.Combine(folder, "other.json"), Code);
        var removed = table.Join(seats, Code);
        Check.That(table.Server.Remove(removed.Player), "not removed");
        table.Until(() => table.Server.Code != Code && removed.Status == ClientStatus.Ended);
        table.Kill(removed);
        var back = table.Join(seats, table.Server.Code);
        Check.Equal(RejectReason.Banned, back.Rejection);
        Check.Equal(ClientStatus.Joined, stays.Status);
    }

    [Test]
    public static void ASecondCopyOnOneMachineDoesNotTakeTheSeat()
    {
        using var table = new Table();
        var seats = Path.Combine(Folder(), "gde-seats.json");
        var one = table.Join(seats, Code);
        var two = table.Join(seats, Code);
        Check.That(one.Player != two.Player, "the seat was taken over");
        Check.Equal(2, table.Sim.Players.Count(p => p.Connected));
    }

    // the guest says hello again while the first welcome is still on its way, or got lost
    [Test]
    public static void ALostWelcomeKeepsTheToken()
    {
        for (var seed = 0; seed < 5; seed++)
        {
            var rig = new NetRig { Latency = 0.7 };
            var guest = rig.Add();
            rig.Run(8);
            Check.Equal(ClientStatus.Joined, guest.Status);
            Check.That(guest.Token.Length > 0, "no token");
        }
    }

    [Test]
    public static void TheSeatFileHoldsOnlyTokensAndIsBounded()
    {
        var path = Path.Combine(Folder(), "gde-seats.json");
        var store = new SeatStore(path);
        for (var i = 0; i <= SeatStore.Kept; i++) store.Set("s" + i, "T" + i);
        var root = JsonNode.Parse(File.ReadAllText(path))!.AsObject();
        Check.Equal("gde-seats", string.Join(",", root.Select(p => p.Key)));
        Check.Equal(SeatStore.Kept, root["gde-seats"]!.AsObject().Count);
        Check.Equal("", new SeatStore(path).Get("s0"));
        Check.Equal("T1", new SeatStore(path).Get("s1"));
        File.WriteAllText(path, "rommel");
        Check.Equal("", new SeatStore(path).Get("s1"));
    }
}
